package com.empireos.arrowkeyboard;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** Translate: he types in the bar in his language and the text box fills with the other one as he goes. */
final class TranslateBar {
    private final ArrowKeyboardService k;
    private final Context c;
    private final Prefs prefs;
    private final Translate engine;
    private final Handler later = new Handler(Looper.getMainLooper());
    private final Runnable go = this::translate;
    private Box box;
    /** The translation standing right before the cursor in his text box. */
    private String put = "";
    /** What stood before it. */
    private String before = "";
    private int turn;
    private boolean waiting, endAfter;

    TranslateBar(ArrowKeyboardService k, Context c, Prefs prefs, Translate engine) { this.k = k; this.c = c; this.prefs = prefs; this.engine = engine; }

    private String from() { return prefs.get(Prefs.FROM, "en"); }
    private String to() { return prefs.get(Prefs.TO, "es"); }

    void open() {
        end();
        TextView google = Ui.text(c, "by Google", 11, Ui.MUTED);
        google.setPadding(Ui.px(c, 4), 0, Ui.px(c, 10), 0);
        k.board().setTop(Ui.row(c, Ui.size(Ui.icon(c, R.drawable.ic_close, "Close translate", v -> k.close()), 44, -1),
                Ui.grow(language("From", from(), code -> choose(code, to().equals(code) ? from() : to())), false),
                Ui.size(Ui.icon(c, R.drawable.ic_swap, "Swap languages", v -> choose(to(), from())), 44, -1),
                Ui.grow(language("To", to(), code -> choose(from().equals(code) ? to() : from(), code)), false), google));
        k.board().setPanel(null);
        k.box(null, note("One moment…"));
        engine.missing(from(), to(), need -> { if (k.isOpen(Tool.TRANSLATE)) { if (need.isEmpty()) ready(); else ask(need, null); } });
    }

    private void choose(String from, String to) {
        prefs.set(Prefs.FROM, from);
        prefs.set(Prefs.TO, to);
        open();
    }

    private TextView language(String side, String code, Consumer<String> then) {
        TextView t = Ui.button(c, Lang.name(code), false, v -> k.board().setPanel(Panel.with(
                Panel.languages(k, c, Translate.languages(), code, then), Panel.bottom(k, c))));
        t.setTextColor(Ui.GOLD);
        t.setBackground(Ui.round(c, 0, 8));
        t.setContentDescription(side + " language");
        return t;
    }

    private View note(String s) {
        TextView t = Ui.text(c, s, 14, Ui.MUTED);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    private void ask(List<String> need, String wrong) {
        List<String> names = new ArrayList<>();
        for (String l : need) names.add(Lang.name(l));
        String all = String.join(" and ", names);
        k.box(null, Ui.margin(Ui.button(c, wrong == null ? "Download " + all + ", about " + 30 * need.size() + " MB, once" : "It didn't download. Try again", true, v -> {
            k.box(null, note("Downloading " + all + "…"));
            engine.download(need, bad -> {
                if (!k.isOpen(Tool.TRANSLATE)) return;
                if (bad == null) ready(); else { k.say("The download didn't work: " + bad); ask(need, bad); }
            });
        }), 2));
    }

    private void ready() {
        box = new Box(c, "Type here to translate", s -> { waiting = true; later.removeCallbacks(go); later.postDelayed(go, 250); });
        k.box(box, Ui.margin(Ui.grow(box, false), 2));
    }

    private void translate() {
        if (box == null) return;
        if (k.frozen()) { later.postDelayed(go, 1000); return; }        // his app hangs: when it is back
        int mine = ++turn;
        String text = box.getText().toString();
        engine.translate(from(), to(), text, (said, wrong) -> {
            String out = said;
            if (mine != turn) return;
            waiting = false;
            if (out == null) { k.say("Couldn't translate: " + wrong); endAfter = false; return; }
            // Gone from where it was put: he moved on, or the app changed it. What is there stays.
            if (put.isEmpty()) before = k.before(20);
            out = Handwriting.joined(before, out);
            if (!out.equals(put)) { if (k.swap(put, out)) put = out; else { end(); return; } }
            if (endAfter) end();
        });
    }

    /** Enter with something in the bar finishes that piece; with nothing in it, it is his text box's own Enter. */
    boolean enter() {
        if (box == null || box.length() == 0 && put.isEmpty()) return false;
        if (waiting) endAfter = true; else end();
        return true;
    }

    /** The cursor moved. Not right behind the translation any more means he is done with that piece. */
    void moved() {
        if (put.isEmpty() || k.frozen()) return;
        String b = k.before(put.length());
        if (!b.equals(put)) end();
    }

    /** What is in his text box stays there; the bar is clean for the next piece. */
    void end() {
        turn++;
        later.removeCallbacks(go);
        waiting = endAfter = false;
        put = "";
        if (box != null) box.empty();
        k.updateCaps();
    }

    void close() {
        end();
        box = null;
    }
}
