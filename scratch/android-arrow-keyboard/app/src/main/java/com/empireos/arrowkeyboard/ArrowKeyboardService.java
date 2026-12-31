package com.empireos.arrowkeyboard;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Rect;
import android.inputmethodservice.InputMethodService;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.text.InputType;
import android.text.TextUtils;
import android.view.ContextThemeWrapper;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.ExtractedText;
import android.view.inputmethod.ExtractedTextRequest;
import android.view.inputmethod.InlineSuggestionsRequest;
import android.view.inputmethod.InlineSuggestionsResponse;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputContentInfo;
import android.view.inputmethod.InputMethodManager;
import android.view.inputmethod.SurroundingText;

import java.io.FileDescriptor;
import java.io.PrintWriter;

/** The keyboard itself: Android binds to this and it types into whatever field is focused, in any app. */
public class ArrowKeyboardService extends InputMethodService implements KeyboardView.Listener {
    private KeyboardView view;
    private Board board;
    private Prefs prefs;
    private Clips clips;
    private Context look;
    /** The open translate bar, and the last one: closed, it can still be putting its last words in. */
    private TranslateBar translate, lastBar;
    private AiPanel aiPanel;
    private WritePanel write;
    private WordBar wordBar;
    private final Ai ai = new Ai();
    private Translate translator;
    private Handwriting ink;
    private PenWriting pen;
    /** The tool he has open, if any, and the text box inside the keyboard it is using. */
    private Tool tool;
    private Box box;
    private Runnable boxEnter;
    private Kept kept;
    /** The field tells keyboards where its cursor is (games and terminals often don't). */
    private boolean cursorKnown;
    /** What is selected in his text box, as the app said last. */
    private int selStart, selEnd;
    private final Place place = new Place();
    private int lastType, lastField;

    @Override public void onCreate() {
        super.onCreate();
        prefs = new Prefs(this);
        clips = Clips.get(this);
        clips.changed = () -> { if (tool == Tool.CLIPBOARD && board != null) board.setPanel(Panel.clipboard(this, look, clips, prefs)); };
        new Thread(() -> EmojiPanel.all(this), "emoji").start();
        WordBar.load(this);
        if (Build.VERSION.SDK_INT >= 33) pen = new PenWriting(this, prefs, this::ink);
    }

    @Override public void onDestroy() {
        ai.stop();
        clips.changed = null;
        if (translator != null) translator.close();
        if (ink != null) ink.close();
        super.onDestroy();
    }

    /** The phone turns: the keyboard is built anew. */
    @Override public void onConfigurationChanged(Configuration c) {
        if (tool == Tool.AI) closeTool();
        if (kept != null) kept.turned(SystemClock.elapsedRealtime());
        super.onConfigurationChanged(c);
    }

    /** Also called when the phone turns: what was open in the old one is finished first. */
    @Override public View onCreateInputView() {
        closeTool();
        look = new ContextThemeWrapper(this, R.style.Setup);
        view = new KeyboardView(this, this);
        board = new Board(look, prefs, view, this::open, () -> style(Prefs.STANDARD));
        aiPanel = new AiPanel(this, look, prefs, ai);
        board.words((wordBar = new WordBar(this, look, prefs)).row);
        settingsChanged();
        return board;
    }

    /** Sideways, keep the real field on screen: Android's full-screen copy of it would get the arrows instead. */
    @Override public boolean onEvaluateFullscreenMode() { return false; }

    @Override public void onStartInput(EditorInfo info, boolean restarting) {
        super.onStartInput(info, restarting);
        cursorKnown = info.initialSelStart >= 0;
        selStart = Math.min(info.initialSelStart, info.initialSelEnd);
        selEnd = Math.max(info.initialSelStart, info.initialSelEnd);
        // A web page or Compose screen says "the same box again" for every box on it; another kind of box is another box.
        Place.Mark was = place.mark();
        place.started(restarting && info.inputType == lastType && info.fieldId == lastField, SystemClock.uptimeMillis());
        if (wordBar != null && box == null && !place.still(was)) wordBar.away();         // another box of the same page
        if (slideAt != null && !place.still(slideAt)) { slide = null; slideKeys = false; }
        lastType = info.inputType;
        lastField = info.fieldId;
        if (!restarting && kept != null) kept.started(SystemClock.elapsedRealtime());
        // An app that empties its box after its own Send button says so only by starting the box anew.
        if (restarting && tool == Tool.TRANSLATE && translate != null) translate.moved();
        // Saved logins for the new box can arrive before its keyboard is on screen, so the last box's go now, not then.
        if (!restarting && board != null && tool == null) board.setTop(null);
    }

    @Override public void onStartInputView(EditorInfo info, boolean restarting) {
        super.onStartInputView(info, restarting);
        bars();
        // Another text box: whatever tool was open belonged to the last one. The same box again (many apps do that after a message) keeps it.
        if (!restarting || tool != null && !allowed(tool)) closeTool();
        if (!restarting) {
            board.hideMessage();
            board.sizing(false);
            wordBar.fresh();
        }
        keysFor(info, !restarting);
        clips.onPrimaryClipChanged();
        updateCaps();
        if (Build.VERSION.SDK_INT >= 33 && Prefs.unlockedOnce(this)) pen.soon();
    }

    /** The keys the text box asks for; plain letters while a text box of the keyboard's own is open. */
    private void keysFor(EditorInfo info, boolean fresh) {
        if (info == null) return;
        if (box != null) view.show(Layouts.LETTERS, Layouts.PLAIN, R.drawable.ic_done, false, fresh);
        else view.show(Field.page(info.inputType), Field.kind(info.inputType), enterIcon(info), Field.secret(info.inputType), fresh);
    }

    private void bars() {
        if (getWindow() != null && getWindow().getWindow() != null)
            getWindow().getWindow().setNavigationBarColor(board != null && board.floating() ? 0 : 0xFF000000);
    }

    @Override public void onFinishInputView(boolean finishing) {
        super.onFinishInputView(finishing);
        if (view != null) view.stopTimers();
        closeTool();
        if (board != null) board.sizing(false);
        if (wordBar != null) wordBar.clear();
    }

    @Override public void onWindowHidden() {
        super.onWindowHidden();
        if (view != null) view.cancelAll();
    }

    @Override public void onUpdateSelection(int oldStart, int oldEnd, int start, int end, int compStart, int compEnd) {
        super.onUpdateSelection(oldStart, oldEnd, start, end, compStart, compEnd);
        cursorKnown = start >= 0;
        selStart = Math.min(start, end);
        selEnd = Math.max(start, end);
        if (wordBar != null && box == null) wordBar.moved(start);
        if (tool == Tool.TRANSLATE && translate != null) translate.moved();
        updateCaps();
    }

    /** Floating: the app keeps its whole screen, and touches beside the keyboard are the app's. */
    @Override public void onComputeInsets(Insets out) {
        super.onComputeInsets(out);
        if (board == null || !board.floating() || !isInputViewShown() || getWindow() == null || getWindow().getWindow() == null) return;
        int[] at = new int[2];
        board.getLocationInWindow(at);
        out.contentTopInsets = out.visibleTopInsets = getWindow().getWindow().getDecorView().getHeight();
        out.touchableInsets = Insets.TOUCHABLE_INSETS_REGION;
        Rect r = new Rect();
        board.touchable(r);
        r.offset(at[0], at[1]);
        out.touchableRegion.set(r);
    }

    /** Back closes the open tool first, then the keyboard. */
    @Override public boolean onKeyDown(int code, KeyEvent e) {
        return code == KeyEvent.KEYCODE_BACK && (tool != null || board != null && board.sizing()) && isInputViewShown() || super.onKeyDown(code, e);
    }

    @Override public boolean onKeyUp(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK && board != null && board.sizing() && isInputViewShown()) {
            board.sizing(false);
            return true;
        }
        if (code == KeyEvent.KEYCODE_BACK && tool != null && isInputViewShown()) {
            close();
            return true;
        }
        return super.onKeyUp(code, e);
    }

    // ---- the tools ----

    Board board() { return board; }

    Place.Mark mark() { return place.mark(); }

    /** Something slow that was begun at `m` may go in now: never in a password box, never in another box. */
    boolean still(Place.Mark m) { return !secretField() && place.still(m); }

    boolean isOpen(Tool t) { return tool == t; }

    void say(String s) { if (board != null) board.say(s); }

    private boolean secretField() {
        EditorInfo i = getCurrentInputEditorInfo();
        return i != null && Field.secret(i.inputType);
    }

    private boolean allowed(Tool t) { return why(t) == null; }

    /** Why a tool stays shut here, or null. */
    private String why(Tool t) {
        if (t != Tool.EMOJI && t != Tool.STYLE && t != Tool.TRANSLATE && t != Tool.WRITE && Prefs.locked(this)) return "Unlock the phone first.";
        if ((t == Tool.TRANSLATE || t == Tool.WRITE) && !Prefs.unlockedOnce(this)) return "Unlock the phone first.";
        if ((t == Tool.AI || t == Tool.TRANSLATE || t == Tool.WRITE) && secretField()) return "Not in a password box.";
        return null;
    }

    /** A tap on the tool row. The open one again = back to the keys. */
    void open(Tool t) {
        if (t == tool) { close(); return; }
        String no = why(t);
        if (no != null) { say(no); return; }
        Kept was = kept;
        close();
        tool = t;
        board.light(t);
        switch (t) {
            case AI:
                if (was != null && was.opensAgain(app(), SystemClock.elapsedRealtime())) aiPanel.again(was);
                else board.setPanel(aiPanel.menu());
                break;
            case EMOJI: board.setPanel(new EmojiPanel(this, look, prefs).view(board.keys.getWidth())); break;
            case TRANSLATE:
                if (translator == null) translator = new Translate(this);
                translate = lastBar = new TranslateBar(this, look, prefs, translator);
                translate.open();
                break;
            case CLIPBOARD:
                clips.onPrimaryClipChanged();
                board.setPanel(Panel.clipboard(this, look, clips, prefs));
                break;
            case STYLE: board.setPanel(Panel.style(this, look, prefs)); break;
            case WRITE:
                write = new WritePanel(this, look, prefs, ink());
                write.open();
                break;
            case PASS: board.setPanel(Panel.logins(this, look)); break;
            case SETTINGS: board.setPanel(Panel.settings(this, look, prefs)); break;
        }
    }

    private Handwriting ink() {
        if (ink == null) ink = new Handwriting(this);
        return ink;
    }

    /** What the AI has open now; null = nothing. */
    Kept keep(Kept k) { return kept = k; }

    Kept kept() { return kept; }

    private String app() {
        EditorInfo i = getCurrentInputEditorInfo();
        return i == null ? null : i.packageName;
    }

    /** Back to the keys. */
    void close() {
        closeTool();
        kept = null;
        if (board != null) keysFor(getCurrentInputEditorInfo(), false);
        updateCaps();
    }

    private void closeTool() {
        if (tool == null) return;
        if (wordBar != null) wordBar.away();
        if (tool == Tool.AI) {
            if (box != null) kept = box.length() == 0 ? null : new Kept(Ai.Job.COMPOSE, null, box.getText().toString(), true).after(kept);
            if (kept != null) kept.closed(app(), SystemClock.elapsedRealtime());
        }
        tool = null;
        if (view != null) view.stopTimers();            // a key still held was for the tool, not for his text
        ai.stop();
        if (translate != null) translate.close();
        translate = null;
        if (write != null) write.close();
        if (write != null && Build.VERSION.SDK_INT >= 33) pen.check();
        write = null;
        box = null;
        boxEnter = null;
        if (board == null) return;
        board.setBox(null);
        board.setPanel(null);
        board.setTop(null);
        board.light(null);
    }

    void showTools() { board.setTop(null); }

    /** Opens (or with a null box closes) the text box inside the keyboard; `row` is what its line shows. */
    void box(Box b, View row) {
        wordBar.away();
        box = b;
        if (b != null) b.moved = () -> { if (box == b) { wordBar.moved(b.getSelectionStart()); updateCaps(); } };
        boxEnter = null;
        board.setPanel(null);
        board.setBox(row);
        keysFor(getCurrentInputEditorInfo(), true);
        updateCaps();
    }

    void style(int s) {
        prefs.set(Prefs.STYLE, s);
        board.sizing(false);
        close();
        bars();
        board.requestLayout();
    }

    void settingsChanged() {
        boolean was = Buzz.on;
        Buzz.on = prefs.on(Prefs.VIBRATE, true);
        if (Buzz.on && !was) Buzz.tap(this);            // he just turned it on
        view.sound = prefs.on(Prefs.SOUND, false);
        view.bubble = prefs.on(Prefs.BUBBLE, true);
        board.requestLayout();
        updateCaps();
    }

    void searchEmoji() {
        Box b = new Box(look, "Search emoji", s -> board.setTop(EmojiPanel.strip(this, look,
                s.trim().isEmpty() ? java.util.Arrays.asList(prefs.get(Prefs.RECENT_EMOJI, "😀 ❤️ 👍 😂 🙏 🔥 🎉").split(" ")) : EmojiPanel.all(this).find(s), this::close)));
        box(b, Ui.margin(Ui.grow(b, false), 2));
        boxEnter = this::close;
        b.empty();
        board.setTop(EmojiPanel.strip(this, look, java.util.Arrays.asList(prefs.get(Prefs.RECENT_EMOJI, "😀 ❤️ 👍 😂 🙏 🔥 🎉").split(" ")), this::close));
    }

    void emoji(String e) {
        behindWords(() -> put(e), false, false);
        prefs.set(Prefs.RECENT_EMOJI, Emojis.recent(prefs.get(Prefs.RECENT_EMOJI, ""), e, 40));
    }

    /** Write it for me: he says what, Enter sends it off. */
    void compose(String begun) {
        Box b = new Box(look, "What should it say?", s -> { });
        b.words = true;
        Runnable go = () -> {
            String s = b.getText().toString().trim();
            if (s.isEmpty()) return;
            box(null, null);
            aiPanel.run(Ai.Job.COMPOSE, null, s);
        };
        box(b, Ui.row(look, Ui.margin(Ui.grow(b, false), 2), Ui.size(Ui.icon(look, R.drawable.ic_send, "Write it", v -> go.run()), 48, -1)));
        boxEnter = go;
        if (!begun.isEmpty()) b.type(begun);
        updateCaps();
    }

    void setup() { leave(new Intent(this, SetupActivity.class).putExtra("ai", true)); }

    /** Opens a screen outside the keyboard: the first of these the phone has. */
    void leave(Intent... any) {
        for (Intent i : any) try {
            startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            requestHideSelf(0);
            return;
        } catch (ActivityNotFoundException | SecurityException e) { /* the next one */ }
        say("This phone doesn't have that screen.");
    }

    // ---- his text ----

    /** Something goes into his text box now. */
    private void typed() {
        place.typed(SystemClock.uptimeMillis());
        if (wordBar != null && box == null) wordBar.touched();          // a translation going in is not him typing on
        if (tool == null) kept = null;              // he went on without it: a next message is not what the AI had open
    }

    /** Types into his text box, whatever box of the keyboard's own is open. */
    void put(String text) {
        InputConnection ic = getCurrentInputConnection();
        typed();
        if (ic != null) ic.commitText(text, 1);
        if (wordBar != null && box == null) wordBar.away();
        updateCaps();
    }

    /** What kind of text box he is in, in Android's numbers. */
    int type() {
        EditorInfo i = getCurrentInputEditorInfo();
        return i == null ? 0 : i.inputType;
    }

    /** What stands before the cursor; empty when there is nothing or the app doesn't say. */
    String before(int length) {
        InputConnection ic = getCurrentInputConnection();
        CharSequence c = ic == null ? null : near(ic, true, length);
        return c == null ? "" : c.toString();
    }

    /**
     * Puts `next` in the place of `old`, which this keyboard typed last and which should be right before the cursor. False, and
     * nothing touched, when it isn't: he moved the cursor, or the app changed the text.
     */
    boolean swap(String old, String next) { return swap(old, next, 0); }

    /** And takes away `on` letters that stand behind the cursor with it. */
    private boolean swap(String old, String next, int on) {
        InputConnection ic = getCurrentInputConnection();
        if (ic == null) return false;
        if (!old.isEmpty() && !before(old.length()).equals(old)) return false;
        int same = same(old, next);
        typed();
        ic.beginBatchEdit();
        if (old.length() > same || on > 0) ic.deleteSurroundingText(old.length() - same, on);
        if (next.length() > same) ic.commitText(next.substring(same), 1);
        ic.endBatchEdit();
        return true;
    }

    /** How much of the start is the same: that part is left alone, so the text box doesn't flicker. Never cuts an emoji in two. */
    static int same(String a, String b) {
        int i = 0;
        while (i < a.length() && i < b.length() && a.charAt(i) == b.charAt(i)) i++;
        return i > 0 && Character.isHighSurrogate(a.charAt(i - 1)) ? i - 1 : i;
    }

    /** The words he selected, else everything in the text box; null when the app doesn't say. */
    AiPanel.Source source() {
        InputConnection ic = getCurrentInputConnection();
        if (ic == null || frozen()) return null;
        long asked = SystemClock.uptimeMillis();
        CharSequence s = ic.getSelectedText(0);
        answered(asked);
        if (!TextUtils.isEmpty(s)) return new AiPanel.Source(s.toString(), true);
        if (frozen()) return null;
        asked = SystemClock.uptimeMillis();
        ExtractedText e = ic.getExtractedText(new ExtractedTextRequest(), 0);
        answered(asked);
        if (e != null && e.text != null && e.partialStartOffset < 0 && e.startOffset == 0) return new AiPanel.Source(e.text.toString(), false);
        CharSequence a = near(ic, true, 2 * Ai.MOST), b = near(ic, false, 2 * Ai.MOST);
        return a == null || b == null ? null : new AiPanel.Source(a.toString() + b, false);
    }

    /** Swaps the text the AI worked on for what it wrote. False, and nothing touched, when that text is not there any more. */
    boolean replace(AiPanel.Source s, String next) {
        AiPanel.Source now = source();
        InputConnection ic = getCurrentInputConnection();
        if (ic == null || now == null || now.selected != s.selected || !now.text.equals(s.text)) return false;
        if (!s.selected) {
            // Some editors only know the paragraph he is in: make sure that what got selected is the text that was rewritten.
            int cursor = before(2 * Ai.MOST).length();
            if (!ic.setSelection(0, s.text.length())) return false;
            CharSequence got = frozen() ? null : ic.getSelectedText(0);
            if (got == null || !s.text.contentEquals(got)) {
                ic.setSelection(cursor, cursor);        // left selected, his next letter would wipe it
                return false;
            }
        }
        ic.commitText(edges(s.text, next), 1);
        return true;
    }

    /** The spaces and empty lines around what he selected stay as they were. */
    static String edges(String old, String next) {
        int a = 0, b = old.length();
        while (a < b && Character.isWhitespace(old.charAt(a))) a++;
        while (b > a && Character.isWhitespace(old.charAt(b - 1))) b--;
        return old.substring(0, a) + next + old.substring(b);
    }

    /** What he copied last, when it is words; null with the reason said. */
    String copied() {
        view.stopTimers();
        if (Prefs.locked(this)) { say("Unlock the phone first."); return null; }
        String s = "";
        try {
            ClipData d = getSystemService(ClipboardManager.class).getPrimaryClip();
            if (d != null && d.getItemCount() > 0 && d.getItemAt(0).getText() != null) s = d.getItemAt(0).getText().toString().trim();
        } catch (RuntimeException e) { /* the phone won't say what is on it */ }
        if (s.isEmpty()) { say("No copied words to paste."); return null; }
        return s;
    }

    void copy(String s) {
        ClipboardManager m = getSystemService(ClipboardManager.class);
        if (m != null) m.setPrimaryClip(ClipData.newPlainText("text", s));
    }

    void paste(Clips.Clip c) {
        if (!c.picture()) { behindWords(() -> put(c.text), false, false); return; }
        InputConnection ic = getCurrentInputConnection();
        EditorInfo i = getCurrentInputEditorInfo();
        boolean takes = false;
        if (i != null && i.contentMimeTypes != null) for (String m : i.contentMimeTypes) takes |= ClipDescription.compareMimeTypes(c.mime, m);
        if (ic == null || !takes || !ic.commitContent(new InputContentInfo(ClipProvider.uri(getPackageName(), c.file), new ClipDescription("picture",
                new String[]{c.mime}), null), InputConnection.INPUT_CONTENT_GRANT_READ_URI_PERMISSION, null)) say("This text box doesn't take pictures.");
    }

    /** Asks his password app (Samsung Pass) to fill the box he is in, as Android's own long-press menu does. */
    void fillLogin() {
        InputConnection ic = getCurrentInputConnection();
        close();
        if (ic != null) ic.performContextMenuAction(android.R.id.autofill);
        // Web pages and some apps don't listen to that; there, touching the box is what brings the logins. Or they came as a menu
        // at the box itself, which this keyboard is not told about.
        if (Build.VERSION.SDK_INT >= 30) board.postDelayed(() -> {
            if (tool == null && board.showsTools()) say("No logins showing? Tap the sign-in box itself.");
        }, 2500);
    }

    // ---- saved logins in the top row (Android 11 and up) ----

    @Override public InlineSuggestionsRequest onCreateInlineSuggestionsRequest(Bundle extras) {
        return Build.VERSION.SDK_INT >= 30 ? Logins.request(this, Board.stripHeight(this, prefs)) : null;
    }

    @Override public boolean onInlineSuggestionsResponse(InlineSuggestionsResponse r) {
        if (Build.VERSION.SDK_INT < 30 || board == null) return false;
        if (tool != null && tool != Tool.PASS) return true;                 // he is in the middle of something else in that row
        board.setTop(r.getInlineSuggestions().isEmpty() ? null : Logins.row(look, r.getInlineSuggestions(), this::showTools));
        return true;
    }

    // ---- the pen, straight on a text box (Android 13 and up) ----

    @Override public void onPrepareStylusHandwriting() { if (Build.VERSION.SDK_INT >= 33 && Prefs.unlockedOnce(this)) pen.check(); }

    @Override public boolean onStartStylusHandwriting() {
        if (Build.VERSION.SDK_INT < 33 || secretField() || !Prefs.unlockedOnce(this)) return false;
        return pen.start();
    }

    /** He left the app in the middle of a stroke; the first Android 14 phones end the pen's turn without saying so. */
    @Override public void onUnbindInput() {
        if (Build.VERSION.SDK_INT >= 33) pen.finish();
        super.onUnbindInput();
    }

    @Override public void onStylusHandwritingMotionEvent(MotionEvent e) { if (Build.VERSION.SDK_INT >= 33) pen.motion(e); }

    @Override public void onFinishStylusHandwriting() {
        if (Build.VERSION.SDK_INT >= 33) pen.finish();
        super.onFinishStylusHandwriting();
    }

    // ---- keys ----

    @Override public void onText(String text) {
        if (box != null) type(text); else behindWords(() -> type(text), false, false);
    }

    /** Words he wrote by hand, on the sheet or with the pen, that are still being read. */
    final After words = new After();

    /**
     * A key for his own text box goes in behind the words he wrote before it, and only in the box he tapped it for. With a box of
     * the keyboard's own open the keys are for that one, except behind a pen word while the translate bar has nothing for them.
     */
    private void behindWords(Runnable key, boolean sends, boolean again) {
        if (box != null && !(words.busy() && translate != null && translate.idle())) { key.run(); return; }
        if (again && words.busy()) return;
        Place.Mark at = place.mark();
        words.run(() -> { if (write != null) write.read(); }, () -> {
            if (!place.still(at)) return;
            if (write != null) write.done();
            if (box != null) outside(key); else key.run();
        }, sends, SystemClock.uptimeMillis());
    }

    /** A key that waited, while a box of the keyboard's own came up: it is still for his text box. */
    private void outside(Runnable key) {
        Box b = box;
        Runnable enter = boxEnter;
        TranslateBar bar = translate;
        box = null;
        boxEnter = null;
        translate = null;
        key.run();
        box = b;
        boxEnter = enter;
        translate = bar;
        past = bar != null && bar.idle();           // still held: the rest of this press goes the same way
        updateCaps();
    }

    private void type(String text) {
        InputConnection ic = getCurrentInputConnection();
        if (box == null && ic == null) return;
        if (write == null && wordBar.type(text, prefs.on(Prefs.CORRECT, true))) {
            updateCaps();
            return;
        }
        if (write == null && !text.isEmpty()) wordBar.typed(text);
        if (box != null) {
            box.type(text);
            updateCaps();
            return;
        }
        typed();
        ic.commitText(text, 1);
        updateCaps();
    }

    /** Backspace and the arrows of this press go to his own text box, though the translate bar is open. */
    private boolean past;

    @Override public void onKey(int code, boolean again) {
        // The app hangs: a held key would pile up presses that all land, unseen, when it wakes up.
        if (again && frozen()) return;
        if (code == Key.DELETE || code == Key.ENTER || code == Key.LEFT || code == Key.UP || code == Key.DOWN || code == Key.RIGHT)
            behindWords(() -> key(code, again), code == Key.ENTER, again);
        else key(code, again);
    }

    private void key(int code, boolean again) {
        // Decided when the key goes down: held to empty the bar, Backspace stops there and never runs on into his text box.
        if (!again) past = translate != null && translate.idle();
        boolean box = this.box != null && !past;
        if (code == Key.DELETE && !again && !past && wordBar.back()) { updateCaps(); return; }
        if (code != Key.SHIFT && code != Key.DELETE && code != Key.SYMBOLS && code != Key.SYMBOLS2 && code != Key.LETTERS) wordBar.away();     // "hello " !#1 "!"
        switch (code) {
            case Key.LEFT: if (box) this.box.press(KeyEvent.KEYCODE_DPAD_LEFT); else arrow(KeyEvent.KEYCODE_DPAD_LEFT, true); break;
            case Key.UP: if (box) this.box.press(KeyEvent.KEYCODE_DPAD_UP); else arrow(KeyEvent.KEYCODE_DPAD_UP, true); break;
            case Key.RIGHT: if (box) this.box.press(KeyEvent.KEYCODE_DPAD_RIGHT); else arrow(KeyEvent.KEYCODE_DPAD_RIGHT, false); break;
            case Key.DOWN: if (box) this.box.press(KeyEvent.KEYCODE_DPAD_DOWN); else arrow(KeyEvent.KEYCODE_DPAD_DOWN, false); break;
            case Key.DELETE:
                if (box) this.box.press(KeyEvent.KEYCODE_DEL); else { place.typed(SystemClock.uptimeMillis()); press(KeyEvent.KEYCODE_DEL); if (tool == null) kept = null; }
                wordBar.rubbed(again);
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

    private boolean rubbed;

    /** A panel's backspace. */
    void delete(boolean again) {
        // Held to rub out the sheet, it stops there and never runs on into his text.
        if (!again) rubbed = write != null && write.rubOut();
        if (!rubbed) onKey(Key.DELETE, again);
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

    boolean frozen() { return SystemClock.uptimeMillis() < quietUntil; }

    private void answered(long asked) {
        long now = SystemClock.uptimeMillis();
        if (now - asked > 1900) quietUntil = now + 3000;
    }

    private void enter() {
        if (tool == Tool.TRANSLATE && translate != null ? translate.enter() : tool == null && lastBar != null && lastBar.hold()) return;
        if (boxEnter != null) { boxEnter.run(); return; }
        fieldEnter();
    }

    /** His own text box's Enter. */
    void fieldEnter() {
        InputConnection ic = getCurrentInputConnection();
        EditorInfo info = getCurrentInputEditorInfo();
        if (ic == null || info == null) return;
        typed();
        int action = Field.enterAction(info.imeOptions);
        boolean newLine = (info.imeOptions & EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0;
        if (!newLine && info.actionLabel != null && info.actionId != 0) ic.performEditorAction(info.actionId);
        else if (action != EditorInfo.IME_ACTION_NONE) ic.performEditorAction(action);
        // A new line goes in as text: some chat apps send the message on an enter key press.
        else if (Field.multiLine(info.inputType)) ic.commitText("\n", 1);
        else press(KeyEvent.KEYCODE_ENTER);
        updateCaps();
    }

    void updateCaps() {
        if (view != null && view.sliding()) return;         // the cursor is on its way; asked once it is there
        words();
        InputConnection ic = getCurrentInputConnection();
        EditorInfo info = getCurrentInputEditorInfo();
        if (box != null) {
            view.shift.auto(prefs.on(Prefs.CAPS, true) && box.wantsCapital());
            view.invalidate();
            return;
        }
        if (view == null || ic == null || info == null) return;
        boolean wants = prefs.on(Prefs.CAPS, true) && Field.isText(info) && (info.inputType & (InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS
                | InputType.TYPE_TEXT_FLAG_CAP_WORDS | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES)) != 0;
        if (wants && frozen()) return;
        long asked = SystemClock.uptimeMillis();
        view.shift.auto(wants && ic.getCursorCapsMode(info.inputType) != 0);
        answered(asked);
        view.invalidate();
    }

    // ---- the three words ----

    /** Shows or hides their row for the box he is in, and has it look again at the word he is typing. */
    private void words() {
        if (wordBar == null || board == null) return;
        boolean on = prefs.on(Prefs.WORDS, true) && (box != null ? box.words : Field.words(type()));
        board.showWords(on);
        if (on) wordBar.soon(); else wordBar.clear();
    }

    /** A tap on a word goes behind what he wrote by hand before it, as every key does. */
    void pick(String word, Word at) { behindWords(() -> { wordBar.pick(word, at); updateCaps(); }, false, false); }

    /** Where the cursor stands in the keyboard's own box; -1 = he is in his own text box. */
    int boxCursor() { return box == null ? -1 : box.getSelectionStart(); }

    void forgot() { wordBar.fresh(); }

    /** The text the words are about; null = none now: nothing to suggest for, or something is selected. */
    WordBar.Spot spot() {
        if (tool != null && box == null) return null;
        if (box != null) return box.words ? box : null;
        if (!Field.words(type()) || !cursorKnown || selStart != selEnd || getCurrentInputConnection() == null || frozen()) return null;
        return field;
    }

    private final WordBar.Spot field = new WordBar.Spot() {
        @Override public String before(int length) { return near(true, length); }
        @Override public String after(int length) { return near(false, length); }
        private String near(boolean before, int length) {
            InputConnection ic = getCurrentInputConnection();
            CharSequence c = ic == null ? null : ArrowKeyboardService.this.near(ic, before, length);
            return c == null ? null : c.toString();
        }
        @Override public boolean swap(String old, String next, int on) { return ArrowKeyboardService.this.swap(old, next, on); }
    };

    /** May Space put a slip right here? */
    boolean corrects() { return prefs.on(Prefs.CORRECT, true) && (box != null ? box.words : Field.sentences(type())); }

    /** A private browser tab asks keyboards to remember nothing. */
    boolean forgets() {
        EditorInfo i = getCurrentInputEditorInfo();
        return i != null && (i.imeOptions & EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING) != 0;
    }

    // ---- the cursor, along the space bar ----

    /** Where it is going; null = not sliding, or this box only knows key presses. */
    private Slide slide;
    private Place.Mark slideAt;
    private boolean slideKeys;
    /** The keyboard's own box it goes along in; null = his text box. Settled when it starts: a translation can land meanwhile. */
    private Box slideBox;

    @Override public void onSlide(boolean on) {
        slide = null;
        slideBox = null;
        slideAt = null;
        slideKeys = false;
        if (!on) { updateCaps(); return; }
        wordBar.away();
        if (words.busy() || frozen()) return;               // a word he wrote is still on its way in: the cursor is not his yet
        slideAt = place.mark();
        if (box != null && !(translate != null && translate.idle())) { slideBox = box; slide = box.slide(); return; }
        InputConnection ic = getCurrentInputConnection();
        EditorInfo info = getCurrentInputEditorInfo();
        if (ic == null) return;
        slideKeys = !cursorKnown || !Field.isText(info) || Field.web(info.inputType);
        if (!slideKeys) slide = around(ic);
        if (slide == null && !frozen()) slideKeys = true;           // the app's numbers don't add up: arrow presses then
    }

    /** His text around the cursor. Asked in one go where Android can: letters still on their way in can't shift it. */
    private Slide around(InputConnection ic) {
        String before, chosen, after;
        int from = selStart;
        if (Build.VERSION.SDK_INT >= 31) {
            long asked = SystemClock.uptimeMillis();
            SurroundingText t = ic.getSurroundingText(2000, 2000, 0);
            answered(asked);
            if (t == null) return null;
            String s = t.getText().toString();
            int a = Math.min(t.getSelectionStart(), t.getSelectionEnd()), b = Math.max(t.getSelectionStart(), t.getSelectionEnd());
            if (a < 0 || b > s.length()) return null;
            before = s.substring(0, a);
            chosen = s.substring(a, b);
            after = s.substring(b);
            if (t.getOffset() >= 0) from = t.getOffset() + a;
        } else {
            CharSequence b = near(ic, true, 2000), a = near(ic, false, 2000), c = "";
            if (b == null || a == null) return null;
            if (selStart != selEnd) {
                long asked = SystemClock.uptimeMillis();
                c = ic.getSelectedText(0);
                answered(asked);
            }
            if (b == null || a == null || c == null) return null;
            before = b.toString();
            chosen = c.toString();
            after = a.toString();
        }
        return from < before.length() ? null : new Slide(before, chosen, after, from, Field.rightToLeft(before, chosen + after));
    }

    @Override public void onSlide(int letters) {
        if (slide == null && !slideKeys || slideAt == null || !place.still(slideAt)) return;
        place.typed(SystemClock.uptimeMillis());            // an app that starts its box anew right after this only answers it
        if (slideKeys) {
            for (int i = 0; i < Math.min(20, Math.abs(letters)) && !frozen(); i++) if (!atEdge(letters < 0)) arrow(letters < 0 ? KeyEvent.KEYCODE_DPAD_LEFT : KeyEvent.KEYCODE_DPAD_RIGHT, letters < 0);
            return;
        }
        int to = slide.step(letters);
        InputConnection ic = getCurrentInputConnection();
        if (slideBox != null) { if (slideBox == box) box.setSelection(Math.max(0, Math.min(box.length(), to))); }
        else if (ic != null) ic.setSelection(to, to);
    }

    /** Nothing left on that side of a web box: another press could jump to the next box of the page or the app around it. */
    private boolean atEdge(boolean left) {
        EditorInfo info = getCurrentInputEditorInfo();
        InputConnection ic = getCurrentInputConnection();
        if (ic == null || !cursorKnown || info == null || !Field.web(info.inputType) || selStart != selEnd) return false;
        CharSequence a = near(ic, true, 1000), b = near(ic, false, 1000);
        if (a == null || b == null) return false;
        // Looks empty: in a browser that can be a terminal, which wants the presses; in an app's own page they would leave the box.
        if (a.length() + b.length() == 0) return !Field.browser(info.packageName);
        return (left != Field.rightToLeft(a, b) ? a : b).length() == 0;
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
        Rect r = new Rect();
        board.place(r);
        int[] b = new int[2];
        board.getLocationOnScreen(b);
        r.offset(b[0], b[1]);
        out.println("KEYBOARD " + r.top + " " + r.width() + "x" + r.height() + (view.secret() ? " SECRET" : ""));
        out.println("WORDS " + (wordBar == null ? "" : wordBar.state()) + (board.sizing() ? "\tSIZING" : ""));
        out.println("CARD " + r.left + " " + r.top + " " + r.right + " " + r.bottom + "\tTOOL " + tool);
        Board.dump(board, out);
        if (!board.showsKeys()) return;
        for (Key k : view.keys()) out.println("KEY\t" + k.code + "\t" + k.text + "\t"
                + Math.round(at[0] + (k.left + k.right) / 2) + "\t" + Math.round(at[1] + (k.top + k.bottom) / 2));
    }
}
