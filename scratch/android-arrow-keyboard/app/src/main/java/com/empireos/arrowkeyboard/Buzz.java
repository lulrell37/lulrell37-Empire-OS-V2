package com.empireos.arrowkeyboard;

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

    private Buzz() {}

    static void tap(Context c) { go(c, false); }

    /** Something opened under the finger that is still down. */
    static void hold(Context c) { go(c, true); }

    private static void go(Context c, boolean heavy) {
        if (!on) return;
        Context app = c.getApplicationContext();
        AWAY.execute(() -> {
            try {
                Vibrator v = Build.VERSION.SDK_INT >= 31 ? app.getSystemService(VibratorManager.class).getDefaultVibrator() : app.getSystemService(Vibrator.class);
                if (v == null || !v.hasVibrator()) return;
                VibrationEffect e = Build.VERSION.SDK_INT >= 29 ? VibrationEffect.createPredefined(heavy ? VibrationEffect.EFFECT_HEAVY_CLICK : VibrationEffect.EFFECT_CLICK)
                        : VibrationEffect.createOneShot(heavy ? 30 : 18, VibrationEffect.DEFAULT_AMPLITUDE);
                if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_PHYSICAL_EMULATION));
                // Before Android 13 every short knock counts as "touch vibration", and stays still with that setting off, unless it is called an alarm.
                else v.vibrate(e, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
            } catch (RuntimeException e) { /* a phone without a motor, or one that says no: typing goes on */ }
        });
    }
}
