package com.empireos.arrowkeyboard;

import java.text.BreakIterator;

/** The cursor following his finger along the space bar: whole letters and emoji, never past either end. Pure Java. */
final class Slide {
    private final String text;
    private final int offset;
    private final BreakIterator letters = BreakIterator.getCharacterInstance();
    private final boolean backwards;
    /** Where the cursor stands in `text`; with something selected, its two ends until the first step. */
    private int from, to;

    /** `before` and `after` = what stands around the selection from..to, which are places in the whole text box. */
    Slide(String before, String selected, String after, int from, boolean backwards) {
        text = before + selected + after;
        offset = from - before.length();
        this.from = before.length();
        to = before.length() + selected.length();
        this.backwards = backwards;
        letters.setText(text);
    }

    /** Moves so many letters to the right (or left, below zero) and says where the cursor is now in the text box. */
    int step(int n) {
        if (backwards) n = -n;                                  // Hebrew, Arabic: right is towards the start
        if (n != 0 && from != to) {                             // the first step only lets go of what was selected
            from = to = n < 0 ? from : to;
            n += n < 0 ? 1 : -1;
        }
        int at = to;
        for (; n < 0 && at > 0; n++) at = Math.max(0, letters.preceding(at));
        for (; n > 0 && at < text.length(); n--) { int next = letters.following(at); at = next == BreakIterator.DONE ? text.length() : next; }
        if (from == to) from = at;
        return offset + (to = at);
    }
}
