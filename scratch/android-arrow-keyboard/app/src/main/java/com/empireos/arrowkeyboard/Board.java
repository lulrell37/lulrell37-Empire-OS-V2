package com.empireos.arrowkeyboard;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Insets;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.PrintWriter;
import java.util.EnumMap;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Everything on screen: the tool row, under it a text box when a tool needs one, then the keys or the open tool's panel.
 * Standard and split sit at the bottom; floating is a small card in a see-through window the size of the screen.
 */
@SuppressLint("ViewConstructor")
final class Board extends FrameLayout {
    private static final int STRIP_DP = 44;

    final KeyboardView keys;
    private final Prefs prefs;
    private final LinearLayout card;
    private final FrameLayout strip, boxRow, body, handle;
    private final View tools;
    private final Map<Tool, ImageButton> buttons = new EnumMap<>(Tool.class);
    private final TextView message;
    private View top, panel;
    private Tool lit;
    private int l, t, r, b;
    private float grabX, grabY;
    private final Runnable quiet = this::hideMessage;

    Board(Context c, Prefs prefs, KeyboardView keys, Consumer<Tool> open, Runnable dock) {
        super(c);
        this.prefs = prefs;
        this.keys = keys;
        card = Ui.column(c);
        card.setClickable(true);                    // a tap between two buttons is not a tap on the app behind
        LinearLayout row = Ui.row(c);
        for (Tool x : Tool.values()) {
            ImageButton i = Ui.icon(c, x.icon, x.label, v -> open.accept(x));
            buttons.put(x, i);
            row.addView(Ui.grow(i, false));
        }
        tools = row;
        message = Ui.text(c, "", 14, Ui.GOLD);
        message.setGravity(Gravity.CENTER);
        message.setMaxLines(2);
        message.setPadding(Ui.px(c, 12), 0, Ui.px(c, 12), 0);
        message.setBackgroundColor(Ui.BG);
        message.setContentDescription("Message");
        message.setOnClickListener(v -> hideMessage());

        card.addView(strip = new FrameLayout(c));
        card.addView(boxRow = new FrameLayout(c));
        card.addView(body = new FrameLayout(c));
        card.addView(handle = handle(c, dock));
        addView(card);
        body.addView(keys);
        boxRow.setVisibility(GONE);
        setTop(null);
        // The bubble over a key of the top row hangs over the tool row.
        for (FrameLayout f : new FrameLayout[]{this, body}) f.setClipChildren(false);
        card.setClipChildren(false);
    }

    // ---- what is showing ----

    /** What the top row holds; null = the tools. */
    void setTop(View v) {
        top = v == null ? tools : v;
        strip.removeAllViews();
        strip.addView(top, new FrameLayout.LayoutParams(-1, -1));
        if (message.getText().length() > 0) strip.addView(message, new FrameLayout.LayoutParams(-1, -1));
    }

    boolean showsTools() { return top == tools; }

    void setBox(View v) {
        boxRow.removeAllViews();
        if (v != null) boxRow.addView(v, new FrameLayout.LayoutParams(-1, -1));
        boxRow.setVisibility(v == null ? GONE : VISIBLE);
    }

    /** A tool's own panel in place of the keys; null = the keys. */
    void setPanel(View v) {
        if (panel != null) body.removeView(panel);
        panel = v;
        if (v != null) {
            body.addView(v, new FrameLayout.LayoutParams(-1, -1));
            keys.cancelAll();
        }
        keys.setVisibility(v == null ? VISIBLE : INVISIBLE);
        requestLayout();
    }

    boolean showsKeys() { return panel == null; }

    void light(Tool x) {
        lit = x;
        for (Map.Entry<Tool, ImageButton> e : buttons.entrySet())
            e.getValue().setImageTintList(ColorStateList.valueOf(e.getKey() == x ? Ui.GOLD : Ui.TEXT));
    }

    void say(String s) {
        removeCallbacks(quiet);
        message.setText(s);
        if (message.getParent() == null) strip.addView(message, new FrameLayout.LayoutParams(-1, -1));
        postDelayed(quiet, 4000);
    }

    void hideMessage() {
        removeCallbacks(quiet);
        message.setText("");
        strip.removeView(message);
    }

    // ---- size and place ----

    boolean floating() { return prefs.get(Prefs.STYLE, Prefs.STANDARD) == Prefs.FLOATING; }

    @Override public WindowInsets onApplyWindowInsets(WindowInsets w) {
        int l2, t2, r2, b2;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            l2 = i.left; t2 = i.top; r2 = i.right; b2 = i.bottom;
        } else {
            l2 = w.getSystemWindowInsetLeft(); t2 = w.getSystemWindowInsetTop();
            r2 = w.getSystemWindowInsetRight(); b2 = w.getSystemWindowInsetBottom();
        }
        if (l2 != l || t2 != t || r2 != r || b2 != b) {
            l = l2; t = t2; r = r2; b = b2;
            requestLayout();
        }
        return w;
    }

    /** Heights of the tool row and the keys, in pixels. */
    private static float[] heights(Context c, Prefs prefs) {
        float dp = c.getResources().getDisplayMetrics().density, screen = c.getResources().getConfiguration().screenHeightDp * dp;
        boolean floats = prefs.get(Prefs.STYLE, Prefs.STANDARD) == Prefs.FLOATING;
        int size = prefs.get(Prefs.SIZE, 1);
        float s = (size == 0 ? 0.88f : size == 2 ? 1.14f : 1) * (floats ? 0.86f : 1);
        float strip = STRIP_DP * dp * Math.min(1, s), keys = KeyboardView.ROWS_DP * dp * s;
        // Sideways there is little height: never cover more than about half of the screen (a floating one covers less of its width).
        float most = Math.max(170 * dp, screen * (floats ? 0.6f : 0.52f)), k = Math.min(1, most / (strip + keys));
        return new float[]{strip * k, keys * k};
    }

    static int stripHeight(Context c, Prefs prefs) { return Math.round(heights(c, prefs)[0]); }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        float dp = getResources().getDisplayMetrics().density, screen = getResources().getConfiguration().screenHeightDp * dp;
        boolean floats = floating();
        int width = MeasureSpec.getSize(widthSpec), room = MeasureSpec.getMode(heightSpec) == MeasureSpec.UNSPECIFIED
                ? Math.round(screen) : MeasureSpec.getSize(heightSpec);
        float[] h = heights(getContext(), prefs);
        float stripH = h[0], bodyH = h[1];
        int left = floats ? 0 : l, right = floats ? 0 : r, bottom = floats ? 0 : b;
        size(strip, Math.round(stripH));
        size(boxRow, Math.round(stripH));
        size(body, Math.round(bodyH) + bottom);
        size(handle, Math.round(30 * dp));
        handle.setVisibility(floats ? VISIBLE : GONE);
        for (FrameLayout f : new FrameLayout[]{strip, boxRow}) f.setPadding(left, 0, right, 0);
        if (panel != null) panel.setPadding(left, 0, right, bottom);
        keys.insets(left, right, bottom);
        int cardWidth = floats ? Math.min(width - l - r, Math.round(336 * dp)) : width;
        boolean split = prefs.get(Prefs.STYLE, Prefs.STANDARD) == Prefs.SPLIT;
        // Each half as wide as a thumb reaches: at least a fifth of the width stays empty between them.
        keys.split(!split ? 0 : Math.max(0.2f * (width - left - right), width - left - right - 2 * 270 * dp));
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) card.getLayoutParams();
        p.width = cardWidth;
        p.height = -2;
        card.setElevation(floats ? 8 * dp : 0);
        super.onMeasure(widthSpec, floats ? MeasureSpec.makeMeasureSpec(room, MeasureSpec.EXACTLY) : heightSpec);
        if (floats) setMeasuredDimension(width, room);
        paintCard(floats);
    }

    private static void size(View v, int height) {
        LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) v.getLayoutParams();
        p.width = -1;
        p.height = height;
    }

    private Boolean painted;

    private void paintCard(boolean floats) {
        if (painted != null && painted == floats) return;
        painted = floats;
        GradientDrawable g = new GradientDrawable();
        g.setColor(Ui.BG);
        if (floats) {
            g.setCornerRadius(Ui.px(getContext(), 14));
            g.setStroke(Ui.px(getContext(), 1), Ui.PRESSED);
        }
        card.setBackground(g);
    }

    @Override protected void onLayout(boolean changed, int left, int top, int right, int bottom) {
        int w = card.getMeasuredWidth(), h = card.getMeasuredHeight(), x = 0, y = bottom - top - h;
        if (floating()) {
            int roomX = right - left - l - r - w, roomY = bottom - top - t - b - h;
            x = l + Math.round(Math.max(0, roomX) * fraction(prefs.get(Prefs.FLOAT_X, 0.5f)));
            y = t + Math.round(Math.max(0, roomY) * fraction(prefs.get(Prefs.FLOAT_Y, 0.85f)));
        }
        card.layout(x, y, x + w, y + h);
    }

    private static float fraction(float f) { return f >= 0 && f <= 1 ? f : 0.5f; }

    /** Where the keyboard itself is inside its window: the only place that takes touches while it floats. */
    void place(Rect out) { out.set(card.getLeft(), card.getTop(), card.getRight(), card.getBottom()); }

    /** The bar under the floating keyboard: drag it to move, the button on it goes back to the standard keyboard. */
    @SuppressLint("ClickableViewAccessibility")
    private FrameLayout handle(Context c, Runnable dock) {
        FrameLayout f = new FrameLayout(c);
        View bar = new View(c);
        bar.setBackground(Ui.round(c, Ui.MUTED, 3));
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(Ui.px(c, 72), Ui.px(c, 5), Gravity.CENTER);
        f.addView(bar, p);
        f.setContentDescription("Move keyboard");
        f.addView(Ui.icon(c, R.drawable.ic_dock, "Back to standard keyboard", v -> dock.run()),
                new FrameLayout.LayoutParams(Ui.px(c, 48), -1, Gravity.END));
        f.setOnTouchListener((v, e) -> {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    grabX = e.getRawX() - card.getLeft();
                    grabY = e.getRawY() - card.getTop();
                    break;
                case MotionEvent.ACTION_MOVE:
                case MotionEvent.ACTION_UP:
                    int roomX = getWidth() - l - r - card.getWidth(), roomY = getHeight() - t - b - card.getHeight();
                    if (roomX > 0) prefs.set(Prefs.FLOAT_X, Math.max(0, Math.min(1, (e.getRawX() - grabX - l) / roomX)));
                    if (roomY > 0) prefs.set(Prefs.FLOAT_Y, Math.max(0, Math.min(1, (e.getRawY() - grabY - t) / roomY)));
                    requestLayout();
                    break;
            }
            return true;
        });
        return f;
    }

    // ---- for the test script ----

    /** Every button's name and place. Names only: nothing he typed or copied. */
    static void dump(View v, PrintWriter out) {
        if (v.getVisibility() != VISIBLE) return;
        CharSequence name = v.getContentDescription();
        Rect seen = new Rect();
        if (name != null && v.getGlobalVisibleRect(seen)) {
            int[] at = new int[2], in = new int[2];
            v.getLocationOnScreen(at);
            v.getLocationInWindow(in);
            seen.offset(at[0] - in[0], at[1] - in[1]);
            out.println("VIEW\t" + name + "\t" + seen.centerX() + "\t" + seen.centerY() + "\t" + seen.width() + "x" + seen.height());
        }
        if (v instanceof android.view.ViewGroup) {
            android.view.ViewGroup g = (android.view.ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) dump(g.getChildAt(i), out);
        }
    }
}
