const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript')
const root=path.join(__dirname,'..')
const file=fs.existsSync(path.join(root,'src/utils/lyricStatus.ts'))?'src/utils/lyricStatus.ts':'src/common/utils/lyricStatus.ts'
const context={exports:{}}
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,context)
const {isInstrumental}=context.exports

test('桌面歌词只在确实存在可展示的歌词时出现', () => {
 const available = (...lines) => context.exports.hasDisplayLyrics(lines.map(text => ({text})), 'Piano (Instrumental)')
 assert.equal(available(), false)
 assert.equal(available('  ', '暂无歌词，静静聆听~'), false)
 assert.equal(available('作曲：作者', '純音樂，請欣賞'), false)
 assert.equal(available('Instrumental', 'A real verse'), true)
})

test('明确纯音乐歌词标记兼容简繁体、平台长文案、制作信息和逐字时间戳',()=>{
 for(const lyric of [
 '[00:00.00]此歌曲为没有填词的纯音乐，请您欣赏',
 '[00:00.00]此歌曲為沒有填詞的純音樂，請您欣賞',
 '[ar:歌手]\n[00:00.00]作曲：作者\n[00:01.00]纯音乐，请欣赏',
 '[00:00.00]<0,100>纯音乐，请欣赏',
 '[00:00.00]Instrumental',
 '[00:00.00] 制作人 : July\n[00:01.00] 作曲 : July\n[00:02.00] 编曲 : July\n[00:05.00]纯音乐，请欣赏',
 ]) assert.equal(isInstrumental({lyric}),true,lyric)
})

test('明确版本标签覆盖空歌词占位；实际歌词和未知空响应不会伪装成纯音乐',()=>{
 for(const title of ['Piano (Instrumental)','【纯音乐】夜曲','Night - Instrumental','【Playlist】纯音乐｜治愈时刻']) assert.equal(isInstrumental({title,lyric:'暂无歌词'}),true,title)
 for(const lyric of ['', '暂无歌词', '加载失败', '[00:00]纯音乐，请欣赏\n[00:02]I miss you']) assert.equal(isInstrumental({title:'普通歌曲',lyric}),false)
 assert.equal(isInstrumental({title:'Night (Instrumental)',lyric:'[00:01]A real verse'}),false)
})

function taskbarFixture(shell) {
  const events = new EventEmitter()
  const appSetting = { 'desktopLyric.taskbar': true, 'desktopLyric.taskbarPosition': 50 }
  const state = { status: 'playing', name: '歌曲', lyricLineText: '当前句', progress: 1, playbackRate: 1 }
  const screen = new EventEmitter()
  screen.getPrimaryDisplay = () => ({
    bounds: { x: 0, y: 0, width: 1920, height: 1080 },
    workArea: { x: 0, y: 0, width: 1920, height: 1032 },
  })
  const messages = []
  let win
  class BrowserWindow extends EventEmitter {
    constructor(options) {
      super()
      win = this
      this.visible = options.show
      this.getBounds = () => options
      this.webContents = Object.assign(new EventEmitter(), {
        isDestroyed: () => this.destroyed,
        isLoadingMainFrame: () => this.loading,
        send: (...args) => messages.push(args),
      })
      assert.equal(options.focusable, false)
    }
    setMenu() {}
    setIgnoreMouseEvents(ignore) { assert.equal(ignore, true) }
    setAlwaysOnTop(enabled) { this.onTop = enabled }
    getNativeWindowHandle() {
      const handle = Buffer.alloc(shell.bytes)
      handle.writeUInt32LE(123)
      return handle
    }
    async loadFile() { this.loading = true }
    isVisible() { return this.visible }
    isDestroyed() { return !!this.destroyed }
    showInactive() { this.visible = true }
    moveTop() { assert(this.visible && !this.destroyed); this.onTop = true; this.moves = (this.moves || 0) + 1 }
    hide() { this.visible = false }
    destroy() { this.destroyed = true; this.emit('closed') }
  }
  const electron = { app: new EventEmitter(), nativeTheme: new EventEmitter(), screen, BrowserWindow }
  const source = fs.readFileSync(path.join(root, 'src/main/modules/taskbarLyrics.ts'), 'utf8')
  const scope = {
    exports: {}, __dirname, process: { platform: 'win32' },
    global: { lx: { event_app: events, appSetting, player_status: state } },
    require: id => {
      if (id === 'electron') return electron
      if (id !== 'koffi') return require(id)
      if (!shell) throw new Error('Native module unavailable')
      return { load: name => {
        assert.equal(name, 'user32.dll')
        return { func: signature => shell[signature.match(/__stdcall (\w+)\(/)[1]] }
      } }
    },
  }
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText, scope)
  scope.exports.setupTaskbarLyrics()
  events.emit('main_window_inited')
  win.webContents.emit('did-finish-load')
  win.loading = false
  win.webContents.emit('did-stop-loading')
  const play = change => {
    Object.assign(state, change)
    events.emit('player_status', change)
  }
  return { win, events, messages, play, appSetting }
}

function taskbarShell(bytes) {
  const shell = {
    bytes, bar: 456, owner: 0, blocked: false, attempts: [],
    FindWindowW(cls, title) {
      assert.equal(cls, 'Shell_TrayWnd')
      assert.equal(title, null)
      return shell.bar
    },
    GetWindow(hwnd, cmd) {
      assert.equal(hwnd, 123)
      assert.equal(cmd, 4)
      return shell.owner
    },
    [bytes === 8 ? 'SetWindowLongPtrW' : 'SetWindowLongW'](hwnd, index, owner) {
      shell.attempts.push([hwnd, index, owner])
      if (!shell.blocked) shell.owner = owner
      return 0
    },
  }
  return shell
}

test('开始菜单展开时歌词跟随任务栏层级，失焦、进度和恢复播放无需重复置顶', () => {
  const shell = taskbarShell(8)
  const { win, events, play, messages } = taskbarFixture(shell)
  assert.equal(shell.owner, shell.bar)
  events.emit('main_window_blur')
  play({ progress: 1.5 })
  play({ status: 'paused' })
  assert.equal(win.visible, false)
  play({ status: 'playing', lyricLineText: '下一句' })
  assert.equal(win.visible, true)
  assert.equal(messages.at(-1)[1], '下一句')
  assert.deepEqual(shell.attempts, [[123, -8, 456]])
  assert.equal(win.moves || 0, 0)
})

test('系统暂时拒绝关联时保留置顶，任务栏可用后重试，句柄变化时重新关联', () => {
  const shell = taskbarShell(4)
  shell.blocked = true
  const { win, play } = taskbarFixture(shell)
  assert.equal(win.moves, 1)
  assert.equal(shell.owner, 0)
  shell.blocked = false
  play({ progress: 1.25 })
  assert.equal(shell.owner, 456)
  shell.owner = shell.bar = 0
  play({ progress: 1.5 })
  assert.equal(win.moves, 2)
  shell.bar = 789
  play({ progress: 1.75 })
  assert.deepEqual(shell.attempts, [[123, -8, 456], [123, -8, 456], [123, -8, 789]])
  assert.equal(shell.owner, 789)
})

test('任务栏歌词加载完立即显示，任务栏盖住窗口后失焦或后台播放进度都能恢复层级', () => {
  const { win, events, messages, play } = taskbarFixture()
  assert.equal(win.visible, true)
  assert.deepEqual(messages[0].slice(0, 2), ['taskbar-lyric', '当前句'])
  win.onTop = false
  events.emit('main_window_blur')
  assert.equal(win.onTop, true)
  win.onTop = false
  play({ progress: 1.25 })
  assert.equal(win.onTop, true)
  assert.deepEqual(messages.slice(1), [['taskbar-clock', 1.25, 1]])
  win.onTop = false
  play({ lyricLineText: '下一句' })
  assert.equal(win.onTop, true)
  assert.equal(messages.at(-1)[1], '下一句')
})

test('暂停、全屏和关闭任务栏歌词后，失焦与进度事件不能重新置顶或显示窗口', () => {
  const { win, events, play, appSetting } = taskbarFixture()
  const checkHidden = () => {
    events.emit('main_window_blur')
    play({ progress: 2 })
    assert.equal(win.visible, false)
  }
  play({ status: 'paused' })
  checkHidden()
  play({ status: 'playing' })
  assert.equal(win.visible, true)
  events.emit('main_window_fullscreen', true)
  checkHidden()
  events.emit('main_window_fullscreen', false)
  assert.equal(win.visible, true)
  appSetting['desktopLyric.taskbar'] = false
  events.emit('updated_config', ['desktopLyric.taskbar'])
  assert.equal(win.destroyed, true)
  events.emit('main_window_blur')
  play({ progress: 3 })
})
