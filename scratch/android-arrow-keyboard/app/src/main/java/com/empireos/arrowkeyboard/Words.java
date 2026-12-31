package com.empireos.arrowkeyboard;

import java.io.BufferedReader;
import java.io.IOException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Which words he may mean by the letters he typed, on the phone itself: a list of English words in a letter tree, walked with room
 * for slips. A slip costs less the nearer the wrong key is to the right one. Pure Java, tested on the JVM.
 */
final class Words {
    /** The answer for one typed word. */
    static final class Found {
        /** Up to three, best first; never what he typed itself. */
        final List<String> best;
        /** What he typed is a word, or one of his own. */
        final boolean known;
        /** So plainly a slip that Space puts the first one in its place. */
        final boolean sure;
        Found(List<String> best, boolean known, boolean sure) { this.best = best; this.known = known; this.sure = sure; }
    }

    static final Found NOTHING = new Found(Collections.emptyList(), true, false);
    /** Longer than any word he would want help with. */
    static final int LONGEST = 24;

    // What a slip costs. One whole step away on the keyboard is `near`; the score of a word is how common it is less WEIGHT for every point.
    private static final float NEAR = 0.55f, FAR = 1.15f, EXTRA = 0.85f, EXTRA_NEAR = 0.6f, LEFT_OUT = 0.8f, DOUBLE = 0.45f, SWAPPED = 0.6f, IE = 0.35f,
            MARK = 0.12f, FIRST = 0.25f, SPLIT = 1.05f, WEIGHT = 75, MORE = 0.32f, LETTER = 0.02f, FLOOR = 25, GAP = 16, PLURAL = 60;

    // The tree: for each node its letter, the word that ends there (-1 = none), its first child, its next brother, the most common word under it.
    private char[] letter = new char[1 << 19];
    private int[] word = new int[1 << 19], child = new int[1 << 19], next = new int[1 << 19];
    private short[] top = new short[1 << 19];
    private int nodes = 1;
    /** All words in order; the ones with the same plain letters stand together. */
    private String[] form = new String[0];
    private short[] common = new short[0];
    private final Map<String, String> fixes = new HashMap<>();

    static Words read(BufferedReader in) throws IOException {
        Words w = new Words();
        List<String> form = new ArrayList<>(170000);
        short[] common = new short[170000];
        int[] path = new int[64], last = new int[64];          // the node and its newest child at each depth of the word before
        String before = "";
        w.word[0] = -1;
        for (String l; (l = in.readLine()) != null; ) {
            int t = l.indexOf('\t'), fix = l.indexOf('>');
            if (t < 0) {
                if (fix > 0) w.fixes.put(l.substring(0, fix), l.substring(fix + 1));
                continue;
            }
            int n = form.size();
            if (n == common.length) common = Arrays.copyOf(common, n * 2);
            form.add(l.substring(0, t));
            common[n] = Short.parseShort(l.substring(t + 1));
            String key = plain(form.get(n));
            if (key.length() >= 60 || key.equals(before)) continue;
            int same = 0;
            while (same < key.length() && same < before.length() && key.charAt(same) == before.charAt(same)) same++;
            for (int d = same; d < key.length(); d++) {
                int node = w.node(key.charAt(d));
                if (w.child[path[d]] == 0) w.child[path[d]] = node; else w.next[last[d]] = node;
                last[d] = node;
                path[d + 1] = node;
            }
            w.word[path[key.length()]] = n;
            before = key;
        }
        w.form = form.toArray(new String[0]);
        w.common = Arrays.copyOf(common, form.size());
        w.letter = Arrays.copyOf(w.letter, w.nodes);
        w.word = Arrays.copyOf(w.word, w.nodes);
        w.child = Arrays.copyOf(w.child, w.nodes);
        w.next = Arrays.copyOf(w.next, w.nodes);
        w.top = Arrays.copyOf(w.top, w.nodes);
        w.order(0);
        return w;
    }

    private int node(char c) {
        if (nodes == letter.length) {
            letter = Arrays.copyOf(letter, nodes * 2);
            word = Arrays.copyOf(word, nodes * 2);
            child = Arrays.copyOf(child, nodes * 2);
            next = Arrays.copyOf(next, nodes * 2);
            top = Arrays.copyOf(top, nodes * 2);
        }
        letter[nodes] = c;
        word[nodes] = -1;
        return nodes++;
    }

    /** Notes the most common word under every node and puts the best brother first, so the walk finds good words early. */
    private short order(int n) {
        short best = 0;
        if (word[n] >= 0) for (int i = word[n]; i < form.length && (i == word[n] || plain(form[i]).equals(plain(form[word[n]]))); i++) best = (short) Math.max(best, common[i]);
        int sorted = 0;
        for (int c = child[n]; c != 0; ) {
            int after = next[c];
            best = (short) Math.max(best, order(c));
            if (sorted == 0 || top[c] > top[sorted]) { next[c] = sorted; sorted = c; }
            else {
                int at = sorted;
                while (next[at] != 0 && top[next[at]] >= top[c]) at = next[at];
                next[c] = next[at];
                next[at] = c;
            }
            c = after;
        }
        child[n] = sorted;
        return top[n] = best;
    }

    /** Small letters without accents: how words are kept in the tree and compared. */
    static String plain(String s) {
        s = s.toLowerCase(Locale.ROOT).replace('’', '\'');
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) > 127) {
            StringBuilder b = new StringBuilder();
            for (char c : Normalizer.normalize(s, Normalizer.Form.NFD).toCharArray()) if (Character.getType(c) != Character.NON_SPACING_MARK) b.append(c);
            return b.toString();
        }
        return s;
    }

    /** The first form of a word with these plain letters, or -1. */
    private int look(String key) {
        int n = 0;
        for (int i = 0; i < key.length(); i++) {
            int c = child[n];
            while (c != 0 && letter[c] != key.charAt(i)) c = next[c];
            if (c == 0) return -1;
            n = c;
        }
        return word[n];
    }

    boolean known(String typed) { return !typed.isEmpty() && look(plain(typed)) >= 0; }

    /** On the short list of what is always put right (cant, wont, monday), word or not. */
    boolean fixes(String typed) { return fixes.containsKey(plain(typed)); }

    // ---- how far apart two keys are, in key widths ----

    private static final String[] ROWS = {"1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"};
    private static final float[][] STEP = new float[128][128];

    static {
        float[][] at = new float[128][];
        for (int r = 0; r < 4; r++) for (int i = 0; i < ROWS[r].length(); i++) at[ROWS[r].charAt(i)] = new float[]{i + new float[]{0, 0, .5f, 1.5f}[r], r * 1.15f};
        for (int a = 0; a < 128; a++) for (int b = 0; b < 128; b++) {
            float d = at[a] == null || at[b] == null ? 9 : (float) Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]);
            STEP[a][b] = a == b ? 0 : d <= 1.05f ? NEAR : d <= 1.3f ? NEAR + 0.05f : d <= 1.7f ? 0.8f : d <= 2.1f ? 1 : FAR;
        }
    }

    private static float wrong(char typed, char meant) {
        if (typed == meant) return 0;
        if (typed > 127 || meant > 127) return FAR;
        return vowel(typed) && vowel(meant) ? Math.min(0.75f, STEP[typed][meant]) : STEP[typed][meant];
    }

    private static boolean vowel(char c) { return "aeiou".indexOf(c) >= 0; }

    // ---- the walk ----

    /** One search; the tree itself never changes, so searches can run side by side. */
    private final class Walk {
        final String key;
        final int n;
        final float most;
        final float[][] row;
        final char[] path = new char[70];
        final int want;
        final List<int[]> found = new ArrayList<>();            // form, score * 100, cost * 1000 (or -1: the word goes on)
        float worst = -1e9f;
        int steps;

        Walk(String key, int want, float further) {
            this.key = key;
            this.want = want;
            n = key.length();
            most = further + (n <= 1 ? 0.6f : n == 2 ? 0.85f : n == 3 ? 1.15f : n == 4 ? 1.35f : n <= 6 ? 1.75f : 2.3f);
            row = new float[70][n + 1];
            for (int i = 1; i <= n; i++) row[0][i] = row[0][i - 1] + extra(i) + (i == 1 ? FIRST : 0);
        }

        /** Letter i (from 1) should not be there. */
        float extra(int i) {
            char c = key.charAt(i - 1);
            if (c == '\'') return MARK;
            if (i > 1 && key.charAt(i - 2) == c) return DOUBLE;
            boolean slipped = i > 1 && wrong(c, key.charAt(i - 2)) <= NEAR + 0.05f || i < n && wrong(c, key.charAt(i)) <= NEAR + 0.05f;
            return slipped ? EXTRA_NEAR : EXTRA;
        }

        void go(int node, int d, float whole) {
            for (int c = child[node]; c != 0; c = next[c]) {
                char l = letter[c];
                if (d + 1 >= row.length) return;
                float[] now = row[d + 1], was = row[d];
                path[d] = l;
                float out = l == '\'' ? MARK : d > 0 && path[d - 1] == l ? DOUBLE : LEFT_OUT, least;
                least = now[0] = was[0] + out + (d == 0 ? FIRST : 0);
                for (int i = 1; i <= n; i++) {
                    char t = key.charAt(i - 1);
                    float w = wrong(t, l), v = was[i - 1] + (w == 0 ? 0 : w + (d == 0 && i == 1 && w > NEAR + 0.05f ? FIRST : 0));
                    v = Math.min(v, was[i] + out);
                    v = Math.min(v, now[i - 1] + extra(i));
                    if (i > 1 && d > 0 && t == path[d - 1] && key.charAt(i - 2) == l && t != l) v = Math.min(v, row[d - 1][i - 2] + (t == 'i' && l == 'e' || t == 'e' && l == 'i' ? IE : SWAPPED));
                    now[i] = v;
                    if (v < least) least = v;
                }
                float goes = Math.min(whole + LETTER, now[n] + MORE);                  // every letter he typed is used up here: the word may go on
                float can = Math.min(least, goes);
                if (can > most || ++steps > 120000 || top[c] - WEIGHT * can <= worst) continue;
                if (word[c] >= 0) {
                    boolean on = whole + LETTER < now[n];
                    float cost = on ? whole + LETTER : now[n];
                    if (cost <= most) add(word[c], cost, on);
                }
                go(c, d + 1, goes);
            }
        }

        void add(int first, float cost, boolean on) {
            for (int i = first; i < form.length && (i == first || plain(form[i]).equals(plain(form[first]))); i++) {
                if (common[i] < 0 || i > first && form[i].equalsIgnoreCase(form[first])) continue;
                float s = common[i] - WEIGHT * cost;
                if (s <= worst) continue;
                found.add(new int[]{i, Math.round(s * 100), on ? -1 : Math.round(cost * 1000)});
            }
            if (found.size() < want) return;
            found.sort((a, b) -> b[1] - a[1]);
            while (found.size() > want) found.remove(found.size() - 1);
            worst = found.get(want - 1)[1] / 100f;
        }
    }

    /** `mine` = words he kept though they are not on the list, by their plain letters. */
    Found find(String typed, Map<String, String> mine) {
        Found f = find(typed, mine, 0);
        return f.best.size() < 3 && typed.length() > 3 && typed.length() <= LONGEST ? new Found(find(typed, mine, 0.9f).best, f.known, f.sure) : f;        // a wild one: look further
    }

    private Found find(String typed, Map<String, String> mine, float further) {
        if (typed.isEmpty() || typed.length() > LONGEST) return NOTHING;
        String key = plain(typed);
        Set<String> out = new java.util.LinkedHashSet<>();
        String own = mine.get(key), fix = own != null ? null : fixes.get(key);
        boolean known = own != null || look(key) >= 0;
        boolean shout = typed.length() > 1 && typed.equals(typed.toUpperCase(Locale.ROOT)) && !typed.equals(typed.toLowerCase(Locale.ROOT));
        if (fix != null) {
            fix = cased(fix, typed, shout);
            if (!fix.equals(typed)) out.add(fix); else fix = null;
        }
        Walk w = new Walk(key, 12, further);
        w.go(0, 0, 1e6f);
        w.found.sort((a, b) -> b[1] - a[1]);
        List<Object[]> all = new ArrayList<>();                 // the word, its score, its cost (-1: the word goes on)
        for (int[] f : w.found) if (!plain(form[f[0]]).equals(key) || !typed.equals(cased(form[f[0]], typed, shout))) all.add(new Object[]{form[f[0]], f[1] / 100f, f[2] / 1000f});
        for (Map.Entry<String, String> m : mine.entrySet()) if (m.getKey().startsWith(key) && !m.getKey().equals(key))
            all.add(new Object[]{m.getValue(), 110 - WEIGHT * MORE, -1f});
        if (!known) {
            boolean near = false;                               // one word a slip away is likelier than two run together: hopfully
            for (Object[] a : all) near |= (Float) a[2] >= 0 && (Float) a[2] < 0.9f && (Float) a[1] > 0;
            List<Object[]> pairs = new ArrayList<>();
            two(key, pairs);
            for (Object[] p : pairs) if (near && !everyday((Float) p[1])) p[1] = (Float) p[1] - 15;
            all.addAll(pairs);
        }
        all.sort((a, b) -> Float.compare((Float) b[1], (Float) a[1]));
        for (Object[] a : all) if (out.size() < 3) out.add(cased((String) a[0], typed, shout));
        out.remove(typed);
        List<String> best = new ArrayList<>(out);
        boolean plainly = fix != null || !known && !shout && !odd(typed) && !all.isEmpty() && sure(key, Character.isUpperCase(typed.charAt(0)), all);
        return new Found(best, known, plainly && !best.isEmpty());
    }

    /** Capitals in the middle: a name or a code, not a slip. Three of the same letter: sooo. */
    private static boolean odd(String typed) {
        for (int i = 2; i < typed.length(); i++) if (typed.charAt(i) == typed.charAt(i - 1) && typed.charAt(i) == typed.charAt(i - 2)) return true;
        for (int i = 1; i < typed.length(); i++) if (Character.isUpperCase(typed.charAt(i)) || !Character.isLetter(typed.charAt(i)) && typed.charAt(i) != '\'' && typed.charAt(i) != '’') return true;
        return false;
    }

    /** livestreams, iphones, jordans: a word on the list with an s is no slip, though the list hasn't got it. A doubled s is one: wass. */
    private boolean more(String key) {
        int n = key.length() - 1;
        if (n > 2 && key.endsWith("'s") && look(key.substring(0, n - 1)) >= 0) return true;            // the iphone's
        if (n < 4 || key.charAt(n) != 's' || key.charAt(n - 1) == 's') return false;
        int x = look(key.substring(0, n));
        return x >= 0 && Math.abs(common[x]) >= PLURAL && common[x] < 150;                   // woulds, saids: those are slips
    }

    /** Close to one common word and clearly closer than to the next. */
    private boolean sure(String key, boolean capital, List<Object[]> all) {
        Object[] a = all.get(0);
        float cost = (Float) a[2], score = (Float) a[1];
        if (cost < 0 || key.length() < 3 || key.indexOf('\'') >= 0 && cost > 0.3f || more(key)) return false;
        // jayla, Kyla: a name that is not on the list is no slip for one that is.
        if (Character.isUpperCase(((String) a[0]).charAt(0)) && (key.length() < 7 || cost > 0.65f)) return false;
        // Cortez, Latrice: with a capital it can be a name instead of a rare word gone wrong. The first word of a sentence has one too, so
        // only when the word is rare or far off: Tgere, Definately and Thansk are put right.
        float base = score + WEIGHT * cost;
        if (capital && base < 128 && (cost > 0.85f || base < (key.length() < 7 ? 115 : 85))) return false;
        boolean two = ((String) a[0]).indexOf(' ') >= 0;
        if (two || key.length() == 3) {                     // sign up, seo: most of these he means just so
            if (score < (two ? 150 - WEIGHT * SPLIT : 100)) return false;
            if (two) for (Object[] o : all) if (((String) o[0]).indexOf(' ') < 0 && (Float) o[2] >= 0 && (Float) o[2] < 0.95f && (Float) o[1] > score - 40) return false;
        }
        // iknow, todayi: his I or a is no letter too many (asay, goi: it may be, right beside the next one).
        String best = plain((String) a[0]);
        int n = key.length();
        if ((key.charAt(0) == 'i' && key.charAt(1) != 'i' || key.charAt(0) == 'a' && wrong('a', key.charAt(1)) > NEAR + 0.05f) && key.substring(1).equals(best)) return false;
        if (key.charAt(n - 1) == 'i' && key.substring(0, n - 1).equals(best) && wrong('i', key.charAt(n - 2)) > NEAR + 0.05f) return false;
        // theman: "the man" or "them an", both with every letter of his. He says which.
        int ways = 0;
        float close = score - GAP - (best.startsWith("the ") ? 40 : 0);          // not "fort he" for "for the": hardly anyone means that
        if (two) for (Object[] o : all) if ((Float) o[1] > close && plain((String) o[0]).replace(" ", "").equals(key) && ++ways > 1) return false;
        if (!two) for (Object[] o : all) {
            String b = (String) o[0];
            int gap = b.indexOf(' ');
            if (gap > 0 && (Float) o[2] > 0 && everyday((Float) o[1] + (b.startsWith("I ") ? 10 : gap == 1 || gap == b.length() - 2 ? 30 : 0))) return false;
        }
        float limit = key.length() == 3 ? 0.65f : key.length() == 4 ? 0.9f : key.length() <= 6 ? 1.25f : 1.75f;
        if (cost > limit || score < FLOOR) return false;
        for (int i = 1; i < all.size(); i++) {
            String b = (String) all.get(i)[0];
            if (b.equalsIgnoreCase((String) a[0]) || !two && cost < 0.9f && b.indexOf(' ') >= 0) continue;
            // "receive" and "received": the same word further on is no second meaning, when the first is clearly the nearer one.
            float far = (Float) all.get(i)[2];
            if (b.startsWith((String) a[0]) && (far < 0 || far - cost >= 0.3f)) continue;
            return score - (Float) all.get(i)[1] >= GAP;
        }
        return true;
    }

    /** Two words run together, or Space hit on the row above it. */
    private void two(String key, List<Object[]> all) {
        for (int i = 1; i < key.length(); i++) pair(key.substring(0, i), key.substring(i), SPLIT, all);
        int n = all.size();
        float exact = -1e9f;
        for (Object[] a : all) {
            if (n > 1 && ((String) a[0]).startsWith("the ")) a[1] = (Float) a[1] + 40;        // the man, before: them an
            exact = Math.max(exact, (Float) a[1]);
        }
        for (int i = 1; i < key.length() - 1; i++) if ("cvbnm".indexOf(key.charAt(i)) >= 0 && !usual(key.substring(0, i + 1)) && !usual(key.substring(i))) pair(key.substring(0, i), key.substring(i + 1), SPLIT, all);
        // Every letter he typed counts first: theman is "the man", never "the an".
        if (n > 0) for (Object[] a : all.subList(n, all.size())) a[1] = Math.min((Float) a[1], exact - GAP - 1);
    }

    /** The letter belongs to a word there: amwith is no "a with". */
    private boolean usual(String s) {
        int x = look(s);
        return x >= 0 && common[x] >= 90;
    }

    private void pair(String a, String b, float cost, List<Object[]> all) {
        int x = part(a), y = part(b);
        if (x >= 0 && y >= 0) all.add(new Object[]{form[x] + " " + form[y], Math.min(common[x], common[y]) - (a.equals("i") ? 10 : a.length() == 1 || b.length() == 1 ? 30 : 0) - WEIGHT * cost, cost});
    }

    /** In fact, to be: two words so common that running them together is as likely as a slip in one. Not: hop fully. */
    private static boolean everyday(float score) { return score + WEIGHT * SPLIT >= 138; }

    private int part(String s) {
        if (s.length() == 1 && !s.equals("a") && !s.equals("i")) return -1;
        int x = look(s);
        return x < 0 || common[x] < (s.length() == 2 ? 130 : 100) ? -1 : x;
    }

    /** With the capitals he typed: all of them, the first one, or the word's own. */
    private static String cased(String w, String typed, boolean shout) {
        if (shout) return w.toUpperCase(Locale.ROOT);
        return Character.isUpperCase(typed.charAt(0)) ? w.substring(0, 1).toUpperCase(Locale.ROOT) + w.substring(1) : w;
    }
}
