package com.empireos.arrowkeyboard;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** The few looks every panel is built from. */
final class Ui {
    static final int BG = 0xFF000000, CARD = 0xFF14110C, KEY = 0xFF231F18, PRESSED = 0xFF5E4F35,
            GOLD = 0xFFE8C98A, TEXT = 0xFFF2ECDE, MUTED = 0xFFA99E88;

    private Ui() {}

    static int px(Context c, float dp) { return Math.round(dp * c.getResources().getDisplayMetrics().density); }

    static RippleDrawable round(Context c, int color, float radius) {
        GradientDrawable g = new GradientDrawable(), mask = new GradientDrawable();
        g.setColor(color);
        mask.setColor(0xFFFFFFFF);
        g.setCornerRadius(px(c, radius));
        mask.setCornerRadius(px(c, radius));
        return new RippleDrawable(ColorStateList.valueOf(PRESSED), g, mask);
    }

    static TextView text(Context c, String s, float size, int color) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER_VERTICAL);
        return t;
    }

    /** A button with words on it. `name` is what the test script finds it by, and it is never something he typed. */
    static TextView button(Context c, String s, boolean gold, View.OnClickListener tap) {
        TextView t = text(c, s, 14, gold ? BG : TEXT);
        t.setGravity(Gravity.CENTER);
        t.setSingleLine();
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setPadding(px(c, 12), 0, px(c, 12), 0);
        t.setMinHeight(px(c, 38));
        t.setBackground(round(c, gold ? GOLD : KEY, 19));
        t.setContentDescription(s);
        t.setOnClickListener(tap);
        return t;
    }

    static ImageButton icon(Context c, int icon, String name, View.OnClickListener tap) {
        ImageButton b = new ImageButton(c);
        b.setImageResource(icon);
        b.setImageTintList(ColorStateList.valueOf(TEXT));
        b.setScaleType(android.widget.ImageView.ScaleType.CENTER);
        b.setBackground(round(c, 0, 8));
        b.setPadding(0, 0, 0, 0);
        b.setContentDescription(name);
        b.setOnClickListener(tap);
        return b;
    }

    static LinearLayout row(Context c, View... views) {
        LinearLayout l = new LinearLayout(c);
        l.setGravity(Gravity.CENTER_VERTICAL);
        for (View v : views) l.addView(v);
        return l;
    }

    static LinearLayout column(Context c, View... views) {
        LinearLayout l = row(c, views);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.NO_GRAVITY);
        return l;
    }

    /** Fills what is left of a row (or column). */
    static <V extends View> V grow(V v, boolean down) {
        v.setLayoutParams(down ? new LinearLayout.LayoutParams(-1, 0, 1) : new LinearLayout.LayoutParams(0, -1, 1));
        return v;
    }

    static <V extends View> V size(V v, float widthDp, float heightDp) {
        Context c = v.getContext();
        v.setLayoutParams(new LinearLayout.LayoutParams(widthDp < 0 ? (int) widthDp : px(c, widthDp), heightDp < 0 ? (int) heightDp : px(c, heightDp)));
        return v;
    }

    static <V extends View> V margin(V v, float dp) {
        LinearLayout.LayoutParams p = v.getLayoutParams() instanceof LinearLayout.LayoutParams
                ? (LinearLayout.LayoutParams) v.getLayoutParams() : new LinearLayout.LayoutParams(-2, -2);
        int m = px(v.getContext(), dp);
        p.setMargins(m, m, m, m);
        v.setLayoutParams(p);
        return v;
    }

    static HorizontalScrollView sideways(Context c, View inside) {
        HorizontalScrollView s = new HorizontalScrollView(c);
        s.setHorizontalScrollBarEnabled(false);
        s.setFillViewport(true);
        s.addView(inside, new FrameLayout.LayoutParams(-2, -1));
        return s;
    }

    static ScrollView scroll(Context c, View inside) {
        ScrollView s = new ScrollView(c);
        s.addView(inside, new FrameLayout.LayoutParams(-1, -2));
        return s;
    }
}
