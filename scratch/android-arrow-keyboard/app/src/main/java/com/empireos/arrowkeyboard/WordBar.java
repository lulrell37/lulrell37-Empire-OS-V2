package com.empireos.arrowkeyboard;

import android.content.Context;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

/**
 * Three words on top of the keyboard for the word he is typing, new at every letter; a tap puts one in. A plain slip is put right when
 * he taps Space (the gold one goes in), and one Backspace brings his own word back. All of it on the phone.
 */
final class WordBar {
    /** The text he is typing in: his app's text box, or one of the keyboard's own. */
    interface Spot {
        /** Null when the app doesn't answer. */
        String before(int length);
        String after(int length);
        /** Puts `next` in the place of `old`, which stands right before the cursor, and of `on` letters after it. False: it doesn't stand there. */
        boolean swap(String old, String next, int on);
    }

    private static final Executor AWAY = Executors.newSingleThreadExecutor();
    private static volatile Words words;

    /** Reads the list once, off to the side, when the keyboard starts. */
    static void load(Context c) {
        AWAY.execute(() -> {
            if (words != null) return;
            try (BufferedReader in = new BufferedReader(new InputStreamReader(c.getAssets().open("words.txt"), StandardCharsets.UTF_8), 1 << 16)) {
                words = Words.read(in);
            } catch (IOException e) { /* no words: the row stays empty, the keys work */ }
        });
    }

    private final ArrowKeyboardService k;
    private final Prefs prefs;
    private final Handler later = new Handler(Looper.getMainLooper());
    private final Runnable look = this::look;
    final LinearLayout row;
    private final TextView[] slot = new TextView[3];

    /** What the row shows now, and for which word. */
    private Word at = Word.NONE;
    private Words.Found found = Words.NOTHING;
    private String[] shown = new String[3];
    private volatile int turn;
    private boolean slow, waiting;
    /** The word under his finger, from the moment it touches the row: a newer row must not slip another one in under it. */
    private Word heldAt;
    private String held;
    /** Words he kept though they are not on the list; null while the phone is locked. */
    private Map<String, String> mine = Collections.emptyMap();

    /** What Space put right last and how it stood: only as long as the next key is Backspace. */
    private String fixed, was;
    /** The word he took back: typed again as it is, it is one of his own. */
    private String kept;
    /** The space behind a word he picked was not typed by him. */
    private boolean ownSpace;
    /** Where and when that was: with the cursor somewhere else, or in another box, it no longer counts. */
    private Place.Mark actedIn;
    private long acted;
    private int rests;
    /** The word before the cursor was typed by him, just now: only that one Space may put right, never a translation, a paste or an old word. */
    private boolean typing;
    private int cursor = -1;
    private long key;

    WordBar(ArrowKeyboardService k, Context c, Prefs prefs) {
        this.k = k;
        this.prefs = prefs;
        row = Ui.row(c);
        for (int i = 0; i < 3; i++) {
            int n = i;
            TextView t = slot[i] = Ui.text(c, "", 16, Ui.TEXT);
            t.setGravity(Gravity.CENTER);
            t.setSingleLine();
            t.setEllipsize(TextUtils.TruncateAt.END);
            t.setPadding(Ui.px(c, 6), 0, Ui.px(c, 6), 0);
            t.setBackground(Ui.round(c, 0, 8));
            t.setAutoSizeTextTypeUniformWithConfiguration(11, 17, 1, TypedValue.COMPLEX_UNIT_SP);
            t.setOnTouchListener((v, e) -> {
                if (e.getActionMasked() == android.view.MotionEvent.ACTION_DOWN) { held = shown[n]; heldAt = at; }
                return false;
            });
            t.setOnClickListener(v -> {
                if (held == null) { held = shown[n]; heldAt = at; }          // a screen reader taps without touching
                k.pick(held, heldAt);
                held = null;
            });
            if (i > 0) {
                View line = new View(c);
                line.setBackgroundColor(Ui.PRESSED);
                row.addView(Ui.size(line, 1, 18));
            }
            row.addView(Ui.grow(t, false));
        }
        mine = prefs.words();
        show(Word.NONE, Words.NOTHING);
    }

    /** Another text box. */
    void fresh() {
        mine = prefs.words();
        away();
        clear();
    }

    void clear() {
        turn++;
        later.removeCallbacks(look);
        waiting = false;
        show(Word.NONE, Words.NOTHING);
    }

    /** Something was typed or the cursor moved. A slow app is asked once he pauses, not at every letter. */
    void soon() {
        if (waiting && !slow) return;
        later.removeCallbacks(look);
        later.postDelayed(look, slow ? 350 : 0);
        waiting = true;
    }

    private void look() {
        waiting = false;
        WordBar.Spot spot = k.spot();
        int now = ++turn;
        if (spot == null || words == null) {
            show(Word.NONE, Words.NOTHING);
            if (spot != null) { later.postDelayed(look, 400); waiting = slow = true; }     // the list is still being read
            return;
        }
        long asked = SystemClock.uptimeMillis();
        String before = spot.before(Word.LOOK), after = before == null ? null : spot.after(Word.LOOK);
        slow = SystemClock.uptimeMillis() - asked > 120;
        if (after == null) { show(Word.NONE, Words.NOTHING); return; }
        Word w = Word.at(before, after);
        if (w.none()) { show(w, Words.NOTHING); return; }
        Map<String, String> own = mine;
        AWAY.execute(() -> {
            if (now != turn) return;                            // he typed on
            Words.Found f = words.find(w.all(), own);
            later.post(() -> { if (now == turn) show(w, f); });
        });
    }

    /** Will Space put the first one in? */
    private boolean goes(Word w, Words.Found f) { return f.sure && typing && w.alone && !w.name && w.on.isEmpty() && k.corrects() && !w.all().equals(kept); }

    private void show(Word w, Words.Found f) {
        at = w;
        found = f;
        List<String> b = f.best;
        String one = b.size() > 0 ? b.get(0) : null, two = b.size() > 1 ? b.get(1) : null, three = b.size() > 2 ? b.get(2) : null;
        boolean goes = one != null && goes(w, f);
        // The best one in the middle. When Space is going to change his word, his own stands beside it to keep it.
        shown = goes ? new String[]{w.all(), one, two} : new String[]{two, one, three};
        for (int i = 0; i < 3; i++) {
            TextView t = slot[i];
            String s = shown[i];
            t.setText(s == null ? "" : goes && i == 0 ? "“" + s + "”" : s);
            t.setTextColor(goes && i == 1 ? Ui.GOLD : Ui.TEXT);
            t.setTypeface(i == 1 ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
            t.setClickable(s != null);
            t.setTag(s == null ? null : goes && i == 0 ? "His word" : "Suggestion " + (i + 1));       // what the test script sees: never the word
            t.setContentDescription(s == null ? null : goes && i == 0 ? "Keep " + s : s);
        }
    }

    /** For the test script: how many words are up and whether Space will change his. Never the words. */
    String state() {
        int n = 0;
        for (String s : shown) if (s != null) n++;
        return n + (goes(at, found) && !found.best.isEmpty() ? " SURE" : "");
    }

    View[] slots() { return Arrays.copyOf(slot, 3); }

    /** A tap on one of the three. */
    void pick(String s, Word w) {
        WordBar.Spot spot = k.spot();
        if (s == null || spot == null) return;
        String before = spot.before(Word.LOOK), after = before == null ? null : spot.after(Word.LOOK);
        Word now = after == null ? Word.NONE : Word.at(before, after);
        if (now.none() || !now.all().equals(w.all()) || !now.trail.equals(w.trail) || !now.back.equals(w.back)) {
            // The row was behind him, in a slow app: it still goes in when it fits what stands there now.
            if (now.none() || words == null || !words.find(now.all(), mine).best.contains(s)) { soon(); return; }
            w = now;
        }
        if (s.equals(w.all())) learn(s);
        // Picked at the end of his text: the next word can follow at once.
        boolean space = w.trail.isEmpty() && after.length() == w.on.length();
        if (spot.swap(w.back + w.trail, s + w.trail + (space ? " " : ""), w.on.length())) {
            acted();
            ownSpace = space;
            kept = null;
        }
        clear();
        soon();
    }

    /** Space, or a sign, is about to go in. True: it is done, nothing left to type. */
    boolean type(String s, boolean correct) {
        WordBar.Spot spot = k.spot();
        boolean own = ownSpace && k.still(actedIn), space = s.equals(" ");
        ownSpace = false;
        fixed = null;
        if (spot == null) return false;
        if (own && (space || s.length() == 1 && ".,!?;:)".indexOf(s.charAt(0)) >= 0)) {
            String there = spot.before(1);
            if (there == null || there.isEmpty() || !Word.gap(there.charAt(0)) || there.equals("\n")) return false;
            return space || spot.swap(there, s, 0);                                          // his own Space is already there
        }
        if (!space || !correct || words == null) return false;
        String before = spot.before(Word.LOOK);
        if (before == null) return false;
        Word w = Word.at(before, "");
        if (w.none() || !w.alone) return false;
        if (w.all().equals(kept)) {                             // he took it back and goes on with it
            if (w.trail.isEmpty()) learn(kept);                 // with a comma behind it he may only have wanted the Space gone: left as it is, but not learned
            kept = null;
            return false;
        }
        kept = null;
        Words.Found f = w.all().equals(at.all()) ? found : words.find(w.all(), mine);
        if (f.best.isEmpty() || !goes(w, f)) return false;
        String after = spot.after(1);
        if (after == null || !Word.at(before, after).alone || !after.isEmpty() && Character.isLetterOrDigit(after.charAt(0))) return false;
        String old = w.back + w.trail, next = f.best.get(0) + w.trail + " ";
        if (!spot.swap(old, next, 0)) return false;
        acted();
        fixed = next;
        was = old;
        return true;
    }

    /** He typed this himself, with the keys. */
    void typed(String s) {
        key = SystemClock.uptimeMillis();
        char c = s.charAt(0);
        if (Character.isLetter(c)) typing = true;
        else if (Word.gap(c) || Character.isDigit(c)) typing = false;
    }

    /** Backspace went on past the word he was typing (or is held): what stands there now is an older one. */
    void rubbed(boolean held) {
        if (!typing) return;
        String c = held ? " " : k.spot() == null ? null : k.spot().before(1);
        if (c == null || c.isEmpty() || Word.gap(c.charAt(0))) typing = false;
    }

    /** Other words went in, or he went somewhere else: what stands before the cursor now is not what he is typing. */
    void away() {
        typing = false;
        kept = null;
        touched();
    }

    /** Backspace. True: it brought back the word Space had just changed. */
    boolean back() {
        String now = fixed, old = was;
        boolean here = now != null && k.still(actedIn);
        touched();
        WordBar.Spot spot = k.spot();
        if (!here || spot == null) return false;
        String there = spot.before(1);
        if (there == null || there.isEmpty() || !Word.gap(there.charAt(0))) return false;
        if (!spot.swap(now.substring(0, now.length() - 1) + there, old, 0)) return false;
        kept = Word.at(old, "").all();
        typing = true;
        return true;
    }

    private void acted() {
        touched();
        actedIn = k.mark();
        acted = SystemClock.uptimeMillis();
        rests = k.boxCursor();                              // the keyboard's own box says so at once, his app a moment later
        key = acted;
        typing = false;
    }

    /** The app says where the cursor is: right after a word went in that is where it belongs, any other place later on is his doing. */
    void moved(int cursor) {
        long now = SystemClock.uptimeMillis();
        if (Math.abs(cursor - this.cursor) > 1 && now - key > (slow ? 2000 : 400)) typing = false;           // a tap; typing goes one by one
        this.cursor = cursor;
        if (fixed == null && !ownSpace) return;
        if (rests < 0 || k.boxCursor() < 0 && now - acted < (slow ? 2000 : 400)) rests = cursor;
        else if (cursor != rests) touched();
    }

    /** Anything else went in or the cursor was moved. */
    void touched() {
        fixed = was = null;
        ownSpace = false;
    }

    private void learn(String s) {
        if (words == null || words.known(s) && !words.fixes(s) || k.forgets()) return;
        prefs.learn(s);
        mine = prefs.words();
    }
}
