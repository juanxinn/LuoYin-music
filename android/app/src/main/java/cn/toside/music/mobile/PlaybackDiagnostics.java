package cn.toside.music.mobile;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.Application;
import android.app.ApplicationExitInfo;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.Process;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import com.guichaguri.trackplayer.service.MusicService;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** 测试包专用。不要依赖 onTaskRemoved 或 RN 存活，也不要为了诊断唤醒设备或拉起播放器。 */
final class PlaybackDiagnostics implements MusicService.Observer {
  private static PlaybackDiagnostics instance;
  private final Application app;
  private final Handler main = new Handler(Looper.getMainLooper());
  private final ExecutorService writer = Executors.newSingleThreadExecutor();
  private MusicService service;
  private boolean resumed;
  private int taskId = -1;
  private int samples;
  private final Runnable sample = this::sample;

  private PlaybackDiagnostics(Application app) {
    this.app = app;
  }

  static void install(Application app) {
    if (!BuildConfig.DEBUG && !"standalone".equals(BuildConfig.BUILD_TYPE)) return;
    instance = new PlaybackDiagnostics(app);
    MusicService.observer = instance;
    instance.record("processStart version=" + BuildConfig.VERSION_NAME + " api=" + Build.VERSION.SDK_INT
        + " manufacturer=" + Build.MANUFACTURER);
    if (Build.VERSION.SDK_INT >= 30) instance.writer.execute(instance::recordPreviousExit);
  }

  @androidx.annotation.RequiresApi(30)
  private void recordPreviousExit() {
    try {
      // 只查询本应用上一次退出的时间和原因码，不导出系统描述、堆栈或其他进程信息。
      List<ApplicationExitInfo> exits = app.getSystemService(ActivityManager.class)
          .getHistoricalProcessExitReasons(app.getPackageName(), 0, 1);
      if (exits.isEmpty()) return;
      ApplicationExitInfo exit = exits.get(0);
      append(System.currentTimeMillis() + " PLAYBACK_DIAG previousExit pid=" + exit.getPid()
          + " timestamp=" + exit.getTimestamp() + " reason=" + exit.getReason());
    } catch (RuntimeException unavailable) {
      append(System.currentTimeMillis() + " PLAYBACK_DIAG previousExit unavailable");
    }
  }

  static void activity(Activity activity, String event) {
    if (instance == null) return;
    if ("resume".equals(event)) {
      instance.taskId = activity.getTaskId();
      instance.resumed = true;
      instance.main.removeCallbacks(instance.sample);
    } else if ("pause".equals(event)) {
      instance.resumed = false;
    }
    instance.record(event + " finishing=" + activity.isFinishing() + " config=" + activity.isChangingConfigurations());
    if (!instance.resumed && instance.service != null) instance.scheduleSamples();
  }

  @Override
  public void onEvent(MusicService source, String event) {
    service = source;
    record(event);
    if ("serviceDestroyed".equals(event)) service = null;
    if (!resumed && !"stateChanged".equals(event)) scheduleSamples();
  }

  private void scheduleSamples() {
    main.removeCallbacks(sample);
    samples = 0;
    main.postDelayed(sample, 1000);
  }

  private void sample() {
    if (resumed) return;
    record("background");
    // 前 15 秒跟进移除和服务重启。若用户先回桌面、稍后才划掉，保留低频观测。
    samples++;
    if (samples < 6) main.postDelayed(sample, samples < 3 ? 2000 : 3000);
    else if (service != null) main.postDelayed(sample, 15000);
  }

  private void record(String event) {
    // ExoPlayer 只能在主线程读取；文件操作和系统服务查询交给串行工作线程。
    String state;
    try {
      state = service == null ? "noService" : service.playbackSnapshot();
    } catch (RuntimeException error) {
      state = "snapshotError=" + error.getClass().getSimpleName();
    }
    int id = taskId;
    String line = System.currentTimeMillis() + " PLAYBACK_DIAG pid=" + Process.myPid()
        + " elapsed=" + SystemClock.elapsedRealtime() + " " + event + " resumed=" + resumed
        + " task=" + id + " removed=" + MusicService.taskRemoved + " " + state;
    // 退出阶段系统可能很快终止进程，关键步骤先落盘，不等待任务和通知的跨进程查询。
    boolean stopping = "lastTaskDismissed".equals(event) || "systemServiceStop".equals(event)
        || event.startsWith("outputStop") || "onTaskRemoved".equals(event);
    writer.execute(() -> append(stopping ? line : line + systemState(id)));
  }

  private String systemState(int id) {
    StringBuilder result = new StringBuilder();
    try {
      List<ActivityManager.AppTask> tasks = app.getSystemService(ActivityManager.class).getAppTasks();
      boolean found = false;
      for (ActivityManager.AppTask task : tasks) {
        ActivityManager.RecentTaskInfo info = task.getTaskInfo();
        if ((Build.VERSION.SDK_INT >= 29 ? info.taskId : info.id) == id) {
          result.append(" activities=").append(info.numActivities);
          found = true;
        }
      }
      result.append(" tasks=").append(tasks.size()).append(" present=").append(found);
    } catch (RuntimeException ignored) { result.append(" tasks=unknown"); }
    try {
      result.append(" screenOn=").append(app.getSystemService(PowerManager.class).isInteractive());
      result.append(" locked=").append(app.getSystemService(KeyguardManager.class).isKeyguardLocked());
      boolean visible = false;
      for (StatusBarNotification item : app.getSystemService(NotificationManager.class).getActiveNotifications()) {
        if (item.getId() == 1) visible = true;
      }
      result.append(" notification=").append(visible);
    } catch (RuntimeException ignored) { result.append(" systemState=unknown"); }
    return result.toString();
  }

  private void append(String line) {
    try {
      File file = new File(app.getCacheDir(), "playback-task.log");
      if (file.length() >= 64 * 1024) {
        if (!file.renameTo(new File(app.getCacheDir(), "playback-task.previous.log"))) {
          throw new IOException("rotate");
        }
      }
      try (FileOutputStream output = new FileOutputStream(file, true)) {
        output.write((line + "\n").getBytes(StandardCharsets.UTF_8));
      }
      Log.d("PlaybackDiag", line);
    } catch (IOException | RuntimeException error) {
      Log.w("PlaybackDiag", "write failure: " + error.getClass().getSimpleName());
    }
  }
}
