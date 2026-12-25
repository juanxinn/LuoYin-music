// 固定版本原生依赖的兼容补丁，安装依赖及本地构建前执行，避免只修改 node_modules。
const fs = require('node:fs')
const path = require('node:path')

function patch(relative, before, after, replaceAll = false) {
  const file = path.join(__dirname, '..', 'node_modules', relative)
  const source = fs.readFileSync(file, 'utf8')
  const normalized = source.replace(/\r\n/g, '\n')
  if (normalized.includes(after) && (!replaceAll || !normalized.includes(before))) return
  if (!normalized.includes(before)) throw new Error(`原生依赖已变化，请重新检查补丁：${relative}`)
  const result = replaceAll ? normalized.replaceAll(before, after) : normalized.replace(before, after)
  fs.writeFileSync(file, source.includes('\r\n') ? result.replace(/\n/g, '\r\n') : result)
}

// Activity 统一管理底部手势条。RNN 在切页时只处理页面显式指定的显隐。
const navigationJava = 'react-native-navigation/lib/android/app/src/main/java/com/reactnativenavigation/'
patch(navigationJava + 'viewcontrollers/viewcontroller/Presenter.java',
  'private void applyNavigationBarVisibility(NavigationBarOptions options) {',
  'private void applyNavigationBarVisibility(NavigationBarOptions options) {\n        if (!options.isVisible.hasValue()) return;')

// 显示状态栏或导航栏时保留 Activity 安装的 edge-to-edge，避免转场中改变内容边界。
for (const bar of ['statusBars', 'navigationBars']) {
  const showBar = `WindowInsetsControllerCompat(window, view).show(WindowInsetsCompat.Type.${bar}())`
  patch(navigationJava + 'utils/SystemUiUtils.kt',
    'WindowCompat.setDecorFitsSystemWindows(window, true)\n            ' + showBar,
    '// Q-music keeps edge-to-edge when showing system bars.\n            ' + showBar)
}

// 递归扫描普通路径时识别目录软链接。SAF 文档使用提供方返回的 URI 去重。
patch('react-native-file-system/android/src/main/java/com/filesystem/Utils.java',
  'fileMap.putString("path", file.getAbsolutePath());',
  'fileMap.putString("path", file.getAbsolutePath());\n' +
  '    if (file.isDirectory()) {\n' +
  '      try {\n' +
  '        fileMap.putBoolean("isSymbolicLink", android.system.OsConstants.S_ISLNK(android.system.Os.lstat(file.getAbsolutePath()).st_mode));\n' +
  '      } catch (android.system.ErrnoException e) { fileMap.putBoolean("isSymbolicLink", true); }\n' +
  '    }')

// 批量读取 SAF 文件标签后由 MediaFile.closeFile() 释放描述符。
patch('react-native-local-media-metadata/android/src/main/java/com/localmediametadata/MediaFile.java',
  'ParcelFileDescriptor parcelFileDescriptor = context.getContentResolver().openFileDescriptor',
  'this.parcelFileDescriptor = context.getContentResolver().openFileDescriptor')

// FLAC 元数据块含非法类型（如 type 127）时 jaudiotagger 整首抛异常放弃。
// 失败后改用 Android 系统 MediaMetadataRetriever 读取（系统解码器会跳过非法块），再退到文件名解析。
const metadataJava = 'react-native-local-media-metadata/android/src/main/java/com/localmediametadata/Metadata.java'
patch(metadataJava,
  'import android.os.Bundle;',
  'import android.os.Bundle;\nimport android.net.Uri;\nimport android.media.MediaMetadataRetriever;\nimport android.util.Log;')
patch(metadataJava,
  '      AudioFile audioFile = AudioFileIO.read(file);\n' +
  '      return buildMetadata(mediaFile, audioFile.getAudioHeader(), audioFile.getTagOrCreateDefault());',
  '      try {\n' +
  '        AudioFile audioFile = AudioFileIO.read(file);\n' +
  '        return buildMetadata(mediaFile, audioFile.getAudioHeader(), audioFile.getTagOrCreateDefault());\n' +
  '      } catch (Exception err) {\n' +
  '        Log.w("Metadata", "jaudiotagger failed, fallback to system retriever: " + err.getMessage());\n' +
  '        return buildFallbackMetadata(context, filePath, file.getName(), mediaFile.size());\n' +
  '      }')
patch(metadataJava,
  '  static public void writeMetadata(File file, Bundle metadata, boolean isOverwrite) throws Exception {',
  '  static private WritableMap buildFallbackMetadata(ReactApplicationContext context, String filePath, String fileName, long size) {\n' +
  '    WritableMap params = Arguments.createMap();\n' +
  '    String name = "", singer = "", album = "";\n' +
  '    long interval = 0;\n' +
  '    MediaMetadataRetriever retriever = new MediaMetadataRetriever();\n' +
  '    try {\n' +
  '      if (filePath.startsWith("content://")) retriever.setDataSource(context, Uri.parse(filePath));\n' +
  '      else retriever.setDataSource(filePath);\n' +
  '      name = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE);\n' +
  '      if (name == null) name = "";\n' +
  '      singer = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST);\n' +
  '      if (singer == null) singer = "";\n' +
  '      album = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM);\n' +
  '      if (album == null) album = "";\n' +
  '      String duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);\n' +
  '      if (duration != null) interval = Long.parseLong(duration) / 1000;\n' +
  '    } catch (Exception ignored) {\n' +
  '    } finally {\n' +
  '      try { retriever.release(); } catch (Exception ignored) {}\n' +
  '    }\n' +
  '    String base = Utils.getName(fileName);\n' +
  '    int dash = base.indexOf(\'-\');\n' +
  '    if (name.isEmpty()) name = dash > 0 ? base.substring(0, dash).trim() : base;\n' +
  '    if (singer.isEmpty() && dash > 0) singer = base.substring(dash + 1).trim();\n' +
  '    params.putString("name", name);\n' +
  '    params.putString("singer", singer.replaceAll("\\\\u0000", "、"));\n' +
  '    params.putString("albumName", album);\n' +
  '    params.putDouble("interval", interval);\n' +
  '    params.putString("bitrate", "");\n' +
  '    params.putString("type", "FLAC");\n' +
  '    params.putString("ext", Utils.getFileExtension(fileName));\n' +
  '    params.putDouble("size", size);\n' +
  '    return params;\n' +
  '  }\n\n' +
  '  static public void writeMetadata(File file, Bundle metadata, boolean isOverwrite) throws Exception {')

// 原生读取异常原先被吞成 null，诊断日志看不到失败原因；改成带 __read_error 字段的对象返回。
patch('react-native-local-media-metadata/android/src/main/java/com/localmediametadata/MetadataCallable.java',
  'import com.facebook.react.bridge.WritableMap;',
  'import com.facebook.react.bridge.WritableMap;\nimport com.facebook.react.bridge.Arguments;')
patch('react-native-local-media-metadata/android/src/main/java/com/localmediametadata/MetadataCallable.java',
  '      } catch (Exception err) {\n        Log.e("ReadMetadata", "Read Metadata Error:");\n        err.printStackTrace();\n        return null;\n      }',
  '      } catch (Exception err) {\n' +
  '        Log.e("ReadMetadata", "Read Metadata Error:");\n' +
  '        err.printStackTrace();\n' +
  '        WritableMap error = Arguments.createMap();\n' +
  '        error.putString("__read_error", err.getClass().getName() + ": " + String.valueOf(err.getMessage()));\n' +
  '        return error;\n' +
  '      }')

// RN 0.73 的插件把 Gradle 8.11+ 的 API 弃用警告当成错误；只解除该插件的警告升级。
patch('@react-native/gradle-plugin/build.gradle.kts',
  '    allWarningsAsErrors = true',
  '    allWarningsAsErrors = false // Q-music: Gradle 8.11 compatibility')

const trackPlayerJava = 'react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/'
// 系统再次 startService 时不能重建 MusicManager，否则旧播放实例与绑定对象脱节。
patch(trackPlayerJava + 'service/MusicService.java',
  '        manager = new MusicManager(this);\n        handler = new Handler();',
  '        if (manager == null) {\n            manager = new MusicManager(this);\n            handler = new Handler();\n        }')

// 任务移除时不要派发普通暂停事件，否则 JS 会刷新已销毁的通知。
patch(trackPlayerJava + 'service/MusicService.java',
  '    MusicManager manager;',
  '    public static boolean taskRemoved;\n    MusicManager manager;')
patch(trackPlayerJava + 'service/MusicService.java',
  `            if (manager != null && manager.getPlayback() != null) {
                manager.getPlayback().stop();
            }
            destroy();`,
  `            taskRemoved = true;
            emit("playback-task-removed", null);
            destroy();
            stopForeground(true);`)

// 和 onTaskRemoved 在同一主线程检查、执行，避免后台轮询重新 startService 或访问失效的 binder。
const musicModule = trackPlayerJava + 'module/MusicModule.java'
// 系统直接停止服务时，断开连接可能早于 onDestroy。下次播放会主动重绑，旧连接在这里释放。
patch(musicModule, '    public void onServiceDisconnected(ComponentName name) {\n        binder = null;',
  `    public void onServiceDisconnected(ComponentName name) {
        if (binder != null) getReactApplicationContext().unbindService(this);
        binder = null;`)
patch(musicModule, '        waitForConnection(() -> binder.setupPlayer(options, promise));',
  '        waitForConnection(promise, () -> binder.setupPlayer(options, promise));')
patch(musicModule, '    private void waitForConnection(Runnable r) {\n        if(binder != null) {\n            binder.post(r);',
  `    private void waitForConnection(Promise callback, Runnable r) {
        com.facebook.react.bridge.UiThreadUtil.runOnUiThread(() -> {
            if (MusicService.taskRemoved) {
                if (getReactApplicationContext().getLifecycleState() != com.facebook.react.common.LifecycleState.RESUMED) {
                    callback.resolve(null);
                    return;
                }
                MusicService.taskRemoved = false;
                binder = null;
                connecting = false;
            }
            connectOrRun(r);
        });
    }

    private void connectOrRun(Runnable r) {
        if(binder != null) {
            r.run();`)
// 其余 React 方法的 Promise 参数都名为 callback，任务移除后也要结束这些请求。
patch(musicModule, 'waitForConnection(() ->', 'waitForConnection(callback, () ->', true)

// 诊断只观察现有服务，不通过 JS 查询播放器（查询本身可能启动服务）。
const musicService = trackPlayerJava + 'service/MusicService.java'
patch(musicService, '    Handler handler;',
  `    Handler handler;

    public interface Observer {
        void onEvent(MusicService service, String event);
    }
    public static Observer observer;
    void trace(String event) {
        if (observer != null) observer.onEvent(this, event);
    }
    public String playbackSnapshot() {
        if (manager == null) return "released";
        return "stopWithApp=" + manager.shouldStopWithApp() +
            " session=" + manager.getMetadata().getSession().isActive() +
            (manager.getPlayback() == null ? " noPlayer" :
             " state=" + manager.getPlayback().getState() + " positionMs=" + manager.getPlayback().getPosition());
    }`)
patch(musicService, '    public int onStartCommand(Intent intent, int flags, int startId) {',
  `    public int onStartCommand(Intent intent, int flags, int startId) {
        trace(intent != null && Intent.ACTION_MEDIA_BUTTON.equals(intent.getAction()) ? "mediaButton" : "serviceStart");`)
patch(musicService, '        super.onTaskRemoved(rootIntent);',
  '        trace("onTaskRemoved");\n        super.onTaskRemoved(rootIntent);')
patch(musicService, '            stopForeground(true);\n            stopSelf();',
  '            stopForeground(true);\n            stopSelf();\n            trace("stopSelf");')
patch(musicService, '        destroy();\n        stopForeground(true);',
  '        destroy();\n        stopForeground(true);\n        trace("serviceDestroyed");')

// 澎湃系统可能只发送 Activity.onDestroy。复用同一释放路径，不启动新服务，也不依赖 JS 调度。
patch(musicService, '        super.onCreate();',
  '        super.onCreate();\n        running = new java.lang.ref.WeakReference<>(this);')
patch(musicService, '        super.onDestroy();',
  '        if (running.get() == this) running.clear();\n        super.onDestroy();')
const musicServiceSourceBeforeDismissPatch = fs.readFileSync(path.join(__dirname, '..', 'node_modules', musicService), 'utf8')
if (!musicServiceSourceBeforeDismissPatch.includes('public static void onLastTaskDismissed()')) {
  patch(musicService, '    @Override\n    public void onTaskRemoved(Intent rootIntent) {',
    `    private static java.lang.ref.WeakReference<MusicService> running = new java.lang.ref.WeakReference<>(null);

    public static void onLastTaskDismissed() {
        MusicService service = running.get();
        if (service == null || taskRemoved) return;
        service.trace("lastTaskDismissed");
        service.destroy();
        service.stopForeground(true);
        service.stopSelf();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {`)
}
patch(trackPlayerJava + 'service/MusicManager.java', '        this.stopWithApp = stopWithApp;',
  '        this.stopWithApp = stopWithApp;\n        service.trace("options");')
patch(trackPlayerJava + 'service/MusicManager.java', '        service.emit(MusicEvents.PLAYBACK_STATE, bundle);',
  '        service.trace("stateChanged");\n        service.emit(MusicEvents.PLAYBACK_STATE, bundle);')

// stopWithTask 会让系统直接结束服务而跳过 onTaskRemoved。此时也要阻止旧请求唤醒服务。
// 主动 destroy 已经清空 manager，Activity 先收到销毁时也不会二次通知。
patch(musicService, '    public void onDestroy() {',
  `    public void onDestroy() {
        if (manager != null && manager.shouldStopWithApp() && !taskRemoved) {
            taskRemoved = true;
            trace("systemServiceStop");
            emit("playback-task-removed", null);
        }`)
// 在释放缓存和播放器之前停止音频输出。先移除监听器，防止 pause/stop 回调触发 JS 队列处理。
patch(trackPlayerJava + 'service/player/ExoPlayback.java', '    public void destroy() {',
  `    public void silenceForTaskRemoval() {
        player.removeListener(this);
        player.setVolume(0f);
        player.pause();
        player.stop();
    }

    public void destroy() {`)
patch(musicService, '            manager.destroy();',
  `            if (taskRemoved && manager.getPlayback() != null) {
                try {
                    manager.getPlayback().silenceForTaskRemoval();
                    trace("outputStopped");
                } catch (RuntimeException error) {
                    trace("outputStopError");
                }
            }
            manager.destroy();`)

// 小米 Android 17 划掉任务后可能继续输出已缓存的音乐。所有构建共用限制，保留用户原设置。
patch(musicService, '    public static boolean taskRemoved;',
  `    public static final boolean AUDIO_OFFLOAD_BLOCKED = android.os.Build.VERSION.SDK_INT == 37
            && "Xiaomi".equalsIgnoreCase(android.os.Build.MANUFACTURER);
    public static boolean taskRemoved;`)
patch(trackPlayerJava + 'service/MusicManager.java',
  '        boolean shouldEnableAudioOffload = options.getBoolean("audioOffload", true);',
  `        boolean shouldEnableAudioOffload = options.getBoolean("audioOffload", true) && !MusicService.AUDIO_OFFLOAD_BLOCKED;
        service.trace(shouldEnableAudioOffload ? "offloadAllowed" : "offloadDisabled");`)

const metadataManager = trackPlayerJava + 'service/metadata/MetadataManager.java'
// target 31+ 必须声明 PendingIntent 的可变性；打开播放器不需要可变 Intent。
patch(metadataManager,
  'PendingIntent.getActivity(context, 0, openApp, PendingIntent.FLAG_CANCEL_CURRENT)',
  'PendingIntent.getActivity(context, 0, openApp, PendingIntent.FLAG_CANCEL_CURRENT | PendingIntent.FLAG_IMMUTABLE)')

// 同时支持播放/暂停时声明切换语义，供系统媒体卡及耳机按键使用。
patch(metadataManager,
  '        pb.setActions(actions);',
  '        long sessionActions = actions;\n' +
  '        if ((actions & PlaybackStateCompat.ACTION_PLAY) != 0 && (actions & PlaybackStateCompat.ACTION_PAUSE) != 0) {\n' +
  '            sessionActions |= PlaybackStateCompat.ACTION_PLAY_PAUSE;\n' +
  '        }\n' +
  '        pb.setActions(sessionActions);')

// 暂停状态的预加载在播放器内叫 CONNECTING；系统媒体卡会把它当成播放中。
// 媒体会话单独归一为 PAUSED，并停止进度外推，保留 JS 的加载事件语义。
patch(metadataManager,
  '        pb.setState(playback.getState(), playback.getPosition(), playback.getRate());',
  '        int sessionState = playback.getState();\n' +
  '        if (sessionState == PlaybackStateCompat.STATE_CONNECTING) sessionState = PlaybackStateCompat.STATE_PAUSED;\n' +
  '        float sessionSpeed = sessionState == PlaybackStateCompat.STATE_PLAYING ? playback.getRate() : 0f;\n' +
  '        pb.setState(sessionState, playback.getPosition(), sessionSpeed);')

// 曲目信息可能跨桥延迟到达，通知按钮必须取原生此刻的状态，不采用旧 JS 快照。
patch(metadataManager,
  '        updatePlayback(isPlaying);',
  '        updatePlayback(Utils.isPlaying(playback.getState()));')

// Add stateful favorite and desktop-lyrics controls around the transport actions.
const trackPlayerResourceDirectory = path.join(__dirname, '..', 'node_modules', 'react-native-track-player', 'android', 'src', 'main', 'res', 'drawable')
fs.mkdirSync(trackPlayerResourceDirectory, { recursive: true })
const trackPlayerActionResources = {
  'ic_favorite_outline.xml': `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="M20.84,4.61a5.5,5.5 0,0 0,-7.78 0L12,5.67 10.94,4.61a5.5,5.5 0,0 0,-7.78 7.78l1.06,1.06L12,21.23l7.78,-7.78 1.06,-1.06a5.5,5.5 0,0 0,0 -7.78zM19.42,10.97L12,18.39 4.58,10.97a3.5,3.5 0,1 1,4.95 -4.95L12,8.5l2.47,-2.48a3.5,3.5 0,1 1,4.95 4.95z" />
  </vector>`,
  'ic_favorite_filled_red.xml': `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFF3B30" android:pathData="M12,21.35l-1.45,-1.32C5.4,15.36 2,12.28 2,8.5 2,5.42 4.42,3 7.5,3c1.74,0 3.41,0.81 4.5,2.09C13.09,3.81 14.76,3 16.5,3 19.58,3 22,5.42 22,8.5c0,3.78 -3.4,6.86 -8.55,11.54z" />
  </vector>`,
  'ic_lyrics.xml': `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="M18,3H6C4.9,3 4,3.9 4,5v14c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V5c0,-1.1 -0.9,-2 -2,-2zM18,19H6V5h12v14zM7,7h5v2H7zM7,11h4v2H7zM14,9V7h2V5h2v2h2v2h-2v3.5a2.5,2.5 0,1 1,-2 -2.45V9z" />
  </vector>`,
  'ic_lyrics_enabled.xml': `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FF9E9E9E" android:pathData="M18,3H6C4.9,3 4,3.9 4,5v14c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V5c0,-1.1 -0.9,-2 -2,-2zM18,19H6V5h12v14zM7,7h5v2H7zM7,11h4v2H7zM14,9V7h2V5h2v2h2v2h-2v3.5a2.5,2.5 0,1 1,-2 -2.45V9z" />
  </vector>`,
  'ic_lyrics_disabled.xml': `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="M18,3H6C4.9,3 4,3.9 4,5v14c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V5c0,-1.1 -0.9,-2 -2,-2zM18,19H6V5h12v14zM7,7h5v2H7zM7,11h4v2H7zM14,9V7h2V5h2v2h2v2h-2v3.5a2.5,2.5 0,1 1,-2 -2.45V9z" />
  </vector>`,
}
for (const [name, content] of Object.entries(trackPlayerActionResources)) {
  const file = path.join(trackPlayerResourceDirectory, name)
  fs.writeFileSync(file, content + '\n')
}
const trackPlayerTextActionResourceDirectory = path.join(path.dirname(trackPlayerResourceDirectory), 'drawable-xxhdpi')
fs.mkdirSync(trackPlayerTextActionResourceDirectory, { recursive: true })
const trackPlayerTextActionResources = ['ic_lyrics_text_white.png', 'ic_lyrics_text_gray.png']
for (const name of trackPlayerTextActionResources) {
  const sourceFile = path.join(__dirname, 'assets', 'notification-icons', name)
  const legacyFile = path.join(trackPlayerResourceDirectory, name)
  if (fs.existsSync(legacyFile)) fs.unlinkSync(legacyFile)
  fs.writeFileSync(path.join(trackPlayerTextActionResourceDirectory, name), fs.readFileSync(sourceFile))
}

const metadataFieldsSource = fs.readFileSync(path.join(__dirname, '..', 'node_modules', metadataManager), 'utf8')
if (!metadataFieldsSource.includes('private boolean favoriteEnabled = false, lyricsEnabled = false;')) {
  if (metadataFieldsSource.includes('private Action favoriteAction, lyricsAction;')) {
    patch(metadataManager,
      '    private Action favoriteAction, lyricsAction;',
      '    private Action favoriteAction, lyricsAction;\n    private boolean favoriteEnabled = false, lyricsEnabled = false;')
  } else {
    patch(metadataManager,
      '    private Action previousAction, rewindAction, playAction, pauseAction, stopAction, forwardAction, nextAction;',
      '    private Action previousAction, rewindAction, playAction, pauseAction, stopAction, forwardAction, nextAction;\n' +
      '    private Action favoriteAction, lyricsAction;\n' +
      '    private boolean favoriteEnabled = false, lyricsEnabled = false;')
  }
}
patch(metadataManager,
  '        this.manager = manager;\n\n        String channel = Utils.getNotificationChannel(service);',
  `        this.manager = manager;
        android.content.SharedPreferences actionStates = service.getSharedPreferences("luoyin_notification_actions", Context.MODE_PRIVATE);
        favoriteEnabled = actionStates.getBoolean("favorite_enabled", false);
        lyricsEnabled = actionStates.getBoolean("lyrics_enabled", false);

        String channel = Utils.getNotificationChannel(service);`)
const metadataActionStateMethods = `    public void setAppActionStates(boolean favoriteEnabled, boolean lyricsEnabled) {
        this.favoriteEnabled = favoriteEnabled;
        this.lyricsEnabled = lyricsEnabled;
        favoriteAction = createAppAction("收藏", "favorite", getFavoriteIcon(), 3101);
        lyricsAction = createAppAction("词", "lyrics", getLyricsIcon(), 3102);
        ExoPlayback playback = manager.getPlayback();
        updatePlayback(playback != null && Utils.isPlaying(playback.getState()));
        if (playback != null) updatePlaybackState(playback);
        updateNotification();
    }

    private int getFavoriteIcon() {
        return favoriteEnabled ? R.drawable.ic_favorite_filled_red : R.drawable.ic_favorite_outline;
    }

    private int getLyricsIcon() {
        return lyricsEnabled ? R.drawable.ic_lyrics_text_gray : R.drawable.ic_lyrics_text_white;
    }
`
let metadataMethodsSource = fs.readFileSync(path.join(__dirname, '..', 'node_modules', metadataManager), 'utf8')
const metadataActionStateMethodsStart = metadataMethodsSource.indexOf('    public void setAppActionStates(boolean favoriteEnabled, boolean lyricsEnabled) {')
const metadataRatingTypeStart = metadataMethodsSource.indexOf('    public int getRatingType() {', metadataActionStateMethodsStart)
if (metadataActionStateMethodsStart >= 0 && metadataRatingTypeStart >= 0) {
  metadataMethodsSource = metadataMethodsSource.slice(0, metadataActionStateMethodsStart) + metadataActionStateMethods + metadataMethodsSource.slice(metadataRatingTypeStart)
  fs.writeFileSync(path.join(__dirname, '..', 'node_modules', metadataManager), metadataMethodsSource)
} else if (metadataActionStateMethodsStart < 0 && metadataRatingTypeStart >= 0) {
  metadataMethodsSource = metadataMethodsSource.slice(0, metadataRatingTypeStart) + metadataActionStateMethods + metadataMethodsSource.slice(metadataRatingTypeStart)
  fs.writeFileSync(path.join(__dirname, '..', 'node_modules', metadataManager), metadataMethodsSource)
} else {
  throw new Error('媒体动作状态方法锚点已变化，请重新检查补丁')
}
patch(musicService,
  `    public static void onLastTaskDismissed() {
        MusicService service = running.get();
        if (service == null || taskRemoved) return;
        service.trace("lastTaskDismissed");
        service.destroy();`,
  `    public static void updateNotificationActionStates(boolean favoriteEnabled, boolean lyricsEnabled) {
        MusicService service = running.get();
        if (service == null || service.handler == null) return;
        service.handler.post(() -> {
            if (service.manager != null) service.manager.getMetadata().setAppActionStates(favoriteEnabled, lyricsEnabled);
        });
    }

    public static void onLastTaskDismissed() {
        MusicService service = running.get();
        if (service == null || taskRemoved) return;
        service.trace("lastTaskDismissed");
        service.destroy();`)

const buttonEvents = trackPlayerJava + 'service/metadata/ButtonEvents.java'
patch(buttonEvents,
  'import android.annotation.SuppressLint;',
  'import android.annotation.SuppressLint;\nimport android.content.Intent;')
const legacyButtonAction = `        Intent launch = service.getPackageManager().getLaunchIntentForPackage(service.getPackageName());
        if (launch == null) return;
        launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        launch.putExtra("cn.toside.music.mobile.notification_action", notificationAction);
        service.startActivity(launch);`
const legacyDirectButtonAction = '        LyricModule.dispatchNotificationAction(service, notificationAction);'
const broadcastButtonAction = `        Intent notificationIntent = new Intent();
        notificationIntent.setClassName(service, "cn.toside.music.mobile.lyric.NotificationActionReceiver");
        notificationIntent.putExtra("cn.toside.music.mobile.notification_action", notificationAction);
        service.sendBroadcast(notificationIntent);`
const customButtonAction = `    @Override
    public void onCustomAction(String action, Bundle extras) {
        String notificationAction;
        if ("luoyin.favorite".equals(action)) notificationAction = "favorite";
        else if ("luoyin.lyrics".equals(action)) notificationAction = "lyrics";
        else return;

${broadcastButtonAction}
    }`
let buttonSource = fs.readFileSync(path.join(__dirname, '..', 'node_modules', buttonEvents), 'utf8').replace(/\r\n/g, '\n')
if (buttonSource.includes('import cn.toside.music.mobile.lyric.LyricModule;')) {
  patch(buttonEvents, 'import cn.toside.music.mobile.lyric.LyricModule;', '', true)
  buttonSource = buttonSource.replace('import cn.toside.music.mobile.lyric.LyricModule;', '')
}
if (buttonSource.includes(legacyDirectButtonAction)) {
  patch(buttonEvents, legacyDirectButtonAction, broadcastButtonAction)
} else if (buttonSource.includes(legacyButtonAction)) {
  patch(buttonEvents, legacyButtonAction, broadcastButtonAction)
} else if (!buttonSource.includes(broadcastButtonAction)) {
  patch(buttonEvents, '\n}', `\n${customButtonAction}\n}`)
}

const metadataActionFieldsSource = fs.readFileSync(path.join(__dirname, '..', 'node_modules', metadataManager), 'utf8')
if (!metadataActionFieldsSource.includes('private Action favoriteAction, lyricsAction;')) {
  patch(metadataManager,
    '    private Action previousAction, rewindAction, playAction, pauseAction, stopAction, forwardAction, nextAction;',
    '    private Action previousAction, rewindAction, playAction, pauseAction, stopAction, forwardAction, nextAction;\n' +
    '    private Action favoriteAction, lyricsAction;')
}
const metadataSourceForActions = fs.readFileSync(path.join(__dirname, '..', 'node_modules', metadataManager), 'utf8').replace(/\r\n/g, '\n')
const legacyActionInitialization = `            favoriteAction = createAppAction("收藏", "favorite", R.drawable.ic_favorite_outline, 3101);
            lyricsAction = createAppAction("词", "lyrics", R.drawable.ic_lyrics, 3102);`
const statefulActionInitialization = `            favoriteAction = createAppAction("收藏", "favorite", getFavoriteIcon(), 3101);
            lyricsAction = createAppAction("词", "lyrics", getLyricsIcon(), 3102);`
if (metadataSourceForActions.includes(legacyActionInitialization)) {
  patch(metadataManager, legacyActionInitialization, statefulActionInitialization)
} else if (!metadataSourceForActions.includes('favoriteAction = createAppAction(')) {
  patch(metadataManager,
    '            // Update the action mask for the compact view',
    `${statefulActionInitialization}\n\n            // Update the action mask for the compact view`)
}
patch(metadataManager,
  '        addAction(previousAction, PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS, compact);',
  `        if (favoriteAction != null) builder.addAction(favoriteAction);
        addAction(previousAction, PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS, compact);`)
patch(metadataManager,
  '        addAction(nextAction, PlaybackStateCompat.ACTION_SKIP_TO_NEXT, compact);',
  `        addAction(nextAction, PlaybackStateCompat.ACTION_SKIP_TO_NEXT, compact);
        if (lyricsAction != null) builder.addAction(lyricsAction);`)
const statefulPlaybackActions = `
        pb.addCustomAction(new PlaybackStateCompat.CustomAction.Builder(
                "luoyin.favorite", "收藏", getFavoriteIcon()).build());
        pb.addCustomAction(new PlaybackStateCompat.CustomAction.Builder(
                "luoyin.lyrics", "词", getLyricsIcon()).build());`
let playbackActionSource = fs.readFileSync(path.join(__dirname, '..', 'node_modules', metadataManager), 'utf8')
const updatePlaybackStateStart = playbackActionSource.indexOf('    private void updatePlaybackState(')
const updatePlaybackStateEnd = playbackActionSource.indexOf('        session.setPlaybackState(pb.build());', updatePlaybackStateStart)
if (updatePlaybackStateStart < 0 || updatePlaybackStateEnd < 0) throw new Error('媒体会话动作状态锚点已变化，请重新检查补丁')
let updatePlaybackStateSource = playbackActionSource.slice(updatePlaybackStateStart, updatePlaybackStateEnd)
updatePlaybackStateSource = updatePlaybackStateSource.replace(/^[ \t]*pb\.addCustomAction\(new PlaybackStateCompat\.CustomAction\.Builder\(\r?\n[ \t]*"luoyin\.(?:favorite|lyrics)", "[^"]+", .*?\)\.build\(\)\);\r?\n/gm, '')
playbackActionSource = playbackActionSource.slice(0, updatePlaybackStateStart) + updatePlaybackStateSource + statefulPlaybackActions + '\n' + playbackActionSource.slice(updatePlaybackStateEnd)
fs.writeFileSync(path.join(__dirname, '..', 'node_modules', metadataManager), playbackActionSource)
const metadataPath = path.join(__dirname, '..', 'node_modules', metadataManager)
const legacyAppAction = `    private Action createAppAction(String title, String action, int icon, int requestCode) {
        Intent intent = service.getPackageManager().getLaunchIntentForPackage(service.getPackageName());
        if (intent == null) return null;
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("cn.toside.music.mobile.notification_action", action);
        PendingIntent pendingIntent = PendingIntent.getActivity(service, requestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Action(icon, title, pendingIntent);
    }`
const classAppAction = `    private Action createAppAction(String title, String action, int icon, int requestCode) {
        Intent intent = new Intent(service, cn.toside.music.mobile.lyric.NotificationActionReceiver.class);
        intent.putExtra("cn.toside.music.mobile.notification_action", action);
        PendingIntent pendingIntent = PendingIntent.getBroadcast(service, requestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Action(icon, title, pendingIntent);
    }`
const broadcastAppAction = `    private Action createAppAction(String title, String action, int icon, int requestCode) {
        Intent intent = new Intent();
        intent.setClassName(service, "cn.toside.music.mobile.lyric.NotificationActionReceiver");
        intent.putExtra("cn.toside.music.mobile.notification_action", action);
        PendingIntent pendingIntent = PendingIntent.getBroadcast(service, requestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Action(icon, title, pendingIntent);
    }`
let metadataSource = fs.readFileSync(metadataPath, 'utf8').replace(/\r\n/g, '\n')
if (!metadataSource.includes(broadcastAppAction)) {
  if (metadataSource.includes(classAppAction)) patch(metadataManager, classAppAction, broadcastAppAction)
  else if (metadataSource.includes(legacyAppAction)) {
    patch(metadataManager, legacyAppAction, broadcastAppAction)
  } else {
    patch(metadataManager,
      '    private Action createAction(List<Integer> caps, long action, String title, int icon) {',
      `${broadcastAppAction}\n\n    private Action createAction(List<Integer> caps, long action, String title, int icon) {`)
  }
} else if (metadataSource.includes(legacyAppAction)) {
  patch(metadataManager, legacyAppAction, '', true)
}
