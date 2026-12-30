package com.empireos.arrowkeyboard;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.UserManager;

/** His choices. Kept where they can be read at the first unlock after a restart; the AI key only once the phone is unlocked. */
final class Prefs {
    static final int STANDARD = 0, FLOATING = 1, SPLIT = 2;
    static final String STYLE = "style", FLOAT_X = "float_x", FLOAT_Y = "float_y", SIZE = "size",
            VIBRATE = "vibrate", SOUND = "sound", BUBBLE = "bubble", CAPS = "caps", CLIPS = "clips",
            FROM = "from", TO = "to", WRITE = "write", RECENT_EMOJI = "recent_emoji", PEN = "pen", SERVER = "server", KEY = "key";
    static final String DEFAULT_SERVER = "https://lulrell-37-empire-os-v-2--lulrell37.replit.app";

    private final Context context;
    private final SharedPreferences open;

    Prefs(Context c) {
        context = c.getApplicationContext() == null ? c : c.getApplicationContext();
        open = context.createDeviceProtectedStorageContext().getSharedPreferences("settings", Context.MODE_PRIVATE);
    }

    int get(String k, int or) { return open.getInt(k, or); }
    float get(String k, float or) { return open.getFloat(k, or); }
    boolean on(String k, boolean or) { return open.getBoolean(k, or); }
    String get(String k, String or) { return open.getString(k, or); }
    void set(String k, int v) { open.edit().putInt(k, v).apply(); }
    void set(String k, float v) { open.edit().putFloat(k, v).apply(); }
    void set(String k, boolean v) { open.edit().putBoolean(k, v).apply(); }
    void set(String k, String v) { open.edit().putString(k, v).apply(); }

    // ---- private things: only with the phone unlocked ----

    /** False from a restart until the first unlock: private storage can't be read yet. */
    static boolean unlockedOnce(Context c) {
        UserManager u = c.getSystemService(UserManager.class);
        return u != null && u.isUserUnlocked();
    }

    /** Is the phone sitting at its lock screen (someone else may be holding it, answering a message)? */
    static boolean locked(Context c) {
        KeyguardManager k = c.getSystemService(KeyguardManager.class);
        return !unlockedOnce(c) || k != null && k.isKeyguardLocked();
    }

    private SharedPreferences secret() {
        return unlockedOnce(context) ? context.getSharedPreferences("private", Context.MODE_PRIVATE) : null;
    }

    String server() {
        SharedPreferences s = secret();
        return s == null ? "" : s.getString(SERVER, DEFAULT_SERVER);
    }

    String key() {
        SharedPreferences s = secret();
        return s == null ? "" : s.getString(KEY, "");
    }

    void connect(String server, String key) {
        SharedPreferences s = secret();
        if (s != null) s.edit().putString(SERVER, server).putString(KEY, key).apply();
    }
}
