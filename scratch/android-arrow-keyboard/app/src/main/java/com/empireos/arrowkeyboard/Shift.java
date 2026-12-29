package com.empireos.arrowkeyboard;

/** Shift: tap = next letter, double tap = caps lock, hold = capitals while held, automatic at a sentence start. */
final class Shift {
    static final int OFF = 0, AUTO = 1, ON = 2, LOCK = 3;
    static final long DOUBLE_TAP_MS = 350;

    int state = OFF;
    private boolean held, used;
    private long lastTap = -DOUBLE_TAP_MS;

    boolean upper() { return held || state != OFF; }

    void down() { held = true; used = false; }

    void up(long now) {
        if (!held) return;
        held = false;
        if (used) {                       // it was held while typing: back to small letters
            if (state != LOCK) state = OFF;
            return;
        }
        if (now - lastTap < DOUBLE_TAP_MS) state = LOCK;
        else state = state == OFF ? ON : OFF;
        lastTap = now;
    }

    void cancel() { held = false; }

    /** A character key went down while shift may be held. */
    void keyDown() { if (held) used = true; }

    /** A character was typed: a one-time shift is spent. */
    void typed() {
        lastTap = -DOUBLE_TAP_MS;
        if (state != LOCK) state = OFF;
    }

    /** What the text field wants at the cursor. His own shift and caps lock win. */
    void auto(boolean caps) { if (state == OFF || state == AUTO) state = caps ? AUTO : OFF; }

    void reset() { state = OFF; held = false; lastTap = -DOUBLE_TAP_MS; }
}
