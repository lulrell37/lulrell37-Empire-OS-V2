package com.empireos.arrowkeyboard;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Paint;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AbsListView;
import android.widget.BaseAdapter;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** All the emoji by kind, the ones he used last first; hold one for its skin tones; a search on top. */
final class EmojiPanel {
    private static final String[] KINDS = {"Recent", "Smileys", "People", "Animals and nature", "Food", "Activities", "Travel", "Objects", "Symbols", "Flags"};
    private static final int[] ICONS = {R.drawable.ic_recent, R.drawable.ic_emoji, R.drawable.ic_emo_people, R.drawable.ic_emo_nature, R.drawable.ic_emo_food,
            R.drawable.ic_emo_activity, R.drawable.ic_emo_travel, R.drawable.ic_emo_objects, R.drawable.ic_emo_symbols, R.drawable.ic_emo_flags};
    private static Emojis loaded;

    private final ArrowKeyboardService k;
    private final Context c;
    private final Prefs prefs;
    /** Rows of the list: a String is a heading, a List is a row of emoji. */
    private final List<Object> rows = new ArrayList<>();
    private final int[] starts = new int[KINDS.length];
    private final ImageButton[] kinds = new ImageButton[KINDS.length];
    private int across = 8;

    EmojiPanel(ArrowKeyboardService k, Context c, Prefs prefs) { this.k = k; this.c = c; this.prefs = prefs; }

    /** Reading the list takes a moment on an old phone; done once, off to the side, when the keyboard starts. */
    static synchronized Emojis all(Context c) {
        if (loaded == null) try (BufferedReader in = new BufferedReader(new InputStreamReader(c.getAssets().open("emoji.txt"), StandardCharsets.UTF_8))) {
            Paint p = new Paint();
            loaded = Emojis.read(in, p::hasGlyph);
        } catch (IOException e) {
            loaded = new Emojis();
        }
        return loaded;
    }

    View view(int widthPx) {
        across = Math.max(6, widthPx / Ui.px(c, 46));
        fill();
        ListView list = new ListView(c);
        list.setDivider(null);
        list.setSelector(new android.graphics.drawable.ColorDrawable(0));
        list.setVerticalScrollBarEnabled(false);
        list.setAdapter(new Rows());
        LinearLayout bar = Ui.row(c);
        for (int i = 0; i < KINDS.length; i++) {
            int at = i;
            kinds[i] = Ui.icon(c, ICONS[i], KINDS[i], v -> { list.setSelection(starts[at]); light(at); });
            bar.addView(Ui.grow(kinds[i], false));
        }
        list.setOnScrollListener(new AbsListView.OnScrollListener() {
            @Override public void onScrollStateChanged(AbsListView v, int s) { }
            @Override public void onScroll(AbsListView v, int first, int n, int all) {
                int at = 0;
                for (int i = 0; i < starts.length; i++) if (starts[i] <= first) at = i;
                light(at);
            }
        });
        TextView search = Ui.text(c, "Search emoji", 14, Ui.MUTED);
        search.setGravity(Gravity.CENTER);
        search.setBackground(Ui.round(c, Ui.KEY, 17));
        search.setContentDescription("Search emoji");
        search.setOnClickListener(v -> k.searchEmoji());
        LinearLayout content = Ui.column(c, Ui.margin(Ui.size(search, -1, 32), 3), Ui.grow(list, true));
        return Panel.with(content, Panel.bottom(k, c, Ui.grow(bar, false)));
    }

    private void light(int at) {
        for (int i = 0; i < kinds.length; i++) kinds[i].setImageTintList(ColorStateList.valueOf(i == at ? Ui.GOLD : Ui.MUTED));
    }

    private void fill() {
        rows.clear();
        List<Emojis.One> recent = new ArrayList<>();
        for (String e : prefs.get(Prefs.RECENT_EMOJI, "").split(" ")) if (!e.isEmpty()) recent.add(new Emojis.One(e, new String[0], new String[0]));
        Emojis all = all(c);
        for (int i = 0; i < KINDS.length; i++) {
            starts[i] = rows.size();
            List<Emojis.One> l = i == 0 ? recent : i <= all.groups.size() ? all.groups.get(i - 1) : Collections.emptyList();
            if (l.isEmpty()) continue;
            rows.add(KINDS[i]);
            for (int j = 0; j < l.size(); j += across) rows.add(l.subList(j, Math.min(l.size(), j + across)));
        }
    }

    private final class Rows extends BaseAdapter {
        @Override public int getCount() { return rows.size(); }
        @Override public Object getItem(int i) { return rows.get(i); }
        @Override public long getItemId(int i) { return i; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public int getItemViewType(int i) { return rows.get(i) instanceof String ? 0 : 1; }
        @Override public boolean isEnabled(int i) { return false; }

        @SuppressWarnings("unchecked")
        @Override public View getView(int i, View old, ViewGroup parent) {
            if (rows.get(i) instanceof String) {
                TextView t = old == null ? Ui.text(c, "", 12, Ui.MUTED) : (TextView) old;
                t.setPadding(Ui.px(c, 10), Ui.px(c, 6), 0, Ui.px(c, 2));
                t.setText((String) rows.get(i));
                return t;
            }
            LinearLayout r = (LinearLayout) old;
            if (r == null) {
                r = Ui.row(c);
                for (int j = 0; j < across; j++) r.addView(Ui.grow(cell(c), false));
                r.setLayoutParams(new AbsListView.LayoutParams(-1, Ui.px(c, 44)));
            }
            List<Emojis.One> l = (List<Emojis.One>) rows.get(i);
            for (int j = 0; j < across; j++) {
                TextView t = (TextView) r.getChildAt(j);
                Emojis.One o = j < l.size() ? l.get(j) : null;
                t.setText(o == null ? "" : o.emoji);
                t.setContentDescription(o == null ? null : "Emoji " + o.emoji);
                t.setOnClickListener(o == null ? null : v -> k.emoji(o.emoji));
                t.setClickable(o != null);
                t.setOnLongClickListener(o == null || o.tones.length == 0 ? null : v -> { Buzz.hold(c); v.setOnTouchListener(null); /* the lift is no tap */ k.board().setTop(strip(k, c, tones(o), k::showTools)); return true; });
                t.setLongClickable(o != null && o.tones.length > 0);
            }
            return r;
        }
    }

    private static List<String> tones(Emojis.One o) {
        List<String> l = new ArrayList<>();
        l.add(o.emoji);
        Collections.addAll(l, o.tones);
        return l;
    }

    private static TextView cell(Context c) {
        TextView t = Ui.text(c, "", 25, 0xFFFFFFFF);
        t.setGravity(Gravity.CENTER);
        t.setSingleLine();
        t.setPadding(0, 0, 0, 0);
        t.setBackground(Ui.round(c, 0, 8));
        return t;
    }

    /** A row of emoji where the tools were: skin tones, or what a search found. */
    static View strip(ArrowKeyboardService k, Context c, List<String> all, Runnable close) {
        LinearLayout in = Ui.row(c);
        for (String e : all) {
            TextView t = cell(c);
            t.setText(e);
            t.setContentDescription("Found " + e);
            t.setOnClickListener(v -> k.emoji(e));
            in.addView(Ui.size(t, 46, -1));
        }
        if (all.isEmpty()) in.addView(Panel.note(c, "No emoji found"));
        return Ui.row(c, Ui.size(Ui.icon(c, R.drawable.ic_close, "Close emoji row", v -> close.run()), 44, -1), Ui.grow(Ui.sideways(c, in), false));
    }
}
