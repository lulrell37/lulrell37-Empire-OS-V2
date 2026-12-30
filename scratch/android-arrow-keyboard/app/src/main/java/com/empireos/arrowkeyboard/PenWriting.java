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
    /** Where his cursor was when he began this word. */
    private ArrowKeyboardService.Mark at;
    private String readyFor = "";
    private final After after = new After();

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
        sheet = new Handwriting.Sheet(k, false, () -> at = k.mark(), this::read);
        w.setContentView(sheet, new FrameLayout.LayoutParams(-1, -1));
        return true;
    }

    void check() {
        String l = language();
        if (!ready || !readyFor.equals(l)) ink.get().ready(l, yes -> { ready = yes; readyFor = l; });
    }

    void motion(MotionEvent e) { if (sheet != null) sheet.onTouchEvent(e); }

    /** A word he just wrote is not typed yet. */
    boolean busy() { return after.busy() || sheet != null && !sheet.empty(); }

    /** A key tapped right behind that word. */
    void then(Runnable key, boolean sends) { after.run(this::read, key, sends); }

    private void read() {
        if (sheet == null || sheet.empty()) return;
        float line = Ui.px(k, 60);
        ArrowKeyboardService.Mark at = this.at;
        after.begin();
        ink.get().read(language(), sheet.take(), Math.max(1, sheet.getWidth()), line, k.before(20), all -> {
            boolean here = k.still(at), good = here && !all.isEmpty();
            if (good) k.put(Handwriting.joined(k.before(20), all.get(0)));
            else k.say(here ? "Couldn't read that. Try again" : "You moved to another box. Write it again");
            after.end(good);
        });
        k.finishStylusHandwriting();            // the pen is free for the keys again; the next stroke on the box starts anew
    }

    void finish() {
        read();
        sheet = null;
    }
}
