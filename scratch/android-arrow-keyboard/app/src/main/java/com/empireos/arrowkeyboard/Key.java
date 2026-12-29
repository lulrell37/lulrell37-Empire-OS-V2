package com.empireos.arrowkeyboard;

/** One key: what it does and where it sits (pixels, filled in by Layouts). */
final class Key {
    static final int TEXT = 0, SHIFT = 1, DELETE = 2, ENTER = 3, GLOBE = 4,
            LETTERS = 5, SYMBOLS = 6, SYMBOLS2 = 7, LEFT = 8, UP = 9, DOWN = 10, RIGHT = 11;

    final int code;
    /** What a TEXT key types; the label of a page key; a name for the rest. */
    final String text;
    /** Long-press characters, first one picked by default. */
    final String[] more;
    final float weight;
    float left, top, right, bottom;

    Key(int code, String text, float weight, String... more) {
        this.code = code;
        this.text = text;
        this.weight = weight;
        this.more = more;
    }

    boolean isArrow() { return code >= LEFT; }

    /** Fires on touch and again while held. */
    boolean repeats() { return isArrow() || code == DELETE; }

    boolean isLetter() { return code == TEXT && text.length() == 1 && Character.isLetter(text.charAt(0)); }

    /** Distance (squared) from a touch to this key; 0 inside it. */
    float distance(float x, float y) {
        float dx = Math.max(0, Math.max(left - x, x - right));
        float dy = Math.max(0, Math.max(top - y, y - bottom));
        return dx * dx + dy * dy;
    }
}
