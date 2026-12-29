package com.empireos.arrowkeyboard;

import java.io.BufferedReader;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.Predicate;

/** Every emoji, its search words and skin tones, from assets/emoji.txt (tools/make-emoji.py makes it). */
final class Emojis {
    static final class One {
        final String emoji;
        final String[] words, tones;

        One(String emoji, String[] words, String[] tones) { this.emoji = emoji; this.words = words; this.tones = tones; }
    }

    final List<List<One>> groups = new ArrayList<>();

    /** `shows` = does this phone have a picture for it? A newer one would come out as an empty box. */
    static Emojis read(BufferedReader in, Predicate<String> shows) throws IOException {
        Emojis e = new Emojis();
        for (String l; (l = in.readLine()) != null; ) {
            if (l.matches("#\\d")) { e.groups.add(new ArrayList<>()); continue; }
            String[] p = l.split("\t");
            if (p.length < 2 || !shows.test(p[0])) continue;
            e.groups.get(e.groups.size() - 1).add(new One(p[0], p[1].split(" "), p.length > 2 ? p[2].split(" ") : new String[0]));
        }
        return e;
    }

    /** Every word he typed has to begin one of the emoji's words; the closest names first. */
    List<String> find(String typed) {
        String[] want = typed.toLowerCase(Locale.ROOT).trim().split("\\s+");
        List<List<String>> by = new ArrayList<>();
        for (int i = 0; i < 6; i++) by.add(new ArrayList<>());
        if (!want[0].isEmpty()) for (List<One> g : groups) for (One o : g) {
            int worst = 0;
            for (String w : want) {
                int at = 99;
                for (int i = 0; i < o.words.length && at == 99; i++) if (o.words[i].startsWith(w)) at = Math.min(i, 2) + (o.words[i].equals(w) ? 0 : 3);
                worst = Math.max(worst, at);
            }
            if (worst < 6) by.get(worst).add(o.emoji);
        }
        List<String> out = new ArrayList<>();
        for (List<String> l : by) out.addAll(l);
        return out.size() > 60 ? out.subList(0, 60) : out;
    }

    /** The last ones he used, newest first. */
    static String recent(String old, String used, int most) {
        StringBuilder s = new StringBuilder(used);
        int n = 1;
        for (String e : old.split(" ")) if (!e.isEmpty() && !e.equals(used) && n++ < most) s.append(' ').append(e);
        return s.toString();
    }
}
