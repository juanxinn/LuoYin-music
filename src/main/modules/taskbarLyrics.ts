import { app, BrowserWindow, nativeTheme, screen } from 'electron'
import path from 'node:path'

interface User32 {
  func: (signature: string) => (...args: Array<string | number | null>) => number
}

// 开始菜单展开时，任务栏会升到普通置顶窗口之上。将任务栏设为歌词窗口的
// owner 让 Windows 同步调整层级，歌词仍使用屏幕坐标并保持鼠标穿透。
const GW_OWNER = 4
const GWLP_HWNDPARENT = -8
function createTaskbarLevelUpdater(window: BrowserWindow) {
  const fallback = () => { window.moveTop() }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const koffi = require('koffi') as { load: (lib: string) => User32 }
    const user32 = koffi.load('user32.dll')
    const handle = window.getNativeWindowHandle()
    const hwnd = handle.length === 8 ? Number(handle.readBigUInt64LE()) : handle.readUInt32LE()
    const findWindow = user32.func('uintptr_t __stdcall FindWindowW(str16 cls, str16 name)')
    const getWindow = user32.func('uintptr_t __stdcall GetWindow(uintptr_t hwnd, uint cmd)')
    const setter = handle.length === 8 ? 'SetWindowLongPtrW' : 'SetWindowLongW'
    const setOwner = user32.func(`intptr_t __stdcall ${setter}(uintptr_t hwnd, int index, intptr_t value)`)
    let taskbar = 0
    return () => {
      if (taskbar && getWindow(hwnd, GW_OWNER) === taskbar) return
      taskbar = findWindow('Shell_TrayWnd', null)
      if (taskbar) {
        setOwner(hwnd, GWLP_HWNDPARENT, taskbar)
        // 首次显示恰逢开始菜单展开时，系统可能暂时拒绝关联，随播放进度重试。
        if (getWindow(hwnd, GW_OWNER) === taskbar) return
      }
      fallback()
    }
  } catch {
    // 缺少对应架构的原生模块时仍可使用原有置顶方式。
    return fallback
  }
}

// 使用工作区与显示器的实际边界定位。自动隐藏任务栏没有可用区域时同步收起。
export const taskbarBounds = ({ bounds, workArea }: Electron.Display, position: number): Electron.Rectangle | null => {
  const along = Math.max(0, Math.min(100, position)) / 100
  const top = workArea.y - bounds.y
  const bottom = bounds.y + bounds.height - workArea.y - workArea.height
  const left = workArea.x - bounds.x
  const right = bounds.x + bounds.width - workArea.x - workArea.width
  const edge = Math.max(top, bottom, left, right)
  if (edge < 18 || edge > 160) return null
  if (edge === top || edge === bottom) {
    const width = Math.min(260, Math.round(bounds.width / 4))
    const height = Math.min(42, edge)
    return { width, height, x: bounds.x + Math.round((bounds.width - width) * along), y: (edge === top ? bounds.y : workArea.y + workArea.height) + Math.floor((edge - height) / 2) }
  }
  const height = Math.min(220, Math.round(bounds.height / 4))
  return { width: edge, height, x: edge === left ? bounds.x : workArea.x + workArea.width, y: bounds.y + Math.round((bounds.height - height) * along) }
}

export function setupTaskbarLyrics() {
  if (process.platform !== 'win32') return
  let win: BrowserWindow | null = null
  let updateLevel: (() => void) | undefined
  let ready = false
  let fullscreen = false
  const close = () => {
    if (win && !win.isDestroyed()) win.destroy()
    win = null
    updateLevel = undefined
  }
  const update = () => {
    if (!ready || !global.lx.appSetting['desktopLyric.taskbar']) { close(); return }
    const bounds = taskbarBounds(screen.getPrimaryDisplay(), global.lx.appSetting['desktopLyric.taskbarPosition'])
    const state = global.lx.player_status
    if (!bounds || fullscreen || state.status !== 'playing' || !state.name) { win?.hide(); return }
    if (!win) {
      const view = path.join(__dirname, 'taskbarLyrics')
      const window = new BrowserWindow({
        ...bounds,
        title: '落音· Taskbar Lyrics',
        show: false,
        frame: false,
        transparent: true,
        focusable: false,
        skipTaskbar: true,
        hasShadow: false,
        resizable: false,
        roundedCorners: false,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, preload: path.join(view, 'preload.cjs') },
      })
      win = window
      window.once('closed', () => {
        if (win !== window) return
        win = null
        updateLevel = undefined
      })
      window.setMenu(null)
      window.setIgnoreMouseEvents(true)
      window.setAlwaysOnTop(true, 'pop-up-menu')
      updateLevel = createTaskbarLevelUpdater(window)
      // did-finish-load 触发时主框架仍可能在加载，等下面的加载检查通过再发首行。
      window.webContents.once('did-stop-loading', () => { if (win === window) update() })
      void window.loadFile(path.join(view, 'index.html')).catch(() => { if (win === window) close() })
      return
    }
    if (win.isDestroyed() || win.webContents.isDestroyed() || win.webContents.isLoadingMainFrame()) return
    const current = win.getBounds()
    if (current.x !== bounds.x || current.y !== bounds.y || current.height !== bounds.height || current.width !== bounds.width) win.setBounds(bounds)
    win.webContents.send('taskbar-lyric', state.lyricLineText || state.name, state.lyricLineWords, nativeTheme.shouldUseDarkColorsForSystemIntegratedUI, bounds.height > bounds.width, state.progress, state.playbackRate)
    if (!win.isVisible()) win.showInactive()
    updateLevel?.()
  }
  global.lx.event_app.on('main_window_inited', () => { ready = true; update() })
  global.lx.event_app.on('main_window_blur', () => {
    if (win && !win.isDestroyed() && win.isVisible()) updateLevel?.()
  })
  global.lx.event_app.on('main_window_fullscreen', value => { fullscreen = value; update() })
  global.lx.event_app.on('main_window_close', () => { ready = false; close() })
  app.once('before-quit', () => { ready = false; close() })
  global.lx.event_app.on('updated_config', keys => {
    if (keys.includes('desktopLyric.taskbar') || keys.includes('desktopLyric.taskbarPosition')) update()
  })
  global.lx.event_app.on('player_status', change => {
    if (change.status != null || change.lyricLineText != null || change.lyricLineWords != null || change.name != null) update()
    else if (win && !win.isDestroyed() && !win.webContents.isDestroyed() && win.isVisible() && (change.progress != null || change.playbackRate != null)) {
      win.webContents.send('taskbar-clock', global.lx.player_status.progress, global.lx.player_status.playbackRate)
      updateLevel?.()
    }
  })
  screen.on('display-metrics-changed', update)
  screen.on('display-added', update)
  screen.on('display-removed', update)
  nativeTheme.on('updated', update)
}
