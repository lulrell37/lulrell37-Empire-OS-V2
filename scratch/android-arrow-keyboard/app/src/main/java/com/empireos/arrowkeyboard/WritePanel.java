package com.empireos.arrowkeyboard;

import android.content.Context;
import android.view.View;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.List;

/** Handwriting: write with the pen or a finger, stop for a moment, and it is typed. Other readings of it are a tap away. */
final class WritePanel {
    private final ArrowKeyboardService k;
    private final Context c;
    private final Prefs prefs;
    private final Handwriting ink;
    private LinearLayout choices;
    private Handwriting.Sheet sheet;
    /** What this panel typed last and is still right before the cursor: what another reading takes the place of. */
    private String last = "";
    private int turn;

    WritePanel(ArrowKeyboardService k, Context c, Prefs prefs, Handwriting ink) { this.k = k; this.c = c; this.prefs = prefs; this.ink = ink; }

    private String language() { return prefs.get(Prefs.WRITE, "en-US"); }

    void open() {
        k.board().setPanel(Panel.with(Panel.note(c, "One moment…"), Panel.bottom(k, c)));
        ink.ready(language(), yes -> { if (k.isOpen(Tool.WRITE)) { if (yes) show(); else ask(null); } });
    }

    private void ask(String wrong) {
        k.board().setPanel(Panel.with(Ui.scroll(c, Ui.column(c, Panel.note(c, (wrong == null ? "" : "The download didn't work: " + wrong + ". ")
                        + "Handwriting is read on your phone, not on the internet. It needs one download first."),
                Ui.margin(Ui.size(Ui.button(c, "Download " + Lang.name(language()) + ", about 20 MB", true, v -> {
                    k.board().setPanel(Panel.with(Panel.note(c, "Downloading " + Lang.name(language()) + "…"), bottom()));
                    ink.download(language(), bad -> { if (k.isOpen(Tool.WRITE)) { if (bad == null) show(); else ask(bad); } });
                }), -1, 44), 8))), bottom()));
    }

    private void show() {
        last = "";
        choices = Ui.row(c);
        sheet = new Handwriting.Sheet(c, true, this::read);
        sheet.setContentDescription("Writing area");
        sheet.setBackground(Ui.round(c, Ui.CARD, 10));
        HorizontalScrollView s = Ui.sideways(c, choices);
        hint("Write here with your pen or finger");
        k.board().setPanel(Panel.with(Ui.column(c, Ui.size(s, -1, 38), Ui.margin(Ui.grow(sheet, true), 4)), bottom()));
    }

    private void hint(String s) {
        choices.removeAllViews();
        choices.addView(Panel.note(c, s));
    }

    private LinearLayout bottom() {
        TextView space = Ui.button(c, "Space", false, v -> { done(); k.onText(" "); });
        TextView lang = Ui.button(c, language().split("-")[0].toUpperCase(java.util.Locale.ROOT), false, v ->
                k.board().setPanel(Panel.with(Panel.languages(k, c, Handwriting.languages(), language(), code -> { prefs.set(Prefs.WRITE, code); open(); }), Panel.bottom(k, c))));
        lang.setContentDescription("Handwriting language");
        View enter = Ui.size(Ui.icon(c, R.drawable.ic_enter, "Enter", v -> { done(); k.onKey(Key.ENTER, false); }), 48, -1);
        return Panel.bottom(k, c, Ui.size(Ui.margin(lang, 2), 56, 38), Ui.margin(Ui.grow(space, false), 2), enter);
    }

    /** The next piece starts fresh. */
    void done() { last = ""; if (choices != null) choices.removeAllViews(); }

    private void read() {
        if (sheet.empty()) return;
        int w = sheet.getWidth(), h = sheet.getHeight(), mine = ++turn;
        String before = k.before(20);
        ink.read(language(), sheet.take(), w, h, before, all -> {
            if (mine != turn && all.isEmpty() || !k.isOpen(Tool.WRITE)) return;
            if (all.isEmpty()) { hint("Couldn't read that. Try again"); return; }
            last = Handwriting.joined(k.before(20), all.get(0).trim());
            k.put(last);
            offer(all);
        });
    }

    private void offer(List<String> all) {
        choices.removeAllViews();
        for (int i = 0; i < all.size(); i++) {
            String s = all.get(i).trim();
            TextView b = Ui.button(c, s, false, v -> {
                String next = (last.startsWith(" ") ? " " : "") + s;
                if (!last.isEmpty() && k.swap(last, next)) last = next;
                else done();
            });
            b.setContentDescription("Reading " + (i + 1));
            b.setMinHeight(Ui.px(c, 32));
            choices.addView(Ui.margin(b, 3));
        }
    }
}
