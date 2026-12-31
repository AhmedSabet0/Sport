package expo.modules.workoutlive

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

class WorkoutLiveService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val expire = Runnable { stopSelf() }
  private var afterCountdown: Runnable? = null
  private var inForeground = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(CHANNEL, "Workout in progress", NotificationManager.IMPORTANCE_LOW)
      channel.description = "Shows the running workout and keeps the watch connected"
      channel.setShowBadge(false)
      getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }
    running = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent == null || intent.action == EXPIRE) stopSelf() else show(intent)
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    getSystemService(AlarmManager::class.java).cancel(expireIntent())
    if (running === this) running = null
    super.onDestroy()
  }

  override fun onTaskRemoved(rootIntent: Intent?) {
    // The app was swiped away: its JavaScript is gone, so nobody would update this any more.
    stopSelf()
  }

  private fun show(intent: Intent) {
    val expiresAt = intent.getLongExtra("expiresAt", 0L)
    handler.removeCallbacks(expire)
    if (expiresAt > 0) {
      val wait = expiresAt - System.currentTimeMillis()
      if (wait <= 0) {
        stopSelf()
        return
      }
      handler.postDelayed(expire, wait)
      // The handler stands still while the phone sleeps; the alarm does not.
      getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, expiresAt, expireIntent())
    }
    scheduleAfterCountdown(intent)
    val notification = build(intent)
    val type = serviceType(intent.getBooleanExtra("withDevice", false))
    if (!start(notification, type) && !start(notification, HEALTH) && !inForeground) stopSelf()
  }

  /** Replaces a finished countdown with the running workout clock, even if JavaScript is asleep. */
  private fun scheduleAfterCountdown(intent: Intent) {
    afterCountdown?.let { handler.removeCallbacks(it) }
    afterCountdown = null
    if (!intent.getBooleanExtra("countDown", false) || intent.getStringExtra("thenTitle").isNullOrEmpty()) return
    val next = Intent(intent).apply {
      putExtra("title", intent.getStringExtra("thenTitle"))
      putExtra("text", intent.getStringExtra("thenText"))
      putExtra("clockAt", intent.getLongExtra("thenClockAt", 0L))
      putExtra("countDown", false)
    }
    val task = Runnable { show(next) }
    afterCountdown = task
    handler.postDelayed(task, maxOf(0L, intent.getLongExtra("clockAt", 0L) - System.currentTimeMillis()))
  }

  private fun start(notification: Notification, type: Int): Boolean =
    try {
      ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type)
      inForeground = true
      true
    } catch (e: RuntimeException) {
      Log.w("WorkoutLive", "Could not enter the foreground with type $type", e)
      false
    }

  private fun serviceType(withDevice: Boolean): Int {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return 0
    val mayUseBluetooth = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
      ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED
    return if (withDevice && mayUseBluetooth) HEALTH or ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE else HEALTH
  }

  private fun build(intent: Intent): Notification {
    val clockAt = intent.getLongExtra("clockAt", 0L)
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
    val builder = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(icon)
      .setContentTitle(intent.getStringExtra("title"))
      .setContentText(intent.getStringExtra("text"))
      .setColor(0xFFDB3329.toInt())
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setContentIntent(openIntent(intent.getStringExtra("url")))
    if (clockAt > 0) {
      builder.setWhen(clockAt)
        .setShowWhen(true)
        .setUsesChronometer(true)
        .setChronometerCountDown(intent.getBooleanExtra("countDown", false))
    } else {
      builder.setShowWhen(false)
    }
    return builder.build()
  }

  private fun expireIntent(): PendingIntent =
    PendingIntent.getService(this, 1, Intent(this, WorkoutLiveService::class.java).setAction(EXPIRE), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

  private fun openIntent(url: String?): PendingIntent? {
    val open = if (url.isNullOrEmpty()) {
      packageManager.getLaunchIntentForPackage(packageName)
    } else {
      Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(packageName)
    } ?: return null
    open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  companion object {
    private const val CHANNEL = "workout-live"
    private const val NOTIFICATION_ID = 4201
    private const val EXPIRE = "expo.modules.workoutlive.EXPIRE"
    private val HEALTH = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH else 0
    private var running: WorkoutLiveService? = null

    /** Updates a service that is already running. Also works from the background, where starting one is not allowed. */
    fun update(intent: Intent): Boolean {
      val service = running ?: return false
      if (!service.inForeground) return false
      service.handler.post { service.show(intent) }
      return true
    }
  }
}
