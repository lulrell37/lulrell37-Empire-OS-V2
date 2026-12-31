package com.empireos.arrowkeyboard;

import android.content.Context;
import android.text.Editable;
import android.text.InputType;
import android.text.Selection;
import android.text.TextUtils;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.widget.EditText;

/**
 * A text box inside the keyboard itself (what to translate, which emoji to find, what the AI should write). The keyboard's
 * own window never has the phone's typing focus, so the keys are handed to it directly.
 */
final class Box extends EditText implements WordBar.Spot {
    interface Changed { void changed(String text); }

    private final Changed changed;
    private boolean ready;
    /** Ordinary English words go in here: the three suggestions work in it too. */
    boolean words;
    /** Told when the cursor moves. */
    Runnable moved;

    Box(Context c, String hint, Changed changed) {
        super(c);
        this.changed = changed;
        setInputType(InputType.TYPE_CLASS_TEXT);
        setShowSoftInputOnFocus(false);
        setSingleLine();
        setHint(hint);
        setContentDescription(hint);
        setTextSize(16);
        setTextColor(Ui.TEXT);
        setHintTextColor(Ui.MUTED);
        setBackground(Ui.round(c, Ui.KEY, 8));
        setPadding(Ui.px(c, 12), 0, Ui.px(c, 12), 0);
        setImportantForAutofill(IMPORTANT_FOR_AUTOFILL_NO);
        ready = true;
    }

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        requestFocus();                         // only so its cursor shows
    }

    @Override protected void onTextChanged(CharSequence s, int start, int before, int count) {
        super.onTextChanged(s, start, before, count);
        if (ready && before + count > 0) changed.changed(s.toString());
    }

    void type(String s) {
        Editable e = getText();
        int a = Math.max(0, Math.min(getSelectionStart(), getSelectionEnd())), b = Math.max(a, Math.max(getSelectionStart(), getSelectionEnd()));
        e.replace(a, b, s);
        Selection.setSelection(e, Math.min(a + s.length(), e.length()));
    }

    @Override protected void onSelectionChanged(int start, int end) {
        super.onSelectionChanged(start, end);
        if (ready && moved != null) moved.run();
    }

    private int from() { return Math.max(0, Math.min(getSelectionStart(), getSelectionEnd())); }
    private int to() { return Math.max(from(), Math.max(getSelectionStart(), getSelectionEnd())); }

    @Override public String before(int length) { return getText().toString().substring(Math.max(0, from() - length), from()); }

    @Override public String after(int length) { return getText().toString().substring(to(), Math.min(length(), to() + length)); }

    @Override public boolean swap(String old, String next, int on) {
        if (!before(old.length()).equals(old)) return false;
        int a = from() - old.length();
        getText().replace(a, Math.min(length(), to() + on), next);
        setSelection(Math.min(length(), a + next.length()));
        return true;
    }

    Slide slide() {
        String s = getText().toString();
        return new Slide(s.substring(0, from()), s.substring(from(), to()), s.substring(to()), from(), Field.rightToLeft(s.substring(0, from()), s.substring(from())));
    }

    /** Emptied without anyone being told. */
    void empty() {
        ready = false;
        setText("");
        ready = true;
    }

    /** Backspace and the arrows, handled as if a real key were pressed in it. */
    void press(int keyCode) {
        KeyEvent down = new KeyEvent(KeyEvent.ACTION_DOWN, keyCode);
        onKeyDown(keyCode, down);
        onKeyUp(keyCode, new KeyEvent(KeyEvent.ACTION_UP, keyCode));
        if (length() > 0) bringPointIntoView(Math.max(0, getSelectionEnd()));
    }

    boolean wantsCapital() {
        return TextUtils.getCapsMode(getText(), Math.max(0, getSelectionStart()), InputType.TYPE_TEXT_FLAG_CAP_SENTENCES) != 0;
    }

    /** A tap moves the cursor. Android's own handles and menus would open windows a keyboard may not have. */
    @Override public boolean onTouchEvent(MotionEvent e) {
        if (e.getActionMasked() == MotionEvent.ACTION_UP) setSelection(getOffsetForPosition(e.getX(), e.getY()));
        return true;
    }

    @Override public boolean performLongClick() { return true; }
}
