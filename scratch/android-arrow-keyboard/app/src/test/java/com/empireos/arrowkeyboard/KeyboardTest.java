package com.empireos.arrowkeyboard;

import static org.junit.Assert.*;

import android.text.InputType;
import android.view.inputmethod.EditorInfo;

import org.junit.Test;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class KeyboardTest {
    private static final int[] PAGES = {Layouts.LETTERS, Layouts.SYMBOLS, Layouts.SYMBOLS2, Layouts.NUMBER, Layouts.PHONE};

    private static List<Key> page(int p) { return Layouts.build(p, Layouts.PLAIN, 1080, 10, 115, 126); }

    @Test public void everyPageHasArrowsBackspaceEnterSpaceAndGlobe() {
        for (int p : PAGES) {
            Set<Integer> codes = new HashSet<>();
            boolean space = false;
            for (Key k : page(p)) { codes.add(k.code); space |= k.text.equals(" "); }
            for (int c : new int[]{Key.LEFT, Key.RIGHT, Key.UP, Key.DOWN, Key.DELETE, Key.ENTER, Key.GLOBE})
                assertTrue("page " + p + " code " + c, codes.contains(c));
            assertTrue(space);
        }
    }

    @Test public void lettersPageIsFullQwerty() {
        StringBuilder s = new StringBuilder();
        for (Key k : page(Layouts.LETTERS)) if (k.code == Key.TEXT) s.append(k.text);
        assertEquals("1234567890qwertyuiopasdfghjklzxcvbnm, .", s.toString());
    }

    /** Every printable ASCII character can be typed, by a tap or a long press. */
    @Test public void everyAsciiCharacterCanBeTyped() {
        Set<String> can = new HashSet<>();
        for (int p : PAGES) for (Key k : page(p)) {
            if (k.code == Key.TEXT) { can.add(k.text); can.add(k.text.toUpperCase()); }
            for (String m : k.more) can.add(m);
        }
        for (char c = 32; c < 127; c++) assertTrue("missing " + c, can.contains(String.valueOf(c)));
    }

    @Test public void keysFillTheWidthWithoutOverlapAndHeightNeverChanges() {
        for (int p : PAGES) {
            List<Key> keys = page(p);
            float bottom = 0;
            for (Key a : keys) {
                assertTrue(a.left >= -0.01 && a.right <= 1080.01 && a.right > a.left);
                bottom = Math.max(bottom, a.bottom);
                for (Key b : keys) if (a != b) assertFalse(p + a.text + b.text,
                        a.left < b.right - 0.01 && b.left < a.right - 0.01 && a.top < b.bottom - 0.01 && b.top < a.bottom - 0.01);
            }
            assertEquals(Layouts.height(10, 115, 126) - 10, bottom, 0.01);
        }
    }

    @Test public void aTapInTheMarginGoesToTheNearestKey() {
        List<Key> keys = page(Layouts.LETTERS);
        Key a = null;
        for (Key k : keys) if (k.text.equals("a")) a = k;
        assertSame(a, Layouts.at(keys, 0, (a.top + a.bottom) / 2));
        for (Key k : keys) assertSame(k, Layouts.at(keys, (k.left + k.right) / 2, (k.top + k.bottom) / 2));
        assertNull(Layouts.at(new java.util.ArrayList<>(), 1, 1));
    }

    @Test public void shiftOnceThenBackToSmall() {
        Shift s = new Shift();
        s.down(); s.up(1000);
        assertTrue(s.upper());
        s.keyDown(); s.typed();
        assertFalse(s.upper());
    }

    @Test public void doubleTapLocksAndOneTapUnlocks() {
        Shift s = new Shift();
        s.down(); s.up(1000); s.down(); s.up(1200);
        assertEquals(Shift.LOCK, s.state);
        s.typed(); s.auto(false);
        assertEquals(Shift.LOCK, s.state);
        s.down(); s.up(5000);
        assertEquals(Shift.OFF, s.state);
    }

    @Test public void lockWorksFromAnAutomaticCapital() {
        Shift s = new Shift();
        s.auto(true);
        s.down(); s.up(1000);
        assertFalse(s.upper());
        s.down(); s.up(1200);
        assertEquals(Shift.LOCK, s.state);
    }

    @Test public void slowTapsAndTapsWithALetterBetweenNeverLock() {
        Shift s = new Shift();
        s.down(); s.up(1000); s.down(); s.up(2000);
        assertEquals(Shift.OFF, s.state);
        s.down(); s.up(3000); s.typed(); s.down(); s.up(3100);
        assertEquals(Shift.ON, s.state);
    }

    @Test public void heldShiftGivesCapitalsUntilLetGo() {
        Shift s = new Shift();
        s.down();
        s.keyDown(); assertTrue(s.upper()); s.typed();
        s.keyDown(); assertTrue(s.upper()); s.typed();
        assertTrue(s.up(1000));
        assertFalse(s.upper());
        s.down();
        assertFalse(s.up(5000));
    }

    @Test public void automaticCapitalNeverOverridesHisShift() {
        Shift s = new Shift();
        s.down(); s.up(1000);
        s.auto(false);
        assertTrue(s.upper());
        s.reset(); s.auto(true); assertTrue(s.upper()); s.auto(false); assertFalse(s.upper());
    }

    @Test public void fieldKinds() {
        int text = InputType.TYPE_CLASS_TEXT;
        assertEquals(Layouts.NUMBER, Field.page(InputType.TYPE_CLASS_NUMBER));
        assertEquals(Layouts.PHONE, Field.page(InputType.TYPE_CLASS_PHONE));
        assertEquals(Layouts.LETTERS, Field.page(InputType.TYPE_NULL));
        assertEquals(Layouts.EMAIL, Field.kind(text | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS));
        assertEquals(Layouts.URL, Field.kind(text | InputType.TYPE_TEXT_VARIATION_URI));
        // The same variation number means something else outside text fields.
        assertEquals(Layouts.PLAIN, Field.kind(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_TEXT_VARIATION_URI));
        assertTrue(Field.secret(text | InputType.TYPE_TEXT_VARIATION_PASSWORD));
        assertTrue(Field.secret(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD));
        assertFalse(Field.secret(text));
        assertTrue(Field.web(text | InputType.TYPE_TEXT_VARIATION_WEB_EDIT_TEXT));
        assertTrue(Field.web(text | InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD));
        assertFalse(Field.web(text));
        assertFalse(Field.web(text | InputType.TYPE_TEXT_VARIATION_PASSWORD));
        assertTrue(Field.multiLine(text | InputType.TYPE_TEXT_FLAG_MULTI_LINE));
        assertFalse(Field.multiLine(text));
    }

    @Test public void arrowsAreHeldBackOnlyWhereTheyWouldLeaveTheField() {
        int web = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_WEB_EDIT_TEXT, plain = InputType.TYPE_CLASS_TEXT;
        assertFalse(Field.leaves(web, "com.android.chrome", true));
        assertFalse(Field.leaves(web, "com.sec.android.app.sbrowser", true));
        assertTrue(Field.leaves(web, "com.some.app", true));
        assertTrue(Field.leaves(web, "com.android", true));
        assertTrue(Field.leaves(web, null, true));
        assertFalse(Field.leaves(web, "com.some.app", false));
        assertTrue(Field.leaves(plain, "com.android.chrome", true));      // the address bar
        assertFalse(Field.leaves(plain, "com.android.chrome", false));    // Right takes the suggested address
        for (int box : new int[]{InputType.TYPE_CLASS_NUMBER, InputType.TYPE_CLASS_PHONE}) {     // web number boxes
            assertFalse(Field.leaves(box, "com.android.chrome", true));
            assertFalse(Field.leaves(box, "com.android.chrome", false));
            assertTrue(Field.leaves(box, "com.some.app", true));
        }
        assertTrue(Field.leaves(plain, "com.some.app", true));
        int shown = plain | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD, terminal = shown | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS;
        for (int t : new int[]{terminal, terminal | InputType.TYPE_TEXT_FLAG_MULTI_LINE}) {
            assertTrue(Field.pretend(t, "  ", ""));
            assertTrue(Field.pretend(t, "", ""));
            assertFalse(Field.pretend(t, "someone", ""));                  // a login box marked the same way
            assertFalse(Field.pretend(t, "", " a"));
            assertTrue(Field.leaves(t, "com.some.app", true));
        }
        assertTrue(Field.pretend(web, "", ""));
        assertFalse(Field.pretend(web, " ", ""));
        for (int t : new int[]{plain, shown, plain | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS, InputType.TYPE_CLASS_NUMBER})
            assertFalse(Field.pretend(t, "", ""));
        assertTrue(Field.leaves(plain, "com.some.app", false));
    }

    @Test public void onlyAFieldThatAsksForNothingIsATerminal() {
        EditorInfo i = new EditorInfo();
        assertFalse(Field.isText(null));
        assertFalse(Field.isText(i));
        i.inputType = InputType.TYPE_TEXT_VARIATION_PERSON_NAME | InputType.TYPE_TEXT_FLAG_CAP_WORDS;
        assertTrue(Field.isText(i));
        i.inputType = InputType.TYPE_CLASS_NUMBER;
        assertTrue(Field.isText(i));
    }

    @Test public void theFirstLetterOfTheLineSaysWhichWayItRuns() {
        for (String c : new String[]{"\u05d0", "\u0627"}) {
            for (String t : new String[]{c, c + " ", c + ".", "1. " + c, c + " abc", "\uD83D\uDE00" + c, "abc\n" + c, "\uDE00" + c})
                assertTrue(t, Field.rightToLeft(t, ""));
            assertTrue(Field.rightToLeft("", c + " abc"));
            for (String t : new String[]{"", " ", "12.", "call " + c, c + "\n", c + "\nabc"}) assertFalse(t, Field.rightToLeft(t, ""));
            assertFalse(Field.rightToLeft("", "\n" + c));             // the next line doesn't count
            assertFalse(Field.rightToLeft("abc", c));
            assertFalse(Field.rightToLeft(null, c));                  // the app didn't answer
            assertFalse(Field.rightToLeft(c, null));
        }
    }

    @Test public void enterIsANewLineUnlessTheFieldHasItsOwnButton() {
        assertEquals(EditorInfo.IME_ACTION_SEND, Field.enterAction(EditorInfo.IME_ACTION_SEND));
        assertEquals(EditorInfo.IME_ACTION_NONE, Field.enterAction(EditorInfo.IME_ACTION_SEND | EditorInfo.IME_FLAG_NO_ENTER_ACTION));
        assertEquals(EditorInfo.IME_ACTION_NONE, Field.enterAction(EditorInfo.IME_ACTION_UNSPECIFIED));
    }
}
