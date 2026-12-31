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

    private static List<Key> page(int p) { return Layouts.build(p, Layouts.PLAIN, 1080, 650, 10, 0); }
    private static List<Key> split(int p) { return Layouts.build(p, Layouts.PLAIN, 1080, 650, 10, 216); }

    /** Handwriting: Enter waits for the word, and never sends a message a word is missing from. */
    @Test public void enterAfterAWrittenWord() {
        StringBuilder out = new StringBuilder();
        After a = new After();
        After.Item[] w = new After.Item[3];
        Runnable nothing = () -> { }, word = () -> w[0] = a.begin(), enter = () -> out.append("x");
        a.run(nothing, () -> out.append("1"), true, 0);             // nothing on the sheet: at once
        assertEquals("1", out.toString());
        a.run(word, () -> out.append("2"), true, 0);
        assertEquals("not before the word", "1", out.toString());
        a.end(w[0], true);
        assertEquals("12", out.toString());
        a.run(word, enter, true, 0);
        a.end(w[0], false);                                         // couldn't be read
        a.run(() -> a.end(a.begin(), false), enter, true, 0);       // the reader failed at once
        w[1] = a.begin();
        a.run(word, enter, true, 0);                                // two words, the first one missing
        a.end(w[1], false);
        a.end(w[0], true);
        assertEquals("12", out.toString());
        a.run(nothing, () -> out.append("3"), true, 0);             // he saw that, and taps it again
        a.run(word, () -> out.append("a"), false, 0);               // letters and Enter typed behind the word, all in order
        a.run(nothing, () -> out.append("b"), false, 0);
        a.run(nothing, () -> out.append("4"), true, 0);
        a.end(w[0], true);
        assertEquals("123ab4", out.toString());
        a.run(word, () -> out.append("c"), false, 0);               // letters he typed are never lost, only Enter waits for him
        a.run(nothing, enter, true, 0);
        a.end(w[0], false);
        assertEquals("123ab4c", out.toString());
        assertFalse(a.busy());
    }

    /** "yes", a comma, "no" in quick succession: the comma stays between them, and a "no" that can't be read doesn't undo it. */
    @Test public void aKeyBetweenTwoWrittenWordsStaysThere() {
        StringBuilder out = new StringBuilder();
        After a = new After();
        After.Item yes = a.begin();
        a.run(() -> { }, () -> out.append(","), false, 50);
        a.run(() -> { }, () -> out.append("!"), true, 60);
        assertTrue(a.keyBetween(yes, 100));                               // the next stroke came later: another word
        assertFalse(a.keyBetween(yes, 40));                               // it was made before the key and only arrived late: the same word
        After.Item no = a.begin();
        assertFalse("its second stroke belongs to it", a.keyBetween(no, 100));
        out.append("yes");
        a.end(yes, true);
        assertEquals("yes,!", out.toString());
        a.end(no, false);
        assertEquals("yes,!", out.toString());
        assertFalse(a.busy());
    }

    /** What was begun in one text box never goes into another, and a chat that empties its box after Send is not another box. */
    @Test public void slowThingsOnlyGoInTheBoxTheyWereBegunIn() {
        Place p = new Place();
        p.started(false, 0);
        Place.Mark m = p.mark();
        assertTrue(p.still(m));
        p.started(false, 1000);
        assertFalse("another box", p.still(m));
        m = p.mark();
        p.started(true, 2000);
        assertFalse("another box on a web page, which calls it the same one", p.still(m));
        m = p.mark();
        p.typed(3000);                                              // the word before it goes in, and the app starts anew
        p.started(true, 3100);
        assertTrue("the app starts anew after each word", p.still(m));
        p.started(true, 4000);
        assertFalse("another box after that: the word that went in before is no excuse", p.still(m));
        p.typed(6000);                                              // Send, and he writes on at once
        m = p.mark();
        p.started(true, 6000 + Place.ANSWER_MS - 1);
        assertTrue("the app's answer to Send", p.still(m));
        p.started(true, 6000 + Place.ANSWER_MS);
        assertFalse("too late to be that", p.still(m));
        p.typed(9000);
        m = p.mark();
        p.started(false, 9001);
        assertFalse("another box right after a key", p.still(m));
    }

    /** The reader never answers: the time limit does, and its late answer is ignored. */
    @Test public void keysNeverWaitForEver() {
        StringBuilder out = new StringBuilder();
        After a = new After();
        After.Item w = a.begin();
        java.util.function.Consumer<Boolean> answer = After.once(good -> a.end(w, good));
        a.run(() -> { }, () -> out.append("d"), false, 0);
        answer.accept(false);
        answer.accept(true);
        assertEquals("d", out.toString());
        assertFalse(a.busy());
    }

    /** He wants them behind the numbers key, not on top and not with the letters. */
    @Test public void arrowsAreOnTheNumberScreensOnlyRightOverTheSpaceBar() {
        int[] arrows = {Key.LEFT, Key.UP, Key.DOWN, Key.RIGHT};
        for (int p : PAGES) for (List<Key> keys : List.of(page(p), split(p))) {
            Set<Integer> codes = new HashSet<>();
            for (Key k : keys) codes.add(k.code);
            for (int a : arrows) assertEquals("page " + p, p != Layouts.LETTERS, codes.contains(a));
            float rowOfSpace = 0;
            for (Key k : keys) if (k.text.equals(" ")) rowOfSpace = k.top;
            for (Key k : keys) if (k.isArrow()) {
                assertEquals(rowOfSpace, k.bottom, 0.01);
                assertTrue("never the top row", k.top > 300);
            }
        }
    }

    @Test public void everyPageHasBackspaceEnterSpaceAndGlobe() {
        for (int p : PAGES) {
            Set<Integer> codes = new HashSet<>();
            boolean space = false;
            for (Key k : page(p)) { codes.add(k.code); space |= k.text.equals(" "); }
            for (int c : new int[]{Key.DELETE, Key.ENTER, Key.GLOBE})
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
        for (int p : PAGES) for (List<Key> keys : List.of(page(p), split(p))) {
            float bottom = 0;
            for (Key a : keys) {
                assertTrue(a.left >= -0.01 && a.right <= 1080.01 && a.right > a.left);
                bottom = Math.max(bottom, a.bottom);
                for (Key b : keys) if (a != b) assertFalse(p + a.text + b.text,
                        a.left < b.right - 0.01 && b.left < a.right - 0.01 && a.top < b.bottom - 0.01 && b.top < a.bottom - 0.01);
            }
            assertEquals(640, bottom, 0.01);
        }
    }

    @Test public void splitKeepsEveryKeyAndLeavesTheMiddleEmpty() {
        for (int p : new int[]{Layouts.LETTERS, Layouts.SYMBOLS, Layouts.SYMBOLS2}) {
            StringBuilder a = new StringBuilder(), b = new StringBuilder();
            for (Key k : page(p)) if (!k.text.equals(" ")) a.append(k.text).append(k.code);
            int spaces = 0;
            for (Key k : split(p)) {
                if (k.text.equals(" ")) spaces++; else b.append(k.text).append(k.code);
                assertFalse(k.text, k.left < 540 && k.right > 540);
            }
            assertEquals(a.toString(), b.toString());
            assertEquals("a space bar for each thumb", 2, spaces);
        }
        assertEquals("number pads stay whole", page(Layouts.NUMBER).size(), split(Layouts.NUMBER).size());
        assertEquals(page(Layouts.PHONE).get(1).left, split(Layouts.PHONE).get(1).left, 0);
    }

    private static Emojis emojis() throws Exception {
        try (java.io.BufferedReader in = java.nio.file.Files.newBufferedReader(java.nio.file.Paths.get("src/main/assets/emoji.txt"))) {
            return Emojis.read(in, e -> !e.equals("\uD83E\uDEE0"));
        }
    }

    @Test public void emojiComeInNineKindsAndOnesThePhoneCannotDrawAreLeftOut() throws Exception {
        Emojis e = emojis();
        assertEquals(9, e.groups.size());
        int n = 0, toned = 0;
        for (List<Emojis.One> g : e.groups) for (Emojis.One o : g) {
            n++;
            assertNotEquals("\uD83E\uDEE0", o.emoji);
            if (o.tones.length > 0) { toned++; assertEquals(5, o.tones.length); }
        }
        assertTrue(n > 1800 && toned > 250);
    }

    @Test public void emojiSearch() throws Exception {
        Emojis e = emojis();
        assertEquals("\uD83C\uDF2E", e.find("taco").get(0));
        assertTrue(e.find("lol").contains("\uD83D\uDE02"));
        assertEquals("\uD83D\uDC4D", e.find("Thumbs up").get(0));
        assertTrue(e.find("united st").contains("\uD83C\uDDFA\uD83C\uDDF8"));
        assertTrue(e.find("").isEmpty() && e.find("  ").isEmpty() && e.find("zzzzq").isEmpty());
        assertTrue(e.find("a").size() <= 60);
    }

    @Test public void lastUsedEmojiFirstAndOnce() {
        assertEquals("a", Emojis.recent("", "a", 3));
        assertEquals("b a", Emojis.recent("a", "b", 3));
        assertEquals("a b", Emojis.recent("b a", "a", 3));
        assertEquals("d a b", Emojis.recent("a b c", "d", 3));
    }

    private static Clips.Clip clip(String t, boolean pinned) { return new Clips.Clip(t, null, null, pinned); }

    @Test public void clipboardKeepsFortyAndEveryPinnedOne() {
        List<Clips.Clip> l = new java.util.ArrayList<>();
        Clips.add(l, clip("keep", true));
        for (int i = 0; i < 60; i++) Clips.add(l, clip("n" + i, false));
        assertEquals(Clips.MOST, l.size());
        assertEquals("n59", l.get(0).text);
        assertEquals("keep", l.get(l.size() - 1).text);
        Clips.add(l, clip("keep", false));                          // copied again: moves up, still pinned, not twice
        assertEquals("keep", l.get(0).text);
        assertTrue(l.get(0).pinned);
        assertEquals(Clips.MOST, l.size());
        List<Clips.Clip> all = new java.util.ArrayList<>();
        for (int i = 0; i < 45; i++) Clips.add(all, clip("p" + i, true));
        assertEquals("nothing pinned is ever dropped", 45, all.size());
        assertEquals("what was just copied is kept too", 1, Clips.add(all, clip("new", false)).size() + all.size() - 45);
    }

    @Test public void clipboardIsReadBackAsItWasSaved() throws Exception {
        List<Clips.Clip> l = List.of(clip("a \"quote\"\n\uD83D\uDE00", true), new Clips.Clip(null, "123.png", "image/png", false));
        List<Clips.Clip> b = Clips.parse(Clips.write(l));
        assertEquals(l.get(0).text, b.get(0).text);
        assertTrue(b.get(0).pinned && !b.get(0).picture());
        assertTrue(b.get(1).picture() && b.get(1).text == null && b.get(1).mime.equals("image/png"));
    }

    @Test public void aiAnswersAreReadAndErrorsAreNot() throws Exception {
        assertEquals("Hi.", Ai.claude("    {\"content\":[{\"type\":\"text\",\"text\":\"Hi.\"}]}"));
        for (String bad : new String[]{"  {\"type\":\"error\",\"error\":{\"message\":\"no\"}}", "{\"content\":[]}", "{\"content\":[{\"text\":\"  \"}]}"})
            try { Ai.claude(bad); fail(bad); } catch (Ai.Refused e) { assertFalse(e.key); }
        assertEquals("Yo", Ai.grok("{\"choices\":[{\"message\":{\"content\":\"Yo\"}}]}"));
        try { Ai.grok("{\"error\":\"x\"}"); fail(); } catch (Ai.Refused e) { assertFalse(e.key); }
        assertEquals("a\nb", Ai.clean(" <text>\na\nb\n</text> "));
        assertEquals("the <text> tag", Ai.clean("the <text> tag"));
    }

    @Test public void theKeyOnlyEverGoesOutOverHttps() {
        assertEquals("https://a-b.replit.app", Ai.address(" https://a-b.replit.app/ "));
        assertEquals("https://a-b.replit.app", Ai.address("a-b.replit.app"));
        assertNull(Ai.address("http://a-b.replit.app"));
        assertNull(Ai.address("http://127.0.0.1.evil.com:80"));
        assertNull(Ai.address("ftp://x"));
        assertNull(Ai.address(""));
        assertEquals("http://127.0.0.1:8099", Ai.address("http://127.0.0.1:8099"));
        assertTrue(Prefs.DEFAULT_SERVER.equals(Ai.address(Prefs.DEFAULT_SERVER)));
    }

    @Test public void writtenWordsGetASpaceOnlyWhereOneBelongs() {
        assertEquals("HI", Handwriting.joined("", "HI"));
        assertEquals(" HI", Handwriting.joined("ok", "HI"));
        assertEquals(" HI", Handwriting.joined("ok.", "HI"));
        assertEquals("HI", Handwriting.joined("ok ", "HI"));
        assertEquals("HI", Handwriting.joined("ok\n", "HI"));
        assertEquals("HI", Handwriting.joined("(", "HI"));
        assertEquals(" \u00a1Hola!", Handwriting.joined("ok", "\u00a1Hola!"));
        assertEquals(", yes", Handwriting.joined("ok", ", yes"));
        assertEquals("\u4f60", Handwriting.joined("\u597d", "\u4f60"));
        assertEquals("", Handwriting.joined("ok", ""));
        int text = InputType.TYPE_CLASS_TEXT, email = text | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, url = text | InputType.TYPE_TEXT_VARIATION_URI;
        assertEquals("com", Handwriting.joined("me@mail.", "com", email));
        assertEquals("smith", Handwriting.joined("john", "smith", email));
        assertEquals("55", Handwriting.joined("12", "55", InputType.TYPE_CLASS_PHONE));
        assertEquals("com", Handwriting.joined("mail.", "com", url));
        assertEquals("a search in the address bar", " pizza", Handwriting.joined("best", "pizza", url));
        assertEquals(" Yes", Handwriting.joined("ok.", "Yes", text));
        assertEquals(List.of("me@mail.com"), Handwriting.fit(List.of("me @ mail . com", "me @mail.com"), email));
        assertEquals(List.of("a b"), Handwriting.fit(List.of("a b"), text));
        assertEquals(List.of("a . b"), Handwriting.fit(List.of("a . b"), text));
        int to = email | InputType.TYPE_TEXT_FLAG_MULTI_LINE;       // a mail's To: a name or an address
        assertEquals(" Smith", Handwriting.joined("John", "Smith", to));
        assertEquals("com", Handwriting.joined("me@mail.", "com", to));
        assertEquals("mail", Handwriting.joined("me@", "mail", to));
        assertEquals(List.of("John Smith", "me@mail.com"), Handwriting.fit(List.of("John Smith", "me @ mail . com"), to));
        assertEquals(" 3:30", Handwriting.joined("12/25", "3:30", InputType.TYPE_CLASS_DATETIME));
    }

    @Test public void onlyWhatChangedIsRetypedAndNoEmojiIsCut() {
        assertEquals(5, ArrowKeyboardService.same("hola amigo", "hola todos"));
        assertEquals(0, ArrowKeyboardService.same("", "x"));
        assertEquals(1, ArrowKeyboardService.same("a\uD83D\uDE00", "a\uD83D\uDE01"));       // same first half, another face
        assertEquals(" new \n", ArrowKeyboardService.edges(" old \n", "new"));
        assertEquals("new", ArrowKeyboardService.edges("old", "new"));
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

    @Test public void theAiOpensAgainWhereItWasOnlyAfterATurn() {
        for (int order = 0; order < 2; order++) {                   // closed by the turn, or by the app just before it
            Kept k = new Kept(Ai.Job.CASUAL, null, "hey", false);
            k.closed("chat", 1000);
            k.turned(1000 + order * 800);
            k.turned(30000);                                        // turned back
            assertTrue(k.opensAgain("chat", 31000));
            assertFalse("another app", k.opensAgain("bank", 31000));
            assertFalse(k.opensAgain(null, 31000));
            assertFalse("long ago", k.opensAgain("chat", 62000));
            k.closed("chat", 31000);
            assertTrue("the app closed it again", k.opensAgain("chat", 31500));
            assertFalse(k.opensAgain("chat", 95000));
        }
        Kept w = new Kept(Ai.Job.COMPOSE, null, "ask b", true);
        w.closed("chat", 1000);
        w.turned(1000);
        w = new Kept(Ai.Job.COMPOSE, null, "ask bob", true).after(w);                                      // opened again, typed on, and closed by the app
        w.closed("chat", 5000);
        assertFalse("nothing before it", new Kept(Ai.Job.COMPOSE, null, "x", true).after(null).opensAgain("chat", 1));
        assertTrue(w.typing && w.text.equals("ask bob") && w.opensAgain("chat", 6000));
        w.started(9000);                                            // the app starts its box again after the turn
        assertTrue(w.opensAgain("chat", 9500));
        w = new Kept(Ai.Job.COMPOSE, null, "ask bob", false).after(w);
        w.started(17000);                                           // another chat, long after it, with the answer still open
        w.closed("chat", 17000);
        assertFalse("another chat", w.opensAgain("chat", 18000));
        w.turned(17500);                                            // or that was the app closing for the next turn
        w.started(18000);
        assertTrue("turned again", w.opensAgain("chat", 19000));
        for (int order = 0; order < 2; order++) {                   // turned back later without opening it: the box starts after the turn, or before it
            Kept b = new Kept(Ai.Job.CASUAL, null, "hey", false);
            b.closed("chat", 1000);
            b.turned(1000);
            if (order == 1) b.started(29500);
            b.turned(30000);
            b.started(31000);
            assertTrue("turned back", b.opensAgain("chat", 32000));
            assertFalse(b.opensAgain("chat", 62000));
            b.started(50000);
            assertFalse("another chat", b.opensAgain("chat", 50500));
            b.turned(55000);
            assertFalse("a turn in the other chat", b.opensAgain("chat", 55500));
        }
        Kept k = new Kept(Ai.Job.CASUAL, null, "hey", false);
        k.turned(1000);                                             // never closed
        assertFalse(k.opensAgain("chat", 1000));
        k.closed("chat", 1000);
        assertFalse("no turn", k.opensAgain("chat", 1500));
        k.turned(9000);
        assertFalse("put away long before the turn", k.opensAgain("chat", 9100));
    }

    // ---- the three words ----

    private static Words words;

    private static Words words() throws Exception {
        if (words == null) try (java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(new java.io.FileInputStream("src/main/assets/words.txt"), "UTF-8"))) { words = Words.read(r); }
        return words;
    }

    private static Words.Found find(String s) throws Exception { return words().find(s, new java.util.HashMap<>()); }

    @Test public void slipsArePutRight() throws Exception {
        String[][] all = {{"tgere", "there"}, {"wjat", "what"}, {"ypur", "your"}, {"abput", "about"}, {"keybosrd", "keyboard"}, {"teh", "the"}, {"Teh", "The"}, {"TEH", "THE"}, {"recieve", "receive"},
                {"dont", "don't"}, {"im", "I'm"}, {"i", "I"}, {"yall", "y'all"}, {"becuase", "because"}, {"inthe", "in the"}, {"monday", "Monday"}, {"tomorow", "tomorrow"}};
        for (String[] a : all) { Words.Found f = find(a[0]); assertEquals(a[0], a[1], f.best.get(0)); assertTrue(a[0], f.sure); }
    }

    @Test public void theFirstWordOfASentenceIsPutRightToo() throws Exception {
        String[] all = "Definately Definitely Tomorrpw Tomorrow Thansk Thanks Yesterdsy Yesterday Honestlt Honestly Remebmer Remember Exaclty Exactly Seriosly Seriously Hsppy Happy Tongiht Tonight Hopfully Hopefully Appreciste Appreciate".split(" ");
        for (int i = 0; i < all.length; i += 2) for (int low = 0; low < 2; low++) {
            Words.Found f = find(low == 0 ? all[i] : all[i].toLowerCase());
            assertEquals(all[i], low == 0 ? all[i + 1] : all[i + 1].toLowerCase(), f.best.get(0));
            assertTrue(all[i] + low, f.sure);
        }
    }

    @Test public void twoWordsRunTogetherNeverBecomeOneWrongOne() throws Exception {
        for (String s : "infact tobe noone letus isaid aslong onmy weare heis inthe ofthe atleast".split(" ")) {
            Words.Found f = find(s);
            assertTrue(s + f.best, !f.sure || f.best.get(0).indexOf(' ') > 0);
        }
        assertEquals("hopefully", find("hopfully").best.get(0));
        // No letter of his is dropped when all of them make two words; a Space that hit the row above it is put right when they don't.
        String[] all = "theman the_man thevan the_van hismall his_mall themall the_mall mybad my_bad thecar the_car isnice is_nice inbthe in_the forbyou for_you wherebis where_is".split(" ");
        for (int i = 0; i < all.length; i += 2) {
            Words.Found f = find(all[i]);
            assertTrue(all[i] + f.best, !f.sure || f.best.get(0).equals(all[i + 1].replace('_', ' ')));
            assertTrue(all[i] + f.best, f.best.contains(all[i + 1].replace('_', ' ')));
        }
        for (String s : "isnice inbthe forbyou youcan inthe forthe forthis towhat dothat withit notall allyour iinteresting".split(" ")) assertTrue(s, find(s).sure);
        for (String s : "theman ishirt ibought todayi amwith amthis".split(" ")) { Words.Found f = find(s); assertFalse(s + f.best, f.sure); }
        assertEquals("the man", find("theman").best.get(0));
        for (String s : "know think look have want need dont".split(" ")) {
            Words.Found f = find("i" + s);
            assertEquals("I " + s.replace("dont", "don't"), f.best.get(0));
            assertTrue(s, f.sure);
        }
    }

    @Test public void realWordsNamesAndSlangAreLeftAlone() throws Exception {
        for (String s : ("hello the I may ill well id its lets were lol lmao bruh gonna finna tryna nah yeah y'all ain't Tarell Burrus Jarvis bitcoin TikTok iphone etsy sooo yesss McDonald iPad SEO colour cancelled shoulda coulda woulda wifey turnt gpt grwm jayden Jayden Aaliyah mya Rae kyla Kaylani jaquan mucho donde vibing tonite matcha glutes innit bby Cortez cortez Latrice Montrell montrell haram noche nahh Dayvon Destinee Brooklynn Gunna"
                + " fuck shit damn duck hoodie signup login wifi ChatGPT asdfgh hmm ugh OK ok a").split(" ")) assertFalse(s, find(s).sure);
    }

    @Test public void newerWordsAndPluralsAreLeftAlone() throws Exception {
        for (String s : ("livestreams iphones iPhones jordans gmails ofc virality esports youtuber elote grindr laggy tmobile vaping vape barista pilates patreon opioids twerk situationship gaslighting"
                + " airbnb hennessy walmart usted momento tiempo Thanos boseman fairytale backstory offseason southside swole thingies thanx lipo kickass imessage graphene hydrogel uploader lifelike"
                + " iphone's instagram's tarell's barista's instagrams snapchats tiktoks tomorrows brunches airpods").split(" ")) assertFalse(s + find(s).best, find(s).sure);
        // The rule for plurals lets no ordinary slip through.
        String[] all = "wass was thinhs things alwaya always peopke people becausr because thigns things somethinf something woulds would becauses because weeknd weekend".split(" ");
        for (int i = 0; i < all.length; i += 2) { assertTrue(all[i], find(all[i]).sure); assertEquals(all[i + 1], find(all[i]).best.get(0)); }
    }

    @Test public void threeWordsNeverHisOwn() throws Exception {
        for (String s : "t th tge hel hello keyb Ab curremt suggwst xqzt tarell mov3 don'".split(" ")) {
            Words.Found f = find(s);
            assertEquals(s + f.best, 3, f.best.size());
            assertFalse(s, f.best.contains(s));
            assertEquals(3, new java.util.HashSet<>(f.best).size());
        }
        assertTrue(find("").best.isEmpty());
        assertTrue(find("abcdefghijklmnopqrstuvwxyzabc").best.isEmpty());
        assertEquals("move", find("mov3").best.get(0));
    }

    @Test public void coarseWordsAreKnownButNotOffered() throws Exception {
        assertTrue(find("fuck").known);
        for (String s : "fuc shi bitc fick".split(" ")) for (String b : find(s).best) assertFalse(b, java.util.Arrays.asList("fuck", "shit", "bitch").contains(b.toLowerCase()));
    }

    @Test public void hisOwnWordsCount() throws Exception {
        java.util.Map<String, String> mine = new java.util.HashMap<>();
        assertTrue(find("tgere").sure);
        mine.put("tgere", "tgere");
        mine.put("zorbix", "Zorbix");
        assertFalse(words().find("tgere", mine).sure);
        assertTrue(words().find("zorb", mine).best.contains("Zorbix"));
    }

    @Test public void aWordIsFoundFastEnoughToTypeWith() throws Exception {
        words();
        long t = System.nanoTime();
        for (int i = 0; i < 200; i++) find(new String[]{"tgere", "suggwstiom", "a", "qxzvbnmkl", "internationl"}[i % 5]);
        assertTrue((System.nanoTime() - t) / 200 < 30_000_000L);
    }

    private static void at(String before, String after, String word, String trail, boolean alone, boolean name) {
        Word w = Word.at(before, after);
        assertEquals(before + "|" + after, word, w.all());
        assertEquals(before + "|" + after, trail, w.trail);
        if (!w.none()) { assertEquals(before + "|" + after + " alone", alone, w.alone); assertEquals(before + "|" + after + " name", name, w.name); }
    }

    @Test public void theWordAtTheCursor() {
        at("one tw", "", "tw", "", true, false);
        at("one tw", "o three", "two", "", true, false);
        at("one ", "two", "two", "", true, false);
        at("one two,", "", "two", ",", true, false);
        at("one two?!", " x", "two", "?!", true, false);
        at("one two ", "", "", "", false, false);
        at("one two....", "", "", "", false, false);
        at("(tw", "", "tw", "", true, false);
        at("\"tw", "", "tw", "", true, false);
        at("don't", "", "don't", "", true, false);
        at("'tis", "", "tis", "", true, false);
        at("my parents'", "", "parents'", "", false, false);
        at("runnin\u2019", "", "runnin\u2019", "", false, false);
        at("said 'teh'", "", "teh", "'", true, false);
        at("said \u2018hello\u2019", "", "hello", "\u2019", true, false);
        at("''", "", "", "", false, false);
        at("one\u00a0tw", "", "tw", "", true, false);
        at("my friend Dion", "", "Dion", "", true, true);
        at("Yes. Dion", "", "Dion", "", true, false);
        at("Yes\nDion", "", "Dion", "", true, false);
        for (String s : new String[]{"@tw", "#tw", "me@tw", "x.tw", "www.tw", "a/tw", "a_tw", "https://tw", "12", "", " ", "\u05e9\u05dc", "\u043f\u0440"}) at(s, "", "", "", false, false);
        at("tw", "@x.com", "", "", false, false);
        at("well-tw", "", "tw", "", false, false);
        at("3pm", "", "3pm", "", false, false);
        at("covid19", "", "covid19", "", false, false);
    }

    @Test public void whichBoxesGetWordsAndWhichAreCorrected() {
        int text = 1, multi = 1 | 0x20000, auto = 1 | 0x8000;
        for (int t : new int[]{text, multi, auto, 1 | 0x40, 1 | 0xa0}) assertTrue("" + t, Field.words(t));           // chat, web page
        for (int t : new int[]{0, 2, 3, 4, 1 | 0x80, 1 | 0x90, 1 | 0xe0, 1 | 0x20, 1 | 0x10, 1 | 0xd0, multi | 0x80000, 2 | 0x10}) assertFalse("" + t, Field.words(t));
        for (int t : new int[]{multi, auto, 1 | 0xa0 | 0x8000}) assertTrue("" + t, Field.sentences(t));
        for (int t : new int[]{text, 1 | 0x60, multi | 0x60, 1 | 0x60 | 0x8000, 1 | 0x70 | 0x8000, 1 | 0xa0, 1 | 0xa0 | 0x20000, auto | 0x80000}) assertFalse("" + t, Field.sentences(t));
    }

    // ---- the cursor along the space bar ----

    @Test public void theCursorFollowsTheFinger() {
        Slide s = new Slide("hello ", "", "there", 6, false);
        assertEquals(7, s.step(1)); assertEquals(5, s.step(-2)); assertEquals(0, s.step(-50)); assertEquals(11, s.step(50)); assertEquals(11, s.step(0));
        s = new Slide("b", "", "\ud83d\ude00c", 101, false);                      // far down a long text; an emoji is one step
        assertEquals(103, s.step(1)); assertEquals(101, s.step(-1)); assertEquals(100, s.step(-1)); assertEquals(100, s.step(-1));
        s = new Slide("ab", "cd", "ef", 2, false); assertEquals(2, s.step(-1)); assertEquals(1, s.step(-1));
        s = new Slide("ab", "cd", "ef", 2, false); assertEquals(4, s.step(1)); assertEquals(5, s.step(1));
        s = new Slide("\u05d0\u05d1", "", "\u05d2", 2, true); assertEquals(1, s.step(1)); assertEquals(3, s.step(-2));
        s = new Slide("", "", "", 0, false); assertEquals(0, s.step(3)); assertEquals(0, s.step(-3));
    }
}
