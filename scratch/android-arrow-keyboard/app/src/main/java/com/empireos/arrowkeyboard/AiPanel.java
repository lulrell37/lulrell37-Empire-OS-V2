package com.empireos.arrowkeyboard;

import android.content.Context;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** The AI tools: pick one, read what came back, then put it in the text box. Nothing in his text changes until he taps Replace. */
final class AiPanel {
    /** What he is working on: the words he selected, or everything in the box. */
    static final class Source {
        final String text;
        final boolean selected;
        Source(String text, boolean selected) { this.text = text; this.selected = selected; }
    }

    private final ArrowKeyboardService k;
    private final Context c;
    private final Prefs prefs;
    private final Ai ai;

    AiPanel(ArrowKeyboardService k, Context c, Prefs prefs, Ai ai) { this.k = k; this.c = c; this.prefs = prefs; this.ai = ai; }

    View menu() {
        if (prefs.key().isEmpty()) return Panel.with(Ui.scroll(c, Ui.column(c,
                Panel.note(c, "The AI tools run on your own Empire OS server. Connect it once, with the same key the Empire OS app uses, and they work everywhere you type."),
                Ui.margin(Ui.size(Ui.button(c, "Connect the AI", true, v -> k.setup()), -1, 44), 8))), Panel.bottom(k, c));
        LinearLayout l = Ui.column(c, row(Ai.Job.GRAMMAR, Ai.Job.COMPOSE), Panel.note(c, "Writing style"),
                row(Ai.Job.PROFESSIONAL, Ai.Job.CASUAL, Ai.Job.POLITE), row(Ai.Job.SOCIAL, Ai.Job.EMOJI, Ai.Job.SUMMARY), row(Ai.Job.SHORTER, Ai.Job.LONGER));
        TextView hint = Ui.text(c, "Works on what you select, or all of it", 12, Ui.MUTED);
        hint.setGravity(Gravity.CENTER);
        return Panel.with(Ui.scroll(c, l), Panel.bottom(k, c, Ui.grow(hint, false)));
    }

    private LinearLayout row(Ai.Job... jobs) {
        LinearLayout r = Ui.row(c);
        for (Ai.Job j : jobs) {
            TextView b = Ui.button(c, j.label, j == Ai.Job.GRAMMAR || j == Ai.Job.COMPOSE, v -> pick(j));
            b.setPadding(Ui.px(c, 4), 0, Ui.px(c, 4), 0);
            r.addView(Ui.margin(Ui.grow(b, false), 3));
        }
        return Ui.size(r, -1, 48);
    }

    private void pick(Ai.Job j) {
        if (j == Ai.Job.COMPOSE) { k.compose(""); return; }
        Source s = k.source();
        if (s == null) k.say("This app isn't answering right now. Try again in a moment.");
        else if (s.text.trim().isEmpty()) k.say("Type something first, then pick a tool.");
        else if (s.text.length() > Ai.MOST) k.say("That is too much text at once. Select a part of it.");
        else run(j, s, s.text);
    }

    /** `s` = null: new text (Write it for me). */
    void run(Ai.Job j, Source s, String text) {
        TextView t = Ui.text(c, "Working on it…", 16, Ui.MUTED);
        t.setGravity(Gravity.CENTER);
        k.board().setPanel(Panel.with(t, Ui.row(c, button("Stop", false, v -> back()))));
        Kept now = k.keep(new Kept(j, s, text, false).after(k.kept()));
        ai.run(prefs.server(), prefs.key(), j, text, (out, wrong) -> {
            now.out = out;
            now.wrong = wrong;
            show(now);
        });
    }

    private void show(Kept w) { k.board().setPanel(w.out == null ? failed(w.job, w.source, w.text, w.wrong) : done(w.job, w.source, w.text, w.out)); }

    /** The phone was turned: back to where he was. A request that was on its way is not sent again without him. */
    void again(Kept w) {
        if (w.typing) { k.keep(w); k.compose(w.text); return; }
        if (w.out == null && w.wrong == null) w.wrong = "the phone was turned before the answer came";
        show(k.keep(w));
    }

    private void back() {
        ai.stop();
        k.keep(null);
        k.board().setPanel(menu());
    }

    private View failed(Ai.Job j, Source s, String text, String wrong) {
        return Panel.with(Ui.scroll(c, Panel.note(c, "It didn't work: " + wrong + ". Your text is unchanged.")),
                Ui.row(c, button("Back", false, v -> back()), button("Try again", true, v -> run(j, s, text))));
    }

    private View done(Ai.Job j, Source s, String text, String out) {
        TextView t = Ui.text(c, out, 16, Ui.TEXT);
        t.setPadding(Ui.px(c, 14), Ui.px(c, 10), Ui.px(c, 14), Ui.px(c, 10));
        ScrollView all = Ui.scroll(c, t);
        return Panel.with(all, Ui.row(c, button("Back", false, v -> back()), button("Again", false, v -> run(j, s, text)),
                button("Copy", false, v -> { k.copy(out); k.say("Copied."); }),
                button(s == null ? "Insert" : "Replace", true, v -> {
                    if (s == null) k.put(out);
                    else if (!k.replace(s, out)) { k.say("The text changed since. Tap Copy and paste it where you want it."); return; }
                    k.close();
                })));
    }

    private TextView button(String s, boolean gold, View.OnClickListener tap) {
        TextView b = Ui.button(c, s, gold, tap);
        b.setPadding(0, 0, 0, 0);
        return Ui.margin(Ui.grow(b, false), 2);
    }
}
