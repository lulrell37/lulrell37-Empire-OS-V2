package com.empireos.arrowkeyboard;

/** The word the cursor is in or right behind, found in the text around it. Pure Java. */
final class Word {
    /** How far around the cursor to look. */
    static final int LOOK = 64;
    static final Word NONE = new Word("", "", "", false, false);

    /** The part before the cursor, the part behind it, and the punctuation typed after the word (then `on` is empty). */
    final String back, on, trail;
    /** Stands alone, so Space may put it right: not a piece of an address, a tag or a file name. */
    final boolean alone;
    /** Written with a capital in the middle of a sentence: a name. */
    final boolean name;

    private Word(String back, String on, String trail, boolean alone, boolean name) { this.back = back; this.on = on; this.trail = trail; this.alone = alone; this.name = name; }

    String all() { return back + on; }

    boolean none() { return back.isEmpty() && on.isEmpty(); }

    private static boolean letter(char c) {
        int t = Character.getType(c);
        return Character.isLetterOrDigit(c) || c == '\'' || c == '’' || t == Character.NON_SPACING_MARK;
    }

    /** Web pages put a space that doesn't break (U+00A0) where he typed an ordinary one. */
    static boolean gap(char c) { return Character.isWhitespace(c) || Character.isSpaceChar(c); }

    static Word at(String before, String after) {
        int end = before.length(), on = 0;
        while (on < after.length() && letter(after.charAt(on))) on++;
        boolean behind = false;                                 // right behind "word," or "word?!"
        if (on == 0) while (end > 0 && before.length() - end < 3 && ".,!?;:)\"”…".indexOf(before.charAt(end - 1)) >= 0) { end--; behind = true; }
        int start = end;
        while (start > 0 && letter(before.charAt(start - 1))) start--;
        // A quote mark in front of a word is not part of it; the look around the cursor can also have cut a very long one.
        while (start < end && (before.charAt(start) == '\'' || before.charAt(start) == '’')) start++;
        if (start == end && (on == 0 || behind)) return NONE;
        if (start == 0 && before.length() >= LOOK || on == after.length() && on >= LOOK) return NONE;
        // A quote closed behind the word: 'hello'. Without one in front it belongs to the word: parents', runnin'.
        boolean quoted = start > 0 && "'\u2019\u2018".indexOf(before.charAt(start - 1)) >= 0, open = false;
        if (on == 0) for (int i = end; i > start && (before.charAt(i - 1) == '\'' || before.charAt(i - 1) == '\u2019'); i--) {
            if (!quoted) { open = true; break; }
            end = i - 1;
            behind = true;
        }
        if (start == end && on == 0) return NONE;
        String back = before.substring(start, end), rest = after.substring(0, on);
        boolean any = false, number = false;
        for (char c : (back + rest).toCharArray()) {
            if (Character.isDigit(c)) number = true;
            else if (Character.isLetter(c)) {
                if (Character.UnicodeScript.of(c) != Character.UnicodeScript.LATIN) return NONE;       // the list is English
                any = true;
            }
        }
        char left = start == 0 ? ' ' : before.charAt(start - 1), right = on == after.length() ? ' ' : after.charAt(on);
        if (!any || "@#/\\_=&%~$".indexOf(left) >= 0 || left == '.' && start > 1 && !gap(before.charAt(start - 2)) || "@/\\_".indexOf(right) >= 0) return NONE;
        boolean alone = !number && !open && (gap(left) || "\"'(“‘[*¿¡".indexOf(left) >= 0) && !Character.isLetterOrDigit(right);
        int s = start;
        while (s > 0 && (before.charAt(s - 1) != '\n' && gap(before.charAt(s - 1)) || "\"'(“‘[*¿¡".indexOf(before.charAt(s - 1)) >= 0)) s--;
        boolean first = s == 0 || ".!?…\n:".indexOf(before.charAt(s - 1)) >= 0;
        boolean name = !first && Character.isUpperCase((back + rest).charAt(0));
        return new Word(back, rest, behind ? before.substring(end) : "", alone, name);
    }
}
