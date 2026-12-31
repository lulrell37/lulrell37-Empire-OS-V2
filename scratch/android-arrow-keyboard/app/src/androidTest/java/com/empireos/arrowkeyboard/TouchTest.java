package com.empireos.arrowkeyboard;

import static org.junit.Assert.*;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.MotionEvent;
import android.widget.FrameLayout;

import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;

/** Real multi-finger touches on the keyboard: what adb's one-finger taps can't do. */
public class TouchTest implements KeyboardView.Listener {
    private final Instrumentation ins = InstrumentationRegistry.getInstrumentation();
    private final StringBuilder out = new StringBuilder();
    private Activity activity;
    private KeyboardView v;
    private final float[][] at = new float[10][];
    private int down;
    private long start;
    /** Finger times, 40 ms apart however slow the machine is. */
    private long clock = SystemClock.uptimeMillis();

    private boolean nextBox;        // a code screen: every digit moves on to a new field

    @Override public void onText(String t) {
        out.append(t);
        if (nextBox) v.show(Layouts.NUMBER, Layouts.PLAIN, R.drawable.ic_enter, false, true);
    }

    private boolean sentenceStart;  // the field wants a capital

    @Override public void onKey(int c, boolean again) {
        if (c == Key.SHIFT) { v.shift.auto(sentenceStart); return; }
        out.append('<').append(c).append('>');
        if (c == Key.SYMBOLS) v.setPage(Layouts.SYMBOLS);
        if (c == Key.LETTERS) v.setPage(Layouts.LETTERS);
    }

    @Before public void open() {
        activity = ins.startActivitySync(new Intent(ins.getTargetContext(), SetupActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        ins.runOnMainSync(() -> {
            v = new KeyboardView(activity, this);
            activity.addContentView(v, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
            v.show(Layouts.LETTERS, Layouts.PLAIN, R.drawable.ic_enter, false, true);
        });
        ins.waitForIdleSync();
    }

    @After public void close() { ins.runOnMainSync(activity::finish); }

    private Key key(Object k) {
        for (Key x : v.keys()) if (k instanceof Integer ? x.code == (Integer) k : x.code == Key.TEXT && x.text.equals(k)) return x;
        throw new AssertionError("no key " + k);
    }

    private void send(int action, int finger) {
        int n = 0, idx = 0;
        MotionEvent.PointerProperties[] pp = new MotionEvent.PointerProperties[10];
        MotionEvent.PointerCoords[] pc = new MotionEvent.PointerCoords[10];
        for (int i = 0; i < 10; i++) if (at[i] != null) {
            if (i == finger) idx = n;
            pp[n] = new MotionEvent.PointerProperties();
            pp[n].id = i;
            pc[n] = new MotionEvent.PointerCoords();
            pc[n].x = at[i][0];
            pc[n].y = at[i][1];
            n++;
        }
        long now = clock += 40;
        MotionEvent e = MotionEvent.obtain(start, now, action | idx << MotionEvent.ACTION_POINTER_INDEX_SHIFT, n, pp, pc, 0, 0, 1, 1, 0, 0, android.view.InputDevice.SOURCE_TOUCHSCREEN, 0);
        ins.runOnMainSync(() -> (board == null ? v : board).dispatchTouchEvent(e));
    }

    private void down(int f, Object k) {
        Key x = key(k);
        at[f] = new float[]{(x.left + x.right) / 2, (x.top + x.bottom) / 2};
        if (down++ == 0) { start = clock; send(MotionEvent.ACTION_DOWN, f); }
        else send(MotionEvent.ACTION_POINTER_DOWN, f);
    }

    private void slide(int f, float dx, float dy) {
        at[f][0] += dx;
        at[f][1] += dy;
        send(MotionEvent.ACTION_MOVE, f);
    }

    private void up(int f) {
        send(--down == 0 ? MotionEvent.ACTION_UP : MotionEvent.ACTION_POINTER_UP, f);
        at[f] = null;
    }

    private void tap(Object k) { down(0, k); up(0); }

    private float width() { Key a = key("a"); return a.right - a.left; }

    private void typed(String s) { assertEquals(s, out.toString()); }

    @Test public void twoThumbsKeepTheOrderHeHitTheKeys() {
        down(0, "t"); down(1, "h"); up(0); down(0, "e"); up(1); up(0);
        typed("the");
        out.setLength(0);
        down(0, "o"); down(1, "n"); up(1); up(0);
        typed("on");
    }

    @Test public void threeFingersAtOnce() {
        down(0, "a"); down(1, "b"); down(2, "c"); up(1); up(0); up(2);
        typed("abc");
    }

    @Test public void shiftHeldWithOneThumbGivesCapitals() {
        down(0, Key.SHIFT); down(1, "a"); up(1); down(1, "b"); up(1); up(0); tap("c");
        typed("ABc");
    }

    /** To the numbers screen, where the arrows are. */
    private void numbers() { tap(Key.SYMBOLS); out.setLength(0); }

    @Test public void shiftHeldWithBackspaceIsNotLeftOn() {
        down(0, Key.SHIFT); down(1, Key.DELETE); up(1); up(0); tap("b");
        typed("<2>b");
    }

    @Test public void shiftHeldWithEnterIsNotLeftOnAndKeepsTheNextCapital() {
        down(0, Key.SHIFT); down(1, Key.ENTER); up(1); up(0); tap("a");
        sentenceStart = true;
        down(0, Key.SHIFT); down(1, Key.ENTER); up(1); up(0); tap("b");
        typed("<3>a<3>B");
    }

    @Test public void shiftLetGoBeforeTheLetterStillCounts() {
        down(0, Key.SHIFT); down(1, "a"); up(0); up(1); tap("b");
        typed("Ab");
    }

    @Test public void shiftTapThenTwoFastLettersCapitalisesOnlyTheFirst() {
        tap(Key.SHIFT); down(0, "t"); down(1, "h"); up(0); up(1);
        typed("Th");
    }

    @Test public void doubleTapLocks() {
        tap(Key.SHIFT); tap(Key.SHIFT); tap("a"); tap("b"); tap("1"); tap(Key.SHIFT); tap("c");
        typed("AB1c");
    }

    @Test public void doubleTapLocksOnABusyPhone() {
        tap(Key.SHIFT); SystemClock.sleep(600); tap(Key.SHIFT); tap("a"); tap("b");     // handled late, tapped fast
        typed("AB");
    }

    @Test public void twoSlowTapsAreNotALock() {
        tap(Key.SHIFT); clock += 900; tap(Key.SHIFT); tap("a");
        typed("a");
    }

    @Test public void longPressTypesTheSymbolThenSlidesToAnAccent() {
        down(0, "q"); SystemClock.sleep(900); up(0);
        down(0, "e"); SystemClock.sleep(900); slide(0, width() * 1.0f, 0); up(0);
        typed("%é");
        out.setLength(0);
        tap(Key.SHIFT); down(0, "e"); SystemClock.sleep(900); slide(0, width() * 2, 0); up(0);
        typed("È");
    }

    @Test public void longPressAtTheRightEdgeStaysOnScreen() {
        down(0, "o"); SystemClock.sleep(900); up(0);
        down(0, "o"); SystemClock.sleep(900); slide(0, -width(), 0); up(0);
        down(0, "p"); SystemClock.sleep(900); up(0);
        down(0, "."); SystemClock.sleep(900); up(0);
        typed("{ó}?");
    }

    @Test public void slidingDownOutOfALongPressTypesNothing() {
        down(0, "e"); SystemClock.sleep(900); slide(0, 0, 3 * (key("e").bottom - key("e").top)); up(0);
        typed("");
    }

    @Test public void aFingerThatDriftsALittleStillTypesItsKey() {
        down(0, "g"); slide(0, width() * .55f, 0); up(0);
        typed("g");
    }

    @Test public void aFingerThatSlidesToTheNextKeyTypesThatOne() {
        down(0, "g"); slide(0, width(), 0); up(0);
        typed("h");
    }

    @Test public void heldArrowRepeatsAndStopsTheMomentItIsLetGo() {
        numbers();
        down(0, Key.LEFT); SystemClock.sleep(1000); up(0);
        int n = out.length();
        assertTrue(out.toString(), n >= 5 * 3 && out.toString().replace("<8>", "").isEmpty());
        SystemClock.sleep(400);
        assertEquals(n, out.length());
    }

    @Test public void aQuickArrowTapMovesExactlyOnce() {
        numbers();
        tap(Key.LEFT); tap(Key.UP); tap(Key.DOWN); tap(Key.RIGHT); SystemClock.sleep(600);
        typed("<8><9><10><11>");
    }

    @Test public void repeatStopsWhenTheFingerSlidesOffOrAnotherLands() {
        numbers();
        down(0, Key.LEFT); slide(0, 0, 400); SystemClock.sleep(700); up(0);
        typed("<8>");
        out.setLength(0);
        down(0, Key.DELETE); down(1, "@"); up(1); SystemClock.sleep(700); up(0);
        typed("<2>@");
    }

    @Test public void repeatStopsWhenTheKeyboardGoesAway() {
        numbers();
        down(0, Key.LEFT);
        ins.runOnMainSync(v::cancelAll);
        SystemClock.sleep(700);
        up(0);
        typed("<8>");
    }

    @Test public void aCancelledTouchTypesNothing() {
        down(0, "a"); send(MotionEvent.ACTION_CANCEL, 0); down = 0; at[0] = null;
        SystemClock.sleep(600);
        typed("");
        down(0, Key.SHIFT); send(MotionEvent.ACTION_CANCEL, 0); down = 0; at[0] = null;
        tap("a");
        typed("a");
    }

    @Test public void noDigitIsLostWhenEachOneMovesToTheNextBox() {
        nextBox = true;
        ins.runOnMainSync(() -> v.show(Layouts.NUMBER, Layouts.PLAIN, R.drawable.ic_enter, false, true));
        down(0, "4"); down(1, "8"); up(0); down(0, "2"); up(1); up(0); down(1, "9"); up(1);
        typed("4829");
    }

    @Test public void aHeldBackspaceStopsWhenTheFieldChanges() {
        down(0, Key.DELETE);
        ins.runOnMainSync(() -> v.show(Layouts.LETTERS, Layouts.PLAIN, R.drawable.ic_enter, false, true));
        SystemClock.sleep(700); up(0);
        typed("<2>");
    }

    @Test public void theSameKindOfFieldAgainLeavesPageAndShiftAlone() {
        tap(Key.SYMBOLS);
        ins.runOnMainSync(() -> v.show(Layouts.LETTERS, Layouts.PLAIN, R.drawable.ic_send, false, false));
        tap("@"); tap(Key.LETTERS); tap(Key.SHIFT);
        ins.runOnMainSync(() -> v.show(Layouts.LETTERS, Layouts.PLAIN, R.drawable.ic_enter, false, false));
        tap("a");
        typed("<6>@<5>A");
    }

    @Test public void splitKeyboardTypesOnBothSidesAndBothSpaceBars() {
        ins.runOnMainSync(() -> v.split(v.getWidth() * .2f));
        tap("t"); tap(" "); tap("y");
        Key second = null;
        for (Key k : v.keys()) if (k.text.equals(" ")) second = k;
        at[0] = new float[]{(second.left + second.right) / 2, (second.top + second.bottom) / 2};
        down = 1; start = clock; send(MotionEvent.ACTION_DOWN, 0); up(0);
        down(0, "g"); down(1, "h"); up(0); up(1);
        typed("t y gh");
    }

    @Test public void slidingOffEnterOrAPageKeyChangesNothing() {
        down(0, Key.ENTER); slide(0, -400, -300); up(0);
        down(0, Key.SYMBOLS); slide(0, 300, -300); up(0);
        typed("");
    }

    @Test public void pagesSwitchWhileTypingFast() {
        tap(Key.SYMBOLS); down(0, "@"); down(1, Key.LETTERS); up(0); up(1); tap("a");
        typed("<6>@<5>a");
    }

    private int slid;
    @Override public void onSlide(int letters) { slid += letters; out.append('~'); }
    private void slidOnly(String rest) { assertEquals(rest, out.toString().replace("~", "")); }

    @Test public void heldSpaceMovesTheCursorAndTypesNothing() {
        down(0, " "); clock += 300;
        for (int i = 0; i < 10; i++) slide(0, 20, 0);
        int right = slid;
        for (int i = 0; i < 20; i++) slide(0, -20, 0);
        up(0);
        slidOnly("");
        assertTrue("" + right, right >= 6);
        assertTrue("" + slid, slid <= right - 12);
    }

    @Test public void aTapOnSpaceIsASpaceAlsoWhenItDriftsOrIsHeld() {
        tap(" ");
        down(0, " "); slide(0, 30, 10); up(0);
        down(0, " "); SystemClock.sleep(900); up(0);
        down(0, " "); clock += 250; slide(0, 13 * v.getResources().getDisplayMetrics().density, 2); up(0);          // a slow thumb rolls
        down(0, " "); clock += 250; at[0][0] += 200; up(0);                         // the last touch lands somewhere else
        typed("     ");
    }

    @Test public void spaceNeverTurnsIntoTheKeysBesideIt() {
        down(0, " "); slide(0, width() * 3, 0); up(0);
        slidOnly("");
        assertTrue(slid > 0);
    }

    @Test public void anotherFingerEndsTheSlide() {
        down(0, " "); clock += 300; slide(0, 60, 0);
        down(1, "a"); int n = slid; slide(0, 200, 0); up(1); slide(0, -300, 0); up(0); tap("b"); tap(" ");
        slidOnly("ab ");
        assertEquals(n, slid);
    }

    @Test public void fastTypingAroundSpaceKeepsItsOrder() {
        down(0, "a"); down(1, " "); up(0); down(0, "b"); up(1); up(0);
        typed("a b");
    }

    @Test public void aSlideEndsWhenTheKeyboardGoesOrTheFieldChanges() {
        down(0, " "); clock += 300; slide(0, 60, 0); int n = slid;
        ins.runOnMainSync(() -> v.show(Layouts.LETTERS, Layouts.PLAIN, R.drawable.ic_enter, false, true));
        slide(0, 200, 0); up(0);
        assertEquals(n, slid);
        slidOnly("");
        down(0, " "); clock += 300; slide(0, 60, 0); n = slid;
        ins.runOnMainSync(v::cancelAll);
        slide(0, 200, 0); up(0);
        assertEquals(n, slid);
    }

    @Test public void theNumberPadsSpaceSlidesToo() {
        ins.runOnMainSync(() -> v.show(Layouts.NUMBER, Layouts.PLAIN, R.drawable.ic_enter, false, true));
        down(0, " "); clock += 300; slide(0, -100, 0); up(0);
        slidOnly("");
        assertTrue("" + slid, slid < 0);
    }

    private Board board;

    /** Two thumbs in a list of buttons (emoji): each tap that puts something in has its own knock; a finger that scrolls has none. */
    @Test public void everyTapInAListKnocksAlsoWithTwoThumbs() {
        int[] taps = {0};
        android.view.View[] two = new android.view.View[2];
        ins.runOnMainSync(() -> {
            ((android.view.ViewGroup) v.getParent()).removeView(v);
            Board b = new Board(activity, new Prefs(activity), v, x -> { }, () -> { });
            android.widget.LinearLayout col = Ui.column(activity);
            for (int i = 0; i < 30; i++) {
                android.widget.LinearLayout r = Ui.row(activity);
                for (int j = 0; j < 4; j++) r.addView(Ui.grow(Ui.icon(activity, R.drawable.ic_enter, "x", w -> taps[0]++), false));
                col.addView(Ui.size(r, -1, 44));
                if (i == 1) { two[0] = r.getChildAt(0); two[1] = r.getChildAt(3); }
            }
            b.setPanel(Ui.scroll(activity, col));
            activity.setContentView(b);
            board = b;
        });
        ins.waitForIdleSync();
        SystemClock.sleep(300);
        Buzz.on = true;
        float[][] on = new float[2][];
        for (int i = 0; i < 2; i++) {
            android.graphics.Rect in = new android.graphics.Rect(0, 0, two[i].getWidth(), two[i].getHeight());
            board.offsetDescendantRectToMyCoords(two[i], in);
            on[i] = new float[]{in.exactCenterX(), in.exactCenterY()};
        }
        int was = Buzz.asked;
        for (int lastUp = 0; lastUp < 2; lastUp++) {         // either thumb can leave first
            touch(0, on[0][0], on[0][1]); touch(1, on[1][0], on[1][1]); up(1 - lastUp); up(lastUp);
        }
        SystemClock.sleep(300);
        assertEquals("taps", 4, taps[0]);
        assertEquals("knocks", 4, Buzz.asked - was);
        float dp = board.getResources().getDisplayMetrics().density;
        touch(0, on[0][0], on[0][1]); for (int i = 0; i < 3; i++) slide(0, 6 * dp, 0); up(0);              // a thumb that rolls, still on it
        SystemClock.sleep(300);
        assertEquals("a rolling tap", 5, taps[0]);
        assertEquals("a rolling tap's knock", 5, Buzz.asked - was);
        touch(0, on[0][0], on[0][1]); slide(0, on[1][0] - on[0][0], 0); up(0);                             // away to another one: nothing goes in
        SystemClock.sleep(300);
        assertEquals("slid off", 5, taps[0]);
        assertEquals("slid off, no knock", 5, Buzz.asked - was);
        touch(0, on[0][0], on[0][1]); for (int i = 0; i < 8; i++) slide(0, 0, -25); up(0);
        SystemClock.sleep(300);
        assertEquals("a scroll puts nothing in", 5, taps[0]);
        assertEquals("a scroll does not knock", 5, Buzz.asked - was);
    }

    private void touch(int f, float x, float y) {
        at[f] = new float[]{x, y};
        if (down++ == 0) { start = clock; send(MotionEvent.ACTION_DOWN, f); } else send(MotionEvent.ACTION_POINTER_DOWN, f);
    }
}
