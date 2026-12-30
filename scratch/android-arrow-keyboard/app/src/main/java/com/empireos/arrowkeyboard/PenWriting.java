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
    private boolean writing;
    /** Where his cursor was when he began this word. */
    private ArrowKeyboardService.Mark at;
    private String readyFor = "";

    PenWriting(ArrowKeyboardService k, Prefs prefs, Supplier<Handwriting> ink) { this.k = k; this.prefs = prefs; this.ink = ink; }

    private String language() { return prefs.get(Prefs.WRITE, "en-US"); }

    /** Android wants the answer at once; the check for the download runs beside it, so a yes can come one stroke late. */
    boolean start() {
        if (!ready || !readyFor.equals(language())) {
            ink.get().ready(language(), yes -> {
                if (!yes && !told) k.say("To write with the pen, tap the handwriting button once.");
                told = true;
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

    void check() {
        String l = language();
        if (!ready || !readyFor.equals(l)) ink.get().ready(l, yes -> { ready = yes; readyFor = l; });
    }

    void motion(MotionEvent e) { if (sheet != null) sheet.onTouchEvent(e); }

    private void begun() {
        at = k.mark();
        if (writing) return;
        writing = true;
        k.words.begin();
    }

    private void written(boolean good) {
        boolean was = writing;
        writing = false;
        if (was) k.words.end(good);
    }

    private void read() {
        if (sheet == null) return;
        if (sheet.empty()) { written(true); return; }           // only a palm: no word, nothing to wait for
        float line = Ui.px(k, 60);
        ArrowKeyboardService.Mark at = this.at;
        writing = false;                        // the next stroke is the next word; this one ends when it is read
        ink.get().read(language(), sheet.take(), Math.max(1, sheet.getWidth()), line, k.before(20), all -> {
            boolean here = k.still(at), good = here && !all.isEmpty();
            if (good) k.put(Handwriting.joined(k.before(20), all.get(0)));
            else k.say(here ? "Couldn't read that. Try again" : "You moved to another box. Write it again");
            k.words.end(good);
        });
        k.finishStylusHandwriting();            // the pen is free for the keys again; the next stroke on the box starts anew
    }

    void finish() {
        read();
        sheet = null;
    }
}
