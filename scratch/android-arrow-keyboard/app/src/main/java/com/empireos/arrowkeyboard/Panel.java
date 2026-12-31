package com.empireos.arrowkeyboard;

import android.annotation.SuppressLint;
import android.content.Context;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** What the panels share: the row at the bottom with ABC and backspace, and the smaller panels themselves. */
final class Panel {
    private Panel() {}

    static LinearLayout with(View content, View bottom) {
        return Ui.column(content.getContext(), Ui.grow(content, true), Ui.size(bottom, -1, 42));
    }

    /** ABC on the left, whatever the panel wants in the middle, backspace on the right. */
    static LinearLayout bottom(ArrowKeyboardService k, Context c, View... middle) {
        LinearLayout l = Ui.row(c, Ui.margin(Ui.size(Ui.button(c, "ABC", false, v -> k.close()), 60, 36), 3));
        if (middle.length == 0) l.addView(Ui.grow(new View(c), false));
        for (View v : middle) l.addView(v);
        l.addView(Ui.size(backspace(k, c), 56, -1));
        return l;
    }

    /** One tap, one character; held, it keeps going. */
    @SuppressLint("ClickableViewAccessibility")
    static ImageButton backspace(ArrowKeyboardService k, Context c) {
        ImageButton b = Ui.icon(c, R.drawable.ic_delete, "Backspace", null);
        Runnable again = new Runnable() {
            @Override public void run() {
                if (!b.isAttachedToWindow() || !b.isPressed()) return;
                k.delete(true);
                b.postDelayed(this, 50);
            }
        };
        b.setOnTouchListener((v, e) -> {
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
                b.setPressed(true);
                k.delete(false);
                b.postDelayed(again, 400);
            } else if (e.getActionMasked() == MotionEvent.ACTION_UP || e.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                b.setPressed(false);
                b.removeCallbacks(again);
            }
            return true;
        });
        return b;
    }

    static TextView note(Context c, String s) {
        TextView t = Ui.text(c, s, 13, Ui.MUTED);
        t.setPadding(Ui.px(c, 14), Ui.px(c, 8), Ui.px(c, 14), Ui.px(c, 8));
        return t;
    }

    /** One line of a list: words on the left, what it is set to on the right. */
    static LinearLayout line(Context c, String name, String value, boolean gold, View.OnClickListener tap) {
        TextView a = Ui.text(c, name, 15, Ui.TEXT), b = Ui.text(c, value, 14, gold ? Ui.GOLD : Ui.MUTED);
        LinearLayout l = Ui.row(c, Ui.grow(a, false), b);
        l.setPadding(Ui.px(c, 16), 0, Ui.px(c, 16), 0);
        l.setMinimumHeight(Ui.px(c, 46));
        l.setBackground(Ui.round(c, 0, 0));
        l.setContentDescription(value.isEmpty() ? name : name + ": " + value);
        l.setOnClickListener(tap);
        return l;
    }

    // ---- pick a language ----

    static View languages(ArrowKeyboardService k, Context c, List<Lang> all, String now, Consumer<String> then) {
        LinearLayout list = Ui.column(c);
        View chosen = null;
        for (Lang l : all) {
            boolean on = l.code.equals(now);
            View line = line(c, l.name, on ? "✓" : "", on, v -> then.accept(l.code));
            line.setContentDescription("Language " + l.name);
            list.addView(line);
            if (on) chosen = line;
        }
        android.widget.ScrollView s = Ui.scroll(c, list);
        View at = chosen;
        if (at != null) s.post(() -> s.scrollTo(0, Math.max(0, at.getTop() - Ui.px(c, 46))));
        return s;
    }

    // ---- standard, floating, split ----

    static View style(ArrowKeyboardService k, Context c, Prefs prefs) {
        String[] names = {"Standard", "Floating", "Split"};
        int now = prefs.get(Prefs.STYLE, Prefs.STANDARD);
        LinearLayout row = Ui.row(c);
        for (int i = 0; i < 3; i++) {
            int style = i;
            LinearLayout one = Ui.column(c, Ui.grow(new StylePicture(c, i, i == now), true), Ui.size(center(Ui.text(c, names[i], 14, i == now ? Ui.GOLD : Ui.TEXT)), -1, 28));
            one.setBackground(Ui.round(c, Ui.CARD, 12));
            one.setContentDescription(names[i] + " keyboard");
            one.setOnClickListener(v -> k.style(style));
            row.addView(Ui.margin(Ui.grow(one, false), 6));
        }
        return with(row, bottom(k, c));
    }

    private static TextView center(TextView t) { t.setGravity(Gravity.CENTER); return t; }

    /** A little phone with the keyboard where it would be. */
    private static final class StylePicture extends View {
        private final android.graphics.Paint p = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        private final int style, color;

        StylePicture(Context c, int style, boolean on) {
            super(c);
            this.style = style;
            color = on ? Ui.GOLD : Ui.MUTED;
        }

        @Override protected void onDraw(android.graphics.Canvas c) {
            float h = getHeight() * 0.8f, w = Math.min(getWidth() * 0.7f, h * 0.8f), x = (getWidth() - w) / 2, y = (getHeight() - h) / 2, r = w * 0.09f;
            p.setColor(color);
            p.setStyle(android.graphics.Paint.Style.STROKE);
            p.setStrokeWidth(Ui.px(getContext(), 2));
            c.drawRoundRect(x, y, x + w, y + h, r, r, p);
            p.setStyle(android.graphics.Paint.Style.FILL);
            float m = w * 0.1f, top = y + h * 0.6f, bottom = y + h - m;
            if (style == Prefs.STANDARD) c.drawRoundRect(x + m, top, x + w - m, bottom, r / 2, r / 2, p);
            if (style == Prefs.FLOATING) c.drawRoundRect(x + w * 0.3f, y + h * 0.36f, x + w - m * 1.6f, y + h * 0.68f, r / 2, r / 2, p);
            if (style == Prefs.SPLIT) {
                c.drawRoundRect(x + m, top, x + w * 0.4f, bottom, r / 2, r / 2, p);
                c.drawRoundRect(x + w * 0.6f, top, x + w - m, bottom, r / 2, r / 2, p);
            }
        }
    }

    // ---- settings ----

    static View settings(ArrowKeyboardService k, Context c, Prefs prefs) {
        LinearLayout l = Ui.column(c);
        flip(l, prefs, "Vibrate on tap", Prefs.VIBRATE, true, k);
        flip(l, prefs, "Sound on tap", Prefs.SOUND, false, k);
        flip(l, prefs, "Show the letter over my finger", Prefs.BUBBLE, true, k);
        flip(l, prefs, "Suggest three words while I type", Prefs.WORDS, true, k);
        flip(l, prefs, "Autocorrect when I tap Space", Prefs.CORRECT, true, k);
        int own = prefs.words().size();
        if (own > 0) {                              // one kept by mistake would never be put right again
            LinearLayout[] mine = new LinearLayout[1];
            mine[0] = line(c, "Words I taught autocorrect", own + " · Forget", false, v -> {
                prefs.forgetWords();
                k.forgot();
                value(mine[0], "Words I taught autocorrect", "None");
            });
            l.addView(mine[0]);
        }
        flip(l, prefs, "Capital letter at the start of a sentence", Prefs.CAPS, true, k);
        flip(l, prefs, "Keep what I copy in the clipboard", Prefs.CLIPS, true, k);
        String[] sizes = {"Low", "Standard", "Tall"};
        LinearLayout[] size = new LinearLayout[1];
        size[0] = line(c, "Keyboard height", sizes[prefs.get(Prefs.SIZE, 1)], true, v -> {
            int next = (prefs.get(Prefs.SIZE, 1) + 1) % 3;
            prefs.set(Prefs.SIZE, next);
            Board.forgetHeight(c, prefs);               // the floating keyboard's own height, if he pulled it: this is the newer word
            value(size[0], "Keyboard height", sizes[next]);
            k.settingsChanged();
        });
        l.addView(size[0]);
        l.addView(line(c, "Keyboard style", "›", false, v -> k.open(Tool.STYLE)));
        l.addView(line(c, "Handwriting language", Lang.name(prefs.get(Prefs.WRITE, "en-US")) + " ›", false, v ->
                k.board().setPanel(with(languages(k, c, Handwriting.languages(), prefs.get(Prefs.WRITE, "en-US"), code -> {
                    prefs.set(Prefs.WRITE, code);
                    k.board().setPanel(settings(k, c, prefs));
                }), bottom(k, c)))));
        l.addView(line(c, "AI connection", prefs.key().isEmpty() ? "Not connected ›" : "Connected ›", !prefs.key().isEmpty(), v -> k.setup()));
        l.addView(line(c, "Saved logins", "›", false, v -> k.open(Tool.PASS)));
        l.addView(line(c, "Switch to another keyboard", "›", false, v -> k.onKey(Key.GLOBE, false)));
        return with(Ui.scroll(c, l), bottom(k, c));
    }

    private static void value(LinearLayout line, String name, String value) {
        ((TextView) line.getChildAt(1)).setText(value);
        line.setContentDescription(name + ": " + value);
    }

    private static void flip(LinearLayout into, Prefs prefs, String name, String key, boolean or, ArrowKeyboardService k) {
        LinearLayout[] l = new LinearLayout[1];
        l[0] = line(into.getContext(), name, prefs.on(key, or) ? "On" : "Off", prefs.on(key, or), v -> {
            boolean on = !prefs.on(key, or);
            prefs.set(key, on);
            value(l[0], name, on ? "On" : "Off");
            ((TextView) l[0].getChildAt(1)).setTextColor(on ? Ui.GOLD : Ui.MUTED);
            k.settingsChanged();
        });
        into.addView(l[0]);
    }

    // ---- saved logins ----

    static View logins(ArrowKeyboardService k, Context c) {
        String from = Logins.source(c);
        TextView about = note(c, (from == null ? "Saved logins come from the password app this phone is set to use."
                : from.isEmpty() ? "No password app is turned on for this phone yet. Choose Samsung Pass below."
                : "Saved logins come from " + from + ".") + " Tap a sign-in box and they show in the row above the keys.");
        about.setContentDescription("Logins from " + from);
        LinearLayout l = Ui.column(c, about);
        List<View> buttons = new ArrayList<>();
        if (from == null || !from.isEmpty()) buttons.add(Ui.button(c, "Fill this box", true, v -> k.fillLogin()));
        if (Logins.samsung(c) != null) buttons.add(Ui.button(c, "Open Samsung Pass", false, v -> k.leave(Logins.samsung(c))));
        buttons.add(Ui.button(c, "Choose where logins come from", from != null && from.isEmpty(), v -> k.leave(Logins.choose(c))));
        for (View b : buttons) l.addView(Ui.margin(Ui.size(b, -1, 42), 4));
        l.setPadding(Ui.px(c, 8), 0, Ui.px(c, 8), 0);
        return with(Ui.scroll(c, l), bottom(k, c));
    }

    // ---- clipboard ----

    static View clipboard(ArrowKeyboardService k, Context c, Clips clips, Prefs prefs) {
        List<Clips.Clip> all = clips.all();
        LinearLayout grid = Ui.column(c);
        grid.setPadding(Ui.px(c, 4), 0, Ui.px(c, 4), 0);
        if (!prefs.on(Prefs.CLIPS, true)) grid.addView(note(c, "Keeping what you copy is turned off in the keyboard's settings."));
        else if (all.isEmpty()) grid.addView(note(c, "Nothing copied yet. What you copy in any app shows up here. What a password app marks as secret is never kept."));
        List<Clips.Clip> sorted = new ArrayList<>();
        for (Clips.Clip x : all) if (x.pinned) sorted.add(x);
        for (Clips.Clip x : all) if (!x.pinned) sorted.add(x);
        for (int i = 0; i < sorted.size(); i += 2)
            grid.addView(Ui.size(Ui.row(c, clip(k, c, clips, sorted.get(i), i), i + 1 < sorted.size() ? clip(k, c, clips, sorted.get(i + 1), i + 1)
                    : Ui.grow(new View(c), false)), -1, 84));
        TextView clear = Ui.button(c, "Clear all", false, null);
        clear.setOnClickListener(v -> {                     // asks once: a second tap does it
            if (clear.getText().toString().startsWith("Sure")) clips.clear();
            else clear.setText("Sure? Pinned ones stay");
        });
        boolean any = false;
        for (Clips.Clip x : all) any |= !x.pinned;
        return with(Ui.scroll(c, grid), any ? bottom(k, c, Ui.margin(Ui.grow(clear, false), 2)) : bottom(k, c));
    }

    private static final android.util.LruCache<String, android.graphics.Bitmap> THUMBS = new android.util.LruCache<>(24 << 20) {
        @Override protected int sizeOf(String file, android.graphics.Bitmap b) { return b.getByteCount(); }
    };
    private static final java.util.concurrent.Executor READER = java.util.concurrent.Executors.newSingleThreadExecutor();

    /** Read off to the side, once: forty camera pictures would freeze the keyboard. */
    private static void thumb(android.widget.ImageView v, String file) {
        android.graphics.Bitmap b = THUMBS.get(file);
        if (b != null) { v.setImageBitmap(b); return; }
        READER.execute(() -> {
            android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            android.graphics.BitmapFactory.decodeFile(file, o);
            o.inSampleSize = Integer.highestOneBit(Math.max(1, Math.max(o.outWidth, o.outHeight) / 400));
            o.inJustDecodeBounds = false;
            android.graphics.Bitmap got = android.graphics.BitmapFactory.decodeFile(file, o);
            if (got == null) return;
            THUMBS.put(file, got);
            v.post(() -> v.setImageBitmap(got));
        });
    }

    private static View clip(ArrowKeyboardService k, Context c, Clips clips, Clips.Clip x, int n) {
        View what;
        if (x.picture()) {
            android.widget.ImageView v = new android.widget.ImageView(c);
            thumb(v, new java.io.File(Clips.folder(c), x.file).getPath());
            v.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP);
            what = v;
        } else {
            TextView t = Ui.text(c, x.text.length() > 300 ? x.text.substring(0, 300) : x.text, 13, Ui.TEXT);
            t.setMaxLines(3);
            t.setEllipsize(android.text.TextUtils.TruncateAt.END);
            t.setGravity(Gravity.TOP);
            what = t;
        }
        ImageButton pin = Ui.icon(c, R.drawable.ic_pin, "Pin " + (n + 1), v -> clips.pin(x));
        pin.setImageTintList(android.content.res.ColorStateList.valueOf(x.pinned ? Ui.GOLD : Ui.MUTED));
        ImageButton drop = Ui.icon(c, R.drawable.ic_trash, "Delete " + (n + 1), v -> clips.remove(x));
        drop.setImageTintList(android.content.res.ColorStateList.valueOf(Ui.MUTED));
        LinearLayout card = Ui.row(c, Ui.grow(what, false), Ui.size(Ui.column(c, Ui.grow(pin, true), Ui.grow(drop, true)), 38, -1));
        for (int i = 0; i < 2; i++) ((LinearLayout) card.getChildAt(1)).getChildAt(i).getLayoutParams().width = -1;
        card.setPadding(Ui.px(c, 10), Ui.px(c, 6), 0, Ui.px(c, 6));
        card.setBackground(Ui.round(c, Ui.KEY, 10));
        card.setContentDescription("Clip " + (n + 1) + (x.picture() ? " picture" : "") + (x.pinned ? " pinned" : ""));
        card.setOnClickListener(v -> k.paste(x));
        return Ui.margin(Ui.grow(card, false), 3);
    }
}
