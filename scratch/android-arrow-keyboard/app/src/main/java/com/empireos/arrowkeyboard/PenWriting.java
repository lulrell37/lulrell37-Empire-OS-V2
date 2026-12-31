package com.empireos.arrowkeyboard;

import android.annotation.TargetApi;
import android.view.MotionEvent;
import android.view.Window;
import android.widget.FrameLayout;

import java.util.function.Supplier;

/** Writing with the pen right on a text box, no panel needed: Android hands the strokes over, this types what they say. */
@TargetApi(33)
final class PenWriting {
    private final ArrowKeyboardService k;
    private final Prefs prefs;
    private final Supplier<Handwriting> ink;
    private Handwriting.Sheet sheet;
    private boolean ready, told;
    /** From the first stroke of a word: strokes can reach the keyboard later than a key tapped after them, so the keys wait from here on. */
    private After.Item word;
    /** Where his cursor was when he began this word. */
    private Place.Mark at;
    private String readyFor = "";

    PenWriting(ArrowKeyboardService k, Prefs prefs, Supplier<Handwriting> ink) { this.k = k; this.prefs = prefs; this.ink = ink; }

    private String language() { return prefs.get(Prefs.WRITE, "en-US"); }

    /** Android wants the answer at once; the check for the download runs beside it, so a yes can come one stroke late. */
    boolean start() {
        prefs.set(Prefs.PEN, true);
        if (!ready || !readyFor.equals(language())) {
            ink.get().ready(language(), yes -> {
                if (yes || told) return;
                k.say("To write with the pen, tap the handwriting button once.");
                told = true;                    // once in each text box, not at every stroke
            });
            check();
            return false;
        }
        Window w = k.getStylusHandwritingWindow();
        if (w == null) return false;
        written(false);
        sheet = new Handwriting.Sheet(k, false, this::begun, this::read);
        w.setContentView(sheet, new FrameLayout.LayoutParams(-1, -1));
        return true;
    }

    /** He writes with the pen: the reader is ready before the first word, not one word late. Off to the side, after the keys are up. */
    void soon() {
        told = false;
        if (!ready && prefs.on(Prefs.PEN, false)) k.board().postDelayed(this::check, 300);
    }

    void check() {
        String l = language();
        if (!ready || !readyFor.equals(l)) ink.get().ready(l, yes -> { ready = yes; readyFor = l; });
    }

    void motion(MotionEvent e) {
        if (sheet == null) return;
        // A comma tapped, then the next word begun at once: the one before the comma is a word of its own.
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN && word != null && k.words.keyBetween(word, e.getEventTime())) {
            if (sheet.empty()) written(true); else type();          // empty: that stroke was only a palm
        }
        sheet.onTouchEvent(e);
    }

    private void begun() {
        at = k.mark();
        if (word == null) word = k.words.begin();
    }

    private void written(boolean good) {
        After.Item was = word;
        word = null;
        if (was != null) k.words.end(was, good);
    }

    private void read() {
        if (sheet == null) return;
        if (sheet.empty()) { written(true); return; }           // only a palm: no word, nothing to wait for
        type();
        k.finishStylusHandwriting();            // the pen is free for the keys again; the next stroke on the box starts anew
    }

    private void type() {
        float line = Ui.px(k, 60);
        Place.Mark at = this.at;
        After.Item now = word;                  // the next stroke is the next word; this one ends when it is read
        word = null;
        ink.get().read(language(), sheet.take(), Math.max(1, sheet.getWidth()), line, k.before(20), all -> {
            boolean here = k.still(at), good = here && !all.isEmpty();
            if (good) k.put(Handwriting.joined(k.before(20), Handwriting.fit(all, k.type()).get(0), k.type()));
            else k.say(here ? "Couldn't read that. Try again" : "You moved to another box. Write it again");
            if (now != null) k.words.end(now, good);
        });
    }

    void finish() {
        read();
        sheet = null;
    }
}
