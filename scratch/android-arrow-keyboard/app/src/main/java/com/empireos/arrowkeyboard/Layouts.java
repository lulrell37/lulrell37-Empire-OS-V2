package com.empireos.arrowkeyboard;

import java.util.ArrayList;
import java.util.List;

/** The pages of the keyboard and where every key sits. Pure Java, tested on the JVM. */
final class Layouts {
    static final int LETTERS = 0, SYMBOLS = 1, SYMBOLS2 = 2, NUMBER = 3, PHONE = 4;
    /** Field kinds that change the key left of the space bar. */
    static final int PLAIN = 0, EMAIL = 1, URL = 2;

    /** Rows of the letters page. The number and symbol pages fit their arrow row into the same height. */
    static final int ROWS = 5;

    private Layouts() {}

    /** `gap` = the empty middle of the split keyboard, 0 for none. The number and phone pads never split. */
    static List<Key> build(int page, int field, float width, float height, float pad, float gap) {
        List<List<Key>> rows = new ArrayList<>();
        int units = page >= NUMBER ? 4 : 10;
        switch (page) {
            case NUMBER:
                rows.add(pad("1", "2", "3", null));
                rows.add(pad("4", "5", "6", "-"));
                rows.add(pad("7", "8", "9", "."));
                rows.add(pad(",", "0", ":", "/"));
                rows.add(arrows(units));
                rows.add(padBottom());
                break;
            case PHONE:
                rows.add(pad("1", "2", "3", null));
                rows.add(pad("4", "5", "6", "+"));
                rows.add(pad("7", "8", "9", "-"));
                rows.add(pad("*", "0", "#", "."));
                rows.add(arrows(units));
                rows.add(padBottom());
                break;
            case SYMBOLS:
                rows.add(numbers());
                rows.add(chars("+×÷=/_<>[]"));
                rows.add(chars("!@#$%^&*()"));
                rows.add(shiftRow(new Key(Key.SYMBOLS2, "1/2", 1.5f), "-'\":;,?"));
                rows.add(arrows(units));
                rows.add(bottom(Key.LETTERS, "ABC", field));
                break;
            case SYMBOLS2:
                rows.add(numbers());
                rows.add(chars("`~\\|{}€£¥¢"));
                rows.add(chars("°•©®™✓§¶…—"));
                rows.add(shiftRow(new Key(Key.SYMBOLS, "2/2", 1.5f), "¡¿«»±≠≈"));
                rows.add(arrows(units));
                rows.add(bottom(Key.LETTERS, "ABC", field));
                break;
            default:
                rows.add(numbers());
                rows.add(row(k("q", "%"), k("w", "\\"), k("e", "|", "é", "è", "ê", "ë"), k("r", "="),
                        k("t", "["), k("y", "]", "ý", "ÿ"), k("u", "<", "ú", "ù", "û", "ü"),
                        k("i", ">", "í", "ì", "î", "ï"), k("o", "{", "ó", "ò", "ô", "ö", "õ"), k("p", "}")));
                rows.add(row(k("a", "@", "á", "à", "â", "ä", "ã"), k("s", "#", "ß"), k("d", "$"), k("f", "_"),
                        k("g", "&"), k("h", "-"), k("j", "+"), k("k", "("), k("l", ")")));
                List<Key> r = row(new Key(Key.SHIFT, "Shift", 1.5f), k("z", "*"), k("x", "\""), k("c", "'", "ç"),
                        k("v", ":"), k("b", ";"), k("n", "!", "ñ"), k("m", "?"), new Key(Key.DELETE, "Backspace", 1.5f));
                rows.add(r);
                rows.add(bottom(Key.SYMBOLS, "!#1", field));
        }
        List<Key> all = new ArrayList<>();
        float y = pad, h = (height - 2 * pad) / rows.size();
        for (List<Key> row : rows) {
            if (gap > 0 && units == 10) halves(row, width, gap);
            else place(row, units, width);
            for (Key k : row) {
                k.top = y;
                k.bottom = y + h;
            }
            all.addAll(row);
            y += h;
        }
        return all;
    }

    /** The arrow keys: only on the number and symbol pages, right over the space bar. */
    private static List<Key> arrows(int units) {
        float w = units / 4f;
        return row(new Key(Key.LEFT, "Left", w), new Key(Key.UP, "Up", w), new Key(Key.DOWN, "Down", w), new Key(Key.RIGHT, "Right", w));
    }

    /** The key a touch belongs to: gaps and margins go to the nearest key, so no tap is lost. */
    static Key at(List<Key> keys, float x, float y) {
        Key best = null;
        float d = Float.MAX_VALUE;
        for (Key k : keys) {
            float kd = k.distance(x, y);
            if (kd < d) { d = kd; best = k; }
        }
        return best;
    }

    private static void place(List<Key> row, float units, float width) {
        float used = 0;
        for (Key k : row) used += k.weight;
        float unit = width / units, x = (units - used) / 2 * unit;
        for (Key k : row) {
            k.left = x;
            k.right = x += k.weight * unit;
        }
    }

    /** Split: one half of the row at each side, a space bar for each thumb, the gap between them. */
    private static void halves(List<Key> row, float width, float gap) {
        place(row, 10, 10);
        for (int i = 0; i < row.size(); i++) {
            Key k = row.get(i);
            if (!k.text.equals(" ") || k.left >= 5 || k.right <= 5) continue;
            Key second = new Key(k.code, k.text, k.weight, k.more);
            second.left = 5;
            second.right = k.right;
            k.right = 5;
            row.add(++i, second);
        }
        float unit = (width - gap) / 10;
        for (Key k : row) {
            float push = k.left + k.right > 10.01f ? gap : 0;
            k.left = k.left * unit + push;
            k.right = k.right * unit + push;
        }
    }

    private static List<Key> row(Key... keys) {
        List<Key> l = new ArrayList<>();
        for (Key k : keys) l.add(k);
        return l;
    }

    private static Key k(String t, String... more) { return new Key(Key.TEXT, t, 1, more); }

    private static List<Key> chars(String s) {
        List<Key> l = new ArrayList<>();
        for (int i = 0; i < s.length(); i++) l.add(k(s.substring(i, i + 1)));
        return l;
    }

    private static List<Key> numbers() {
        return row(k("1", "½", "¼", "¹"), k("2", "²", "⅔"), k("3", "³", "¾"), k("4"), k("5"),
                k("6"), k("7"), k("8"), k("9"), k("0", "°"));
    }

    private static List<Key> shiftRow(Key first, String s) {
        List<Key> l = chars(s);
        l.add(0, first);
        l.add(new Key(Key.DELETE, "Backspace", 1.5f));
        return l;
    }

    private static List<Key> bottom(int code, String label, int field) {
        Key left = field == EMAIL ? k("@", ",", "_", "-") : field == URL ? k("/", ",", ":", "-") : k(",", "'", "\"", ";", ":");
        return row(new Key(code, label, 1.5f), new Key(Key.GLOBE, "Switch keyboard", 1), left,
                new Key(Key.TEXT, " ", 4), k(".", "?", "!", "-", "…"), new Key(Key.ENTER, "Enter", 1.5f));
    }

    private static List<Key> pad(String a, String b, String c, String d) {
        return row(k(a), k(b), k(c), d == null ? new Key(Key.DELETE, "Backspace", 1) : k(d));
    }

    private static List<Key> padBottom() {
        return row(new Key(Key.LETTERS, "ABC", 1), new Key(Key.GLOBE, "Switch keyboard", 1),
                new Key(Key.TEXT, " ", 1), new Key(Key.ENTER, "Enter", 1));
    }
}
