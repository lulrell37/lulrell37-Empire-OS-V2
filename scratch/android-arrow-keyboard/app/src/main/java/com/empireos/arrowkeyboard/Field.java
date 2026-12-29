package com.empireos.arrowkeyboard;

import android.text.InputType;
import android.view.inputmethod.EditorInfo;

/** What a text field asks for, read from its EditorInfo numbers. */
final class Field {
    private Field() {}

    static boolean isText(EditorInfo info) {
        return info != null && (info.inputType & InputType.TYPE_MASK_CLASS) != 0;
    }

    static int page(int type) {
        switch (type & InputType.TYPE_MASK_CLASS) {
            case InputType.TYPE_CLASS_NUMBER:
            case InputType.TYPE_CLASS_DATETIME: return Layouts.NUMBER;
            case InputType.TYPE_CLASS_PHONE: return Layouts.PHONE;
            default: return Layouts.LETTERS;
        }
    }

    static int kind(int type) {
        if ((type & InputType.TYPE_MASK_CLASS) != InputType.TYPE_CLASS_TEXT) return Layouts.PLAIN;
        switch (type & InputType.TYPE_MASK_VARIATION) {
            case InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS:
            case InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS: return Layouts.EMAIL;
            case InputType.TYPE_TEXT_VARIATION_URI: return Layouts.URL;
            default: return Layouts.PLAIN;
        }
    }

    /** A text box in a web page (or web editor), as browsers mark them. */
    static boolean web(int type) {
        if ((type & InputType.TYPE_MASK_CLASS) != InputType.TYPE_CLASS_TEXT) return false;
        int v = type & InputType.TYPE_MASK_VARIATION;
        return v == InputType.TYPE_TEXT_VARIATION_WEB_EDIT_TEXT || v == InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS
                || v == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD;
    }

    /** Browsers built on Chromium. */
    private static final String BROWSERS = " com.android.chrome com.chrome.beta com.chrome.dev com.chrome.canary"
            + " com.sec.android.app.sbrowser com.sec.android.app.sbrowser.beta com.microsoft.emmx com.brave.browser"
            + " com.vivaldi.browser com.opera.browser ";

    /**
     * Can an arrow press at the edge of the text jump out of this field? Tried on Android 14: in a browser never; in a web
     * page inside another app only Up and Down; anywhere else yes. A web terminal or editor uses arrows in a box that
     * looks empty, so they are only held back where they would really leave.
     */
    static boolean leaves(int type, String app, boolean upOrDown) {
        return !web(type) || (upOrDown && !BROWSERS.contains(" " + app + " "));
    }

    /** Does the cursor's line run right to left? Its first real letter decides, as in Android's own text boxes. */
    static boolean rightToLeft(CharSequence before, CharSequence after) {
        if (before == null || after == null) return false;
        String line = before.toString().substring(before.toString().lastIndexOf('\n') + 1) + after;
        for (int i = 0, c; i < line.length() && (c = line.codePointAt(i)) != '\n'; i += Character.charCount(c)) {
            byte d = Character.getDirectionality(c);
            if (d == Character.DIRECTIONALITY_RIGHT_TO_LEFT || d == Character.DIRECTIONALITY_RIGHT_TO_LEFT_ARABIC) return true;
            if (d == Character.DIRECTIONALITY_LEFT_TO_RIGHT && !(c <= 0xFFFF && Character.isSurrogate((char) c))) return false;
        }
        return false;
    }

    static boolean secret(int type) {
        int c = type & InputType.TYPE_MASK_CLASS, v = type & InputType.TYPE_MASK_VARIATION;
        if (c == InputType.TYPE_CLASS_NUMBER) return v == InputType.TYPE_NUMBER_VARIATION_PASSWORD;
        return c == InputType.TYPE_CLASS_TEXT && (v == InputType.TYPE_TEXT_VARIATION_PASSWORD
                || v == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD);
    }

    static boolean multiLine(int type) {
        return (type & InputType.TYPE_MASK_CLASS) == InputType.TYPE_CLASS_TEXT
                && (type & (InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_IME_MULTI_LINE)) != 0;
    }

    /** The field's own enter button (Send, Search, Next…), or NONE when enter is just enter. */
    static int enterAction(int imeOptions) {
        int a = imeOptions & EditorInfo.IME_MASK_ACTION;
        boolean plain = (imeOptions & EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0 || a == EditorInfo.IME_ACTION_UNSPECIFIED;
        return plain ? EditorInfo.IME_ACTION_NONE : a;
    }
}
