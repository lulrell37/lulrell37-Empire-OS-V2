package com.empireos.arrowkeyboard;

import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;
import android.webkit.MimeTypeMap;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;

/**
 * What he copied, newest first: words and pictures, up to 40 like Samsung's, pinned ones kept. Android lets the keyboard in use
 * see the clipboard; anything an app marks as secret (a password manager does) is never kept. Stays in this app's private storage.
 */
final class Clips implements ClipboardManager.OnPrimaryClipChangedListener {
    static final int MOST = 40;
    private static final int LONGEST = 100_000, BIGGEST_PICTURE = 12 << 20;

    static final class Clip {
        final String text, file, mime;
        boolean pinned;

        Clip(String text, String file, String mime, boolean pinned) {
            this.text = text; this.file = file; this.mime = mime; this.pinned = pinned;
        }

        boolean picture() { return file != null; }
    }

    private final Context context;
    private final Prefs prefs;
    private final Handler main = new Handler(Looper.getMainLooper());
    private List<Clip> clips;
    Runnable changed;

    private static Clips one;

    /** One for the whole app: the keyboard and the setup screen must not each write their own list. */
    static Clips get(Context c) {
        if (one == null) one = new Clips(c.getApplicationContext());
        return one;
    }

    private Clips(Context c) {
        context = c;
        prefs = new Prefs(c);
        ClipboardManager m = c.getSystemService(ClipboardManager.class);
        if (m != null) m.addPrimaryClipChangedListener(this);
    }

    static File folder(Context c) { return new File(c.getFilesDir(), "clips"); }

    private File list() { return new File(context.getFilesDir(), "clips.json"); }

    /** Empty and unsaved while the phone hasn't been unlocked since its restart. */
    List<Clip> all() {
        if (clips != null) return clips;
        if (!Prefs.unlockedOnce(context)) return new ArrayList<>();
        clips = new ArrayList<>();
        if (list().exists()) try {
            clips = parse(new String(Files.readAllBytes(list().toPath()), StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) { /* half-written by a phone that died: start again */ }
        clips.removeIf(x -> x.picture() && !new File(folder(context), x.file).exists());
        return clips;
    }

    static List<Clip> parse(String s) throws JSONException {
        List<Clip> l = new ArrayList<>();
        JSONArray a = new JSONArray(s);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            l.add(new Clip(o.has("t") ? o.getString("t") : null, o.has("f") ? o.getString("f") : null, o.optString("m", null), o.optBoolean("p")));
        }
        return l;
    }

    static String write(List<Clip> l) throws JSONException {
        JSONArray a = new JSONArray();
        for (Clip c : l) a.put(new JSONObject().put("t", c.text).put("f", c.file).put("m", c.mime).put("p", c.pinned));
        return a.toString();
    }

    private void save() {
        if (clips == null) return;
        try {
            File half = new File(context.getFilesDir(), "clips.new");
            Files.write(half.toPath(), write(clips).getBytes(StandardCharsets.UTF_8));
            if (!half.renameTo(list())) throw new IOException("rename");
        } catch (IOException | JSONException e) { /* full phone: kept until the keyboard stops */ }
        if (changed != null) changed.run();
    }

    /** Newest first, the same thing copied again moves up, and past 40 the oldest that isn't pinned goes. Returns what fell out. */
    static List<Clip> add(List<Clip> l, Clip c) {
        for (int i = 0; i < l.size(); i++) if (c.text != null && c.text.equals(l.get(i).text)) c.pinned |= l.remove(i--).pinned;
        l.add(0, c);
        List<Clip> out = new ArrayList<>();
        for (int i = l.size() - 1; i > 0 && l.size() > MOST; i--) if (!l.get(i).pinned) out.add(l.remove(i));
        return out;
    }

    private void keep(Clip c) {
        for (Clip gone : add(all(), c)) erase(gone);
        save();
    }

    private void erase(Clip c) { if (c.picture()) new File(folder(context), c.file).delete(); }

    void remove(Clip c) { if (all().remove(c)) { erase(c); save(); } }

    void pin(Clip c) { c.pinned = !c.pinned; save(); }

    /** All but the pinned ones. */
    void clear() {
        for (Clip c : new ArrayList<>(all())) if (!c.pinned) { clips.remove(c); erase(c); }
        save();
    }

    /** The key he just pasted: out of the panel, and off the phone's own clipboard. */
    void forget(String text) {
        ClipboardManager m = context.getSystemService(ClipboardManager.class);
        try {
            ClipData d = m.getPrimaryClip();
            if (d != null && d.getItemCount() > 0 && text.contentEquals(String.valueOf(d.getItemAt(0).getText()).trim())) {
                if (Build.VERSION.SDK_INT >= 28) m.clearPrimaryClip(); else m.setPrimaryClip(ClipData.newPlainText("", ""));
            }
        } catch (RuntimeException e) { /* the phone won't say what is on it */ }
        for (Clip c : new ArrayList<>(all())) if (c.text != null && text.equals(c.text.trim())) remove(c);
    }

    static boolean secret(ClipDescription d) {
        PersistableBundle b = d == null ? null : d.getExtras();
        return b != null && b.getBoolean("android.content.extra.IS_SENSITIVE");
    }

    /** Also run when the keyboard opens: he may have copied something while it wasn't running. */
    @Override public void onPrimaryClipChanged() {
        if (!prefs.on(Prefs.CLIPS, true) || !Prefs.unlockedOnce(context)) return;
        ClipData d;
        try {
            d = context.getSystemService(ClipboardManager.class).getPrimaryClip();
        } catch (RuntimeException e) { return; }        // some phones refuse instead of answering "nothing"
        if (d == null || d.getItemCount() == 0) return;
        CharSequence t = d.getItemAt(0).getText();
        Uri u = d.getItemAt(0).getUri();
        // Every copy once: what he deleted from the panel is still on the phone's clipboard, and must not come back from there.
        String copy = d.getDescription().getTimestamp() + "/" + String.valueOf(t == null ? u : t).hashCode();
        if (copy.equals(prefs.get("last_copy", ""))) return;
        boolean secret = secret(d.getDescription());
        prefs.set("last_copy", secret ? "" : copy);             // not even a trace of a secret one
        if (secret) return;
        if (t != null) {
            String s = t.toString();
            if (!s.trim().isEmpty() && s.length() <= LONGEST) keep(new Clip(s, null, null, false));
        } else if (u != null) new Thread(() -> picture(u), "clip").start();
    }

    private void picture(Uri u) {
        String mime;
        try { mime = context.getContentResolver().getType(u); } catch (RuntimeException e) { return; }
        if (mime == null || !mime.startsWith("image/")) return;
        String end = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
        File dir = folder(context), f = new File(dir, System.currentTimeMillis() + "." + (end == null ? "img" : end));
        dir.mkdirs();
        boolean good = false;
        try (InputStream in = context.getContentResolver().openInputStream(u); FileOutputStream out = new FileOutputStream(f)) {
            byte[] b = new byte[65536];
            int n, all = 0;
            while (in != null && (n = in.read(b)) > 0 && (all += n) <= BIGGEST_PICTURE) out.write(b, 0, n);
            good = all > 0 && all <= BIGGEST_PICTURE;
        } catch (IOException | RuntimeException e) { /* the app that owns it took it back */ }
        if (!good) { f.delete(); return; }
        main.post(() -> keep(new Clip(null, f.getName(), mime, false)));
    }
}
