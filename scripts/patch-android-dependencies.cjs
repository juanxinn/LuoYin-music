// 固定版本原生依赖的兼容补丁，安装依赖及本地构建前执行，避免只修改 node_modules。
const fs = require('node:fs')
const path = require('node:path')

function patch(relative, before, after) {
  const file = path.join(__dirname, '..', 'node_modules', relative)
  const source = fs.readFileSync(file, 'utf8')
  const normalized = source.replace(/\r\n/g, '\n')
  if (normalized.includes(after)) return
  if (!normalized.includes(before)) throw new Error(`原生依赖已变化，请重新检查补丁：${relative}`)
  const result = normalized.replace(before, after)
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

// 系统再次 startService 时不能重建 MusicManager，否则旧播放实例与绑定对象脱节。
patch('react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service/MusicService.java',
  '        manager = new MusicManager(this);\n        handler = new Handler();',
  '        if (manager == null) {\n            manager = new MusicManager(this);\n            handler = new Handler();\n        }')

const metadataManager = 'react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service/metadata/MetadataManager.java'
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
