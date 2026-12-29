package com.empireos.arrowkeyboard;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** A language: its code and the name he reads. */
final class Lang {
    final String code, name;

    Lang(String code) {
        this.code = code;
        Locale l = Locale.forLanguageTag(code);
        String n = l.getDisplayName(Locale.ENGLISH);
        name = n.isEmpty() ? code : n;
    }

    static String name(String code) { return new Lang(code).name; }

    static List<Lang> of(Iterable<String> codes) {
        List<Lang> l = new ArrayList<>();
        for (String c : codes) l.add(new Lang(c));
        l.sort((a, b) -> a.name.compareToIgnoreCase(b.name));
        return l;
    }
}
