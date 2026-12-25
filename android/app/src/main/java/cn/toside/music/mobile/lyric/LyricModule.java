package cn.toside.music.mobile.lyric;

import android.content.Intent;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.LifecycleEventListener;
import com.facebook.react.modules.core.DeviceEventManagerModule;
import com.guichaguri.trackplayer.service.MusicService;

public class LyricModule extends ReactContextBaseJavaModule implements LifecycleEventListener {
  private static volatile LyricModule activeModule;
  private static final Object PENDING_ACTION_LOCK = new Object();
  private static final String NOTIFICATION_ACTION_KEY = "cn.toside.music.mobile.notification_action";
  private static final String NOTIFICATION_ACTION_EVENT = "luoyin-notification-action";
  private final ReactApplicationContext reactContext;
  Lyric lyric;
  // final Map<String, Object> constants = new HashMap<>();

  boolean isShowTranslation = false;
  boolean isShowRoma = false;
  float playbackRate = 1;

  private int listenerCount = 0;
  private volatile boolean notificationActionListenerReady = false;
  private boolean desktopLyricHiddenForApp = false;
  private boolean hostResumed = false;

  LyricModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
    activeModule = this;
    reactContext.addLifecycleEventListener(this);

    // constants.put("THEME_GREEN", "#07c556");
    // constants.put("THEME_YELLOW", "#fffa12");
    // constants.put("THEME_BLUE", "#19b5fe");
    // constants.put("THEME_RED", "#ff1222");
    // constants.put("THEME_PINK", "#f1828d");
    // constants.put("THEME_PURPLE", "#c851d4");
    // constants.put("THEME_ORANGE", "#fffa12");
    // constants.put("THEME_GREY", "#bdc3c7");
  }

  @Override
  public String getName() {
    return "LyricModule";
  }

  public static void dispatchNotificationAction(Context context, String action) {
    if (action == null || action.isEmpty()) return;
    enqueuePendingNotificationAction(context, action);
    LyricModule module = activeModule;
    if (module == null || !module.reactContext.hasActiveCatalystInstance() || !module.notificationActionListenerReady) {
      return;
    }

    com.facebook.react.bridge.UiThreadUtil.runOnUiThread(() -> {
      if (module.reactContext.hasActiveCatalystInstance() && module.notificationActionListenerReady) {
        module.reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
            .emit(NOTIFICATION_ACTION_EVENT, Arguments.createMap());
      }
    });
  }

  private static void enqueuePendingNotificationAction(Context context, String action) {
    synchronized (PENDING_ACTION_LOCK) {
      android.content.SharedPreferences preferences = context.getSharedPreferences("luoyin_notification_actions", Context.MODE_PRIVATE);
      String pending = preferences.getString("pending_action", "");
      preferences.edit().putString("pending_action", pending.isEmpty() ? action : pending + "\n" + action).commit();
    }
  }

//  @Override
//  public Map<String, Object> getConstants() {
//    return constants;
//  }

  @ReactMethod
  public void addListener(String eventName) {
    if (NOTIFICATION_ACTION_EVENT.equals(eventName)) notificationActionListenerReady = true;
    if (listenerCount == 0) {
      // Set up any upstream listeners or background tasks as necessary
    }

    listenerCount += 1;
  }

  @ReactMethod
  public void removeListeners(Integer count) {
    listenerCount -= count;
    if (listenerCount == 0) {
      // Remove upstream listeners, stop unnecessary background tasks
    }
  }

  @ReactMethod
  public void showDesktopLyric(ReadableMap data, Promise promise) {
    if (lyric == null) lyric = new Lyric(reactContext, isShowTranslation, isShowRoma, playbackRate);
    Lyric targetLyric = lyric;
    com.facebook.react.bridge.UiThreadUtil.runOnUiThread(() -> {
      targetLyric.showDesktopLyric(Arguments.toBundle(data), promise);
      if (hostResumed && targetLyric.hideDesktopLyricForApp()) desktopLyricHiddenForApp = true;
    });
  }

  @ReactMethod
  public void hideDesktopLyric(Promise promise) {
    desktopLyricHiddenForApp = false;
    if (lyric != null) lyric.hideDesktopLyric(promise);
    else promise.resolve(null);
  }

  @Override
  public void onHostPause() {
    hostResumed = false;
    if (!desktopLyricHiddenForApp || lyric == null) return;
    desktopLyricHiddenForApp = false;
    lyric.restoreDesktopLyricForApp();
  }

  @Override
  public void onHostResume() {
    hostResumed = true;
    if (lyric != null && lyric.hideDesktopLyricForApp()) desktopLyricHiddenForApp = true;
  }

  @Override
  public void onHostDestroy() { }

  @ReactMethod
  public void consumePendingNotificationAction(Promise promise) {
    com.facebook.react.bridge.UiThreadUtil.runOnUiThread(() -> {
      synchronized (PENDING_ACTION_LOCK) {
        android.content.SharedPreferences preferences = reactContext.getSharedPreferences("luoyin_notification_actions", 0);
        String action = preferences.getString("pending_action", "");
        preferences.edit().remove("pending_action").commit();
        promise.resolve(action);
      }
    });
  }

  @ReactMethod
  public void setMediaActionState(String action, boolean enabled, Promise promise) {
    if (!"favorite".equals(action) && !"lyrics".equals(action)) {
      promise.reject("invalid_media_action", "Unsupported media action state");
      return;
    }
    android.content.SharedPreferences preferences = reactContext.getSharedPreferences("luoyin_notification_actions", Context.MODE_PRIVATE);
    boolean favoriteEnabled;
    boolean lyricsEnabled;
    synchronized (PENDING_ACTION_LOCK) {
      String key = "favorite".equals(action) ? "favorite_enabled" : "lyrics_enabled";
      preferences.edit().putBoolean(key, enabled).commit();
      favoriteEnabled = preferences.getBoolean("favorite_enabled", false);
      lyricsEnabled = preferences.getBoolean("lyrics_enabled", false);
    }
    MusicService.updateNotificationActionStates(favoriteEnabled, lyricsEnabled);
    promise.resolve(null);
  }

  @ReactMethod
  public void setSendLyricTextEvent(boolean isSend, Promise promise) {
    if (lyric == null) lyric = new Lyric(reactContext, isShowTranslation, isShowRoma, playbackRate);
    lyric.setSendLyricTextEvent(isSend);
    promise.resolve(null);
  }


  @ReactMethod
  public void setLyric(String lyric, String translation, String romaLyric, Promise promise) {
    // Log.d("Lyric", "set lyric: " + lyric);
    // Log.d("Lyric", "set lyric translation: " + translation);
    if (this.lyric != null) this.lyric.setLyric(lyric, translation, romaLyric);
    promise.resolve(null);
  }

  @ReactMethod
  public void setPlaybackRate(float playbackRate, Promise promise) {
    this.playbackRate = playbackRate;
    if (lyric != null) lyric.setPlaybackRate(playbackRate);
    promise.resolve(null);
  }

  @ReactMethod
  public void toggleTranslation(boolean isShowTranslation, Promise promise) {
    this.isShowTranslation = isShowTranslation;
    if (lyric != null) lyric.toggleTranslation(isShowTranslation);
    promise.resolve(null);
  }

  @ReactMethod
  public void toggleRoma(boolean isShowRoma, Promise promise) {
    this.isShowRoma = isShowRoma;
    if (lyric != null) lyric.toggleRoma(isShowRoma);
    promise.resolve(null);
  }

  @ReactMethod
  public void play(int time, Promise promise) {
    Log.d("Lyric", "play lyric: " + time);
    if (lyric != null) lyric.play(time);
    promise.resolve(null);
  }

  @ReactMethod
  public void pause(Promise promise) {
    Log.d("Lyric", "play pause");
    if (lyric != null) lyric.pauseLyric();
    promise.resolve(null);
  }

  @ReactMethod
  public void toggleLock(boolean isLock, Promise promise) {
    if (lyric != null) {
      if (isLock) {
        lyric.lockLyric();
      } else {
        lyric.unlockLyric();
      }
    }
    promise.resolve(null);
  }

  @ReactMethod
  public void setColor(String unplayColor, String playedColor, String shadowColor, Promise promise) {
    if (lyric != null) lyric.setPlayedColor(unplayColor, playedColor, shadowColor);
    promise.resolve(null);
  }

  @ReactMethod
  public void setAlpha(float alpha, Promise promise) {
    if (lyric != null) lyric.setAlpha(alpha);
    promise.resolve(null);
  }

  @ReactMethod
  public void setTextSize(float size, Promise promise) {
    if (lyric != null) lyric.setTextSize(size);
    promise.resolve(null);
  }

  @ReactMethod
  public void setMaxLineNum(int maxLineNum, Promise promise) {
    if (lyric != null) lyric.setMaxLineNum(maxLineNum);
    promise.resolve(null);
  }

  @ReactMethod
  public void setSingleLine(boolean singleLine, Promise promise) {
    if (lyric != null) lyric.setSingleLine(singleLine);
    promise.resolve(null);
  }

  @ReactMethod
  public void setShowToggleAnima(boolean showToggleAnima, Promise promise) {
    if (lyric != null) lyric.setShowToggleAnima(showToggleAnima);
    promise.resolve(null);
  }

  @ReactMethod
  public void setWidth(int width, Promise promise) {
    if (lyric != null) lyric.setWidth(width);
    promise.resolve(null);
  }

  @ReactMethod
  public void setLyricTextPosition(String positionX, String positionY, Promise promise) {
    if (lyric != null) lyric.setLyricTextPosition(positionX, positionY);
    promise.resolve(null);
  }

  @ReactMethod
  public void checkOverlayPermission(Promise promise) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(reactContext)) {
      promise.reject(new Exception("Permission denied"));
    }
    promise.resolve(null);
  }

  @ReactMethod
  public void openOverlayPermissionActivity(Promise promise) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(reactContext)) {
      Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + reactContext.getApplicationContext().getPackageName()));
      reactContext.startActivityForResult(intent, 1, null);
    }
    promise.resolve(null);
  }

}
