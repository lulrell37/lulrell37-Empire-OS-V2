package com.empireos.arrowkeyboard;

import android.inputmethodservice.InputMethodService;
import android.os.SystemClock;
import android.text.InputType;
import android.text.TextUtils;
import android.view.KeyEvent;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputMethodManager;

import java.io.FileDescriptor;
import java.io.PrintWriter;

/** The keyboard itself: Android binds to this and it types into whatever field is focused, in any app. */
public class ArrowKeyboardService extends InputMethodService implements KeyboardView.Listener {
    private KeyboardView view;
    /** The field tells keyboards where its cursor is (games and terminals often don't). */
    private boolean cursorKnown;

    @Override public View onCreateInputView() {
        return view = new KeyboardView(this, this);
    }

    /** Sideways, keep the real field on screen: Android's full-screen copy of it would get the arrows instead. */
    @Override public boolean onEvaluateFullscreenMode() { return false; }

    @Override public void onStartInput(EditorInfo info, boolean restarting) {
        super.onStartInput(info, restarting);
        cursorKnown = info.initialSelStart >= 0;
    }

    @Override public void onStartInputView(EditorInfo info, boolean restarting) {
        super.onStartInputView(info, restarting);
        if (getWindow() != null && getWindow().getWindow() != null) getWindow().getWindow().setNavigationBarColor(0xFF000000);
        view.show(Field.page(info.inputType), Field.kind(info.inputType), enterIcon(info), Field.secret(info.inputType), !restarting);
        updateCaps();
    }

    @Override public void onFinishInputView(boolean finishing) {
        super.onFinishInputView(finishing);
        if (view != null) view.stopTimers();
    }

    @Override public void onWindowHidden() {
        super.onWindowHidden();
        if (view != null) view.cancelAll();
    }

    @Override public void onUpdateSelection(int oldStart, int oldEnd, int start, int end, int compStart, int compEnd) {
        super.onUpdateSelection(oldStart, oldEnd, start, end, compStart, compEnd);
        cursorKnown = start >= 0;
        updateCaps();
    }

    // ---- keys ----

    @Override public void onText(String text) {
        InputConnection ic = getCurrentInputConnection();
        if (ic == null) return;
        ic.commitText(text, 1);
        updateCaps();
    }

    @Override public void onKey(int code, boolean again) {
        // The app hangs: a held key would pile up presses that all land, unseen, when it wakes up.
        if (again && frozen()) return;
        switch (code) {
            case Key.LEFT: arrow(KeyEvent.KEYCODE_DPAD_LEFT, true); break;
            case Key.UP: arrow(KeyEvent.KEYCODE_DPAD_UP, true); break;
            case Key.RIGHT: arrow(KeyEvent.KEYCODE_DPAD_RIGHT, false); break;
            case Key.DOWN: arrow(KeyEvent.KEYCODE_DPAD_DOWN, false); break;
            case Key.DELETE:
                press(KeyEvent.KEYCODE_DEL);
                updateCaps();
                break;
            case Key.ENTER: enter(); break;
            case Key.SHIFT: updateCaps(); break;
            case Key.GLOBE:
                InputMethodManager imm = getSystemService(InputMethodManager.class);
                if (imm != null) imm.showInputMethodPicker();
                break;
            case Key.SYMBOLS: view.setPage(Layouts.SYMBOLS); break;
            case Key.SYMBOLS2: view.setPage(Layouts.SYMBOLS2); break;
            case Key.LETTERS: view.setPage(Layouts.LETTERS); break;
        }
    }

    /**
     * Moves the cursor in the focused field through its InputConnection, the way a real arrow key does, so wrapped
     * lines, emoji and right-to-left text all move properly. At the very start or end of the text the press is
     * dropped: an app would otherwise read it as "leave this field" and jump to a button or close the keyboard.
     * Field.leaves says where that can happen.
     */
    private void arrow(int keyCode, boolean leftOrUp) {
        InputConnection ic = getCurrentInputConnection();
        EditorInfo info = getCurrentInputEditorInfo();
        if (ic == null) return;
        boolean upOrDown = keyCode == KeyEvent.KEYCODE_DPAD_UP || keyCode == KeyEvent.KEYCODE_DPAD_DOWN;
        if (cursorKnown && Field.isText(info) && Field.leaves(info.inputType, info.packageName, upOrDown)) {
            CharSequence before = near(ic, true, 1), after = near(ic, false, 1);
            // In the middle of the text, or the app doesn't answer: just a key press.
            if (before != null && after != null && (before.length() == 0 || after.length() == 0)) {
                boolean back = leftOrUp;
                // In a Hebrew or Arabic line left goes forward.
                if (!upOrDown && Field.rightToLeft(near(ic, true, 1000), near(ic, false, 1000))) back = !back;
                if ((back ? before : after).length() == 0) {
                    boolean nothingAround = before.length() == 0 && after.length() == 0;
                    CharSequence selected = ic.getSelectedText(0);
                    if (TextUtils.isEmpty(selected)) {
                        CharSequence start = near(ic, true, 1000), end = near(ic, false, 1000);
                        if (start == null || end == null || !Field.pretend(info.inputType, start, end)) return;
                    } else if (upOrDown && nothingAround) {
                        // All of it selected: on Up and Down Android moves the cursor and still passes the press on.
                        int to = leftOrUp ? 0 : selected.length();
                        ic.setSelection(to, to);
                        return;
                    }
                }
            }
        }
        press(keyCode);
    }

    /**
     * A key press, then a read that waits for it: the app handles key presses in its own time but typed text at once, so
     * on a busy phone "backspace, b" could otherwise type the b first and delete it.
     */
    private void press(int keyCode) {
        sendDownUpKeyEvents(keyCode);
        InputConnection ic = getCurrentInputConnection();
        if (ic != null) near(ic, true, 1);
    }

    /** The text on one side of the cursor; null if the app doesn't answer. */
    private CharSequence near(InputConnection ic, boolean before, int length) {
        if (frozen()) return null;
        long asked = SystemClock.uptimeMillis();
        CharSequence c = before ? ic.getTextBeforeCursor(length, 0) : ic.getTextAfterCursor(length, 0);
        answered(asked);
        return c;
    }

    // Every question to an app that hangs costs 2 seconds, and a few in a row would hang the keyboard with it. After one
    // unanswered one the keyboard asks nothing for a while and just sends the keys.
    private long quietUntil;

    private boolean frozen() { return SystemClock.uptimeMillis() < quietUntil; }

    private void answered(long asked) {
        long now = SystemClock.uptimeMillis();
        if (now - asked > 1900) quietUntil = now + 3000;
    }

    private void enter() {
        InputConnection ic = getCurrentInputConnection();
        EditorInfo info = getCurrentInputEditorInfo();
        if (ic == null || info == null) return;
        int action = Field.enterAction(info.imeOptions);
        boolean newLine = (info.imeOptions & EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0;
        if (!newLine && info.actionLabel != null && info.actionId != 0) ic.performEditorAction(info.actionId);
        else if (action != EditorInfo.IME_ACTION_NONE) ic.performEditorAction(action);
        // A new line goes in as text: some chat apps send the message on an enter key press.
        else if (Field.multiLine(info.inputType)) ic.commitText("\n", 1);
        else press(KeyEvent.KEYCODE_ENTER);
        updateCaps();
    }

    private void updateCaps() {
        InputConnection ic = getCurrentInputConnection();
        EditorInfo info = getCurrentInputEditorInfo();
        if (view == null || ic == null || info == null) return;
        boolean wants = Field.isText(info) && (info.inputType & (InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS
                | InputType.TYPE_TEXT_FLAG_CAP_WORDS | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES)) != 0;
        if (wants && frozen()) return;
        long asked = SystemClock.uptimeMillis();
        view.shift.auto(wants && ic.getCursorCapsMode(info.inputType) != 0);
        answered(asked);
        view.invalidate();
    }

    private static int enterIcon(EditorInfo info) {
        switch (Field.enterAction(info.imeOptions)) {
            case EditorInfo.IME_ACTION_SEARCH: return R.drawable.ic_search;
            case EditorInfo.IME_ACTION_SEND: return R.drawable.ic_send;
            case EditorInfo.IME_ACTION_GO:
            case EditorInfo.IME_ACTION_NEXT: return R.drawable.ic_next;
            case EditorInfo.IME_ACTION_DONE: return R.drawable.ic_done;
            default: return R.drawable.ic_enter;
        }
    }

    /** `dumpsys activity service`: where each key is on screen (for the test script). Never anything typed. */
    @Override protected void dump(FileDescriptor fd, PrintWriter out, String[] args) {
        if (view == null || !isInputViewShown()) { out.println("KEYBOARD HIDDEN"); return; }
        int[] at = new int[2];
        view.getLocationOnScreen(at);
        out.println("KEYBOARD " + at[1] + " " + view.getWidth() + "x" + view.getHeight() + (view.secret() ? " SECRET" : ""));
        for (Key k : view.keys()) out.println("KEY\t" + k.code + "\t" + k.text + "\t"
                + Math.round(at[0] + (k.left + k.right) / 2) + "\t" + Math.round(at[1] + (k.top + k.bottom) / 2));
    }
}
