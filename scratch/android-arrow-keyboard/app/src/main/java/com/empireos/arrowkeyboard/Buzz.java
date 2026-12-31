package com.empireos.arrowkeyboard;

import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

/**
 * The little knock under his finger, the same for every key and button. Straight to the phone's motor: the usual way
 * (performHapticFeedback) stays still whenever the phone's own "touch vibration" is off, and here his switch in the keyboard decides.
 */
final class Buzz {
    private static final Executor AWAY = Executors.newSingleThreadExecutor();       // asking the phone never holds up a key
    static volatile boolean on = true;

    /** How many were asked for (TouchTest counts them). */
    static volatile int asked;

    private Buzz() {}

    static void tap(Context c) { go(c, false); }

    /** Something opened under the finger that is still down. */
    static void hold(Context c) { go(c, true); }

    private static void go(Context c, boolean heavy) {
        if (!on) return;
        asked++;
        Context app = c.getApplicationContext();
        AWAY.execute(() -> {
            try {
                Vibrator v = Build.VERSION.SDK_INT >= 31 ? app.getSystemService(VibratorManager.class).getDefaultVibrator() : app.getSystemService(Vibrator.class);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= 33) {
                    v.vibrate(VibrationEffect.createPredefined(heavy ? VibrationEffect.EFFECT_HEAVY_CLICK : VibrationEffect.EFFECT_CLICK), VibrationAttributes.createForUsage(
                            strict(app) ? VibrationAttributes.USAGE_COMMUNICATION_REQUEST : VibrationAttributes.USAGE_PHYSICAL_EMULATION));
                    return;
                }
                // Before Android 13 anything shorter than 5 seconds counts as "touch vibration", and stays still with that setting off.
                // So the knock has a silent tail. Not called an alarm: Android 12 lets nothing in while an alarm plays, the next key's knock included.
                // Called accessibility, which battery saver and Do Not Disturb let through; a game's or a plain one they don't.
                v.vibrate(VibrationEffect.createWaveform(new long[]{heavy ? 30 : 18, 5000}, new int[]{VibrationEffect.DEFAULT_AMPLITUDE, 0}, -1),
                        new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY).build());
            } catch (RuntimeException e) { /* a phone without a motor, or one that says no: typing goes on */ }
        });
    }

    /** Do Not Disturb without media, or total silence, keeps a plain knock still; that kind of vibration it always lets through. */
    private static boolean strict(Context c) {
        NotificationManager n = c.getSystemService(NotificationManager.class);
        return n != null && n.getCurrentInterruptionFilter() > NotificationManager.INTERRUPTION_FILTER_ALL;
    }
}
