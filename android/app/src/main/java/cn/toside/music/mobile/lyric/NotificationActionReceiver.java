package cn.toside.music.mobile.lyric;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class NotificationActionReceiver extends BroadcastReceiver {
  private static final String ACTION_KEY = "cn.toside.music.mobile.notification_action";

  @Override
  public void onReceive(Context context, Intent intent) {
    if (intent == null) return;
    LyricModule.dispatchNotificationAction(context, intent.getStringExtra(ACTION_KEY));
  }
}
