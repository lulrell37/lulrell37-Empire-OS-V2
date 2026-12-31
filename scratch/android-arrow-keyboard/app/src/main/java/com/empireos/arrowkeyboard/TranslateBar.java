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
    private static final int MOST = 5000;
    private int turn, opened;
    /** The bar holds something newer than his text box. */
    private boolean waiting;
    /** Finished pieces whose last translation is still on its way in, in order. */
    private final java.util.ArrayDeque<Piece> last = new java.util.ArrayDeque<>();

    private static final class Piece {
        final String from, to, text;
        final Place.Mark at;
        /** His text box's own Enter, tapped while this was on its way: pressed once it is in. */
        int enters;
        Piece(String from, String to, String text, Place.Mark at) { this.from = from; this.to = to; this.text = text; this.at = at; }
    }

    TranslateBar(ArrowKeyboardService k, Context c, Prefs prefs, Translate engine) { this.k = k; this.c = c; this.prefs = prefs; this.engine = engine; }

    private String from() { return prefs.get(Prefs.FROM, "en"); }
    private String to() { return prefs.get(Prefs.TO, "es"); }

    void open() {
        finish();
        int mine = ++opened;
        box = null;
        TextView google = Ui.text(c, "by Google", 11, Ui.MUTED);
        google.setPadding(Ui.px(c, 4), 0, Ui.px(c, 10), 0);
        k.board().setTop(Ui.row(c, Ui.size(Ui.icon(c, R.drawable.ic_close, "Close translate", v -> k.close()), 44, -1),
                Ui.grow(language("From", from(), code -> choose(code, to().equals(code) ? from() : to())), false),
                Ui.size(Ui.icon(c, R.drawable.ic_swap, "Swap languages", v -> choose(to(), from())), 44, -1),
                Ui.grow(language("To", to(), code -> choose(from().equals(code) ? to() : from(), code)), false), google));
        k.board().setPanel(null);
        k.box(null, note("One moment…"));
        engine.missing(from(), to(), need -> { if (mine == opened) { if (need.isEmpty()) ready(); else ask(need, null); } });
    }

    private void choose(String from, String to) {
        finish();                                   // still in the language he typed it in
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
        int mine = opened;
        List<String> names = new ArrayList<>();
        for (String l : need) names.add(Lang.name(l));
        String all = String.join(" and ", names);
        k.box(null, Ui.margin(Ui.button(c, wrong == null ? "Download " + all + ", about " + 30 * need.size() + " MB, once" : "It didn't download. Try again", true, v -> {
            k.box(null, note("Downloading " + all + "…"));
            engine.download(need, bad -> {
                if (mine != opened) return;
                if (bad == null) ready(); else { k.say("The download didn't work: " + bad); ask(need, bad); }
            });
        }), 2));
    }

    private void ready() {
        box = new Box(c, "Type here to translate", s -> { waiting = true; later.removeCallbacks(go); later.postDelayed(go, 250); });
        box.words = from().equals("en");
        View clear = Ui.size(Ui.icon(c, R.drawable.ic_trash, "Clear what you typed", v -> { if (box != null) box.getText().clear(); k.updateCaps(); }), 44, -1);
        clear.setVisibility(View.GONE);
        box.addTextChangedListener(new android.text.TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int n) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int n) { }
            @Override public void afterTextChanged(android.text.Editable e) { clear.setVisibility(e.length() > 0 ? View.VISIBLE : View.GONE); }
        });
        k.box(box, Ui.row(c, Ui.margin(Ui.grow(box, false), 2), clear, Ui.size(Ui.icon(c, R.drawable.ic_paste, "Paste to translate", v -> paste()), 48, -1)));
    }

    /** Words he copied somewhere else, a message he can't read for one. */
    private void paste() {
        String s = k.copied();
        if (s == null || box == null) return;
        s = s.replaceAll("\\s*[\r\n]+\\s*", " ");              // one line here, and many text boxes change line breaks
        int room = Math.max(0, MOST - box.length());                // Android cuts a one-line box off there without a word
        if (s.length() > room) {
            s = s.substring(0, room > 0 && Character.isHighSurrogate(s.charAt(room - 1)) ? room - 1 : room);
            k.say(s.isEmpty() ? "The bar is full." : "That is long: only the first " + s.length() + " letters went in.");
        }
        box.type(s);
        k.updateCaps();
    }

    private void translate() {
        if (box == null) return;
        if (!last.isEmpty() || k.frozen()) { later.postDelayed(go, k.frozen() ? 1000 : 100); return; }     // his app hangs: when it is back
        int mine = ++turn;
        String text = box.getText().toString();
        engine.translate(from(), to(), text, (out, wrong) -> {
            if (mine != turn) return;
            waiting = out == null || box != null && !box.getText().toString().equals(text);     // or he typed on meanwhile
            if (out == null) k.say("Couldn't translate: " + wrong);
            else if (!into(out)) {
                if (k.frozen()) { waiting = true; later.postDelayed(go, 1000); } else drop();
            }
        });
    }

    /** Puts it where the last version of it stands. False: that is gone, he moved on or the app changed it. What is there stays. */
    private boolean into(String out) {
        if (put.isEmpty()) before = k.before(20);
        out = Handwriting.joined(before, out);
        if (!out.equals(put) && !k.swap(put, out)) return false;
        put = out;
        return true;
    }

    /** Enter with something in the bar finishes that piece; with nothing in it, it is his text box's own Enter. */
    boolean enter() {
        if (box == null || box.length() == 0 && (put.isEmpty() || !last.isEmpty())) return hold();
        finish();
        return true;
    }

    /** Nothing in the bar and nothing on its way out of it: Backspace and the arrows are for his own text box. */
    boolean idle() { return box != null && box.length() == 0 && put.isEmpty() && !waiting && last.isEmpty(); }

    /** His text box's own Enter waits for words still on their way there. False: there are none, press it now. */
    boolean hold() {
        if (last.isEmpty()) return false;
        last.peekLast().enters++;
        return true;
    }

    /** The cursor moved. Not right behind the translation any more means he is done with that piece. */
    void moved() {
        if (put.isEmpty() || k.frozen()) return;
        if (!k.before(put.length()).equals(put) && !k.frozen()) drop();         // no answer from his app is not a no
    }

    /** This piece is done. Words typed a moment ago still get in, also when the bar closes or the language changes; the bar is clean at once. */
    private void finish() {
        later.removeCallbacks(go);
        if (box != null && waiting) {
            turn++;
            last.add(new Piece(from(), to(), box.getText().toString(), k.mark()));
            if (last.size() == 1) next();
        } else if (last.isEmpty()) {
            turn++;
            put = "";
        }
        waiting = false;
        clean();
    }

    private void next() {
        Piece p = last.peek();
        if (p == null) return;
        engine.translate(p.from, p.to, p.text, (out, wrong) -> {
            if (last.peek() != p) return;                   // dropped
            // It couldn't: his own words go in as he typed them, so nothing is lost, and nothing is sent for him.
            boolean in = k.still(p.at) && into(out == null ? p.text : out), there = in && out != null;
            if (!in && k.frozen()) { later.postDelayed(this::next, 1000); return; }     // his app hangs: when it is back
            put = "";
            last.remove();
            if (out == null) k.say("Couldn't translate that: " + wrong);
            if (there) for (int i = 0; i < p.enters; i++) k.fieldEnter();       // only with the words in, and in the box they were meant for
            else for (Piece x : last) x.enters = 0;                             // a piece is missing: he decides about sending the rest
            next();
        });
    }

    /** What is in his text box stays there, and nothing on its way goes in. */
    private void drop() {
        turn++;
        later.removeCallbacks(go);
        waiting = false;
        last.clear();
        put = "";
        clean();
    }

    private void clean() {
        if (box != null) box.empty();
        k.updateCaps();
    }

    void close() {
        opened++;
        finish();
        box = null;
    }
}
