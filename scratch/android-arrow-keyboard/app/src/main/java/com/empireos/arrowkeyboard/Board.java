package com.empireos.arrowkeyboard;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Insets;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.util.SparseArray;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.PrintWriter;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Everything on screen: the three words, the tool row, under it a text box when a tool needs one, then the keys or the open tool's panel.
 * Standard and split sit at the bottom; floating is a small card in a see-through window the size of the screen.
 */
@SuppressLint("ViewConstructor")
final class Board extends FrameLayout {
    private static final int STRIP_DP = 44, WORDS_DP = 38, HANDLE_DP = 30;
    /** The smallest and widest a floating keyboard gets, and how much of the screen's height it may take. */
    private static final int LEAST_WIDTH_DP = 240, LEAST_HEIGHT_DP = 200, WIDTH_DP = 336;
    private static final float MOST_HEIGHT = 0.72f;

    final KeyboardView keys;
    private final Prefs prefs;
    private final LinearLayout card;
    private final FrameLayout words, strip, boxRow, body, handle;
    private final Sizer sizer;
    /** The place of the card when he took hold of it, and the height of what is sized with it (not the box row, not the bar). */
    private final Rect held = new Rect();
    private float heldKeys;
    private boolean wordsOn;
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

        card.addView(words = new FrameLayout(c));
        words.setVisibility(GONE);
        card.addView(strip = new FrameLayout(c));
        card.addView(boxRow = new FrameLayout(c));
        card.addView(body = new FrameLayout(c));
        card.addView(handle = handle(c, dock));
        addView(card);
        sizer = new Sizer(c, this::pull, this::resetSize, () -> sizing(false));
        sizer.setVisibility(GONE);
        addView(sizer);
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

    /** The row of words on top; it is there only while there are keys to type with. */
    void words(View row) { words.removeAllViews(); words.addView(row, new FrameLayout.LayoutParams(-1, -1)); }

    void showWords(boolean on) {
        if (on == wordsOn) return;
        wordsOn = on;
        requestLayout();
    }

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
            sizing(false);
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

    /** His own size of the floating keyboard is kept for the phone upright and for sideways, each on its own. */
    private static String kept(Context c, String k) {
        return c.getResources().getConfiguration().orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE ? k + "_side" : k;
    }

    static void forgetSize(Context c, Prefs prefs) {
        for (String k : new String[]{Prefs.FLOAT_W, Prefs.FLOAT_H}) prefs.drop(kept(c, k));
    }

    static void forgetHeight(Context c, Prefs prefs) {
        for (String k : new String[]{Prefs.FLOAT_H, Prefs.FLOAT_H + "_side"}) prefs.drop(k);
    }

    /** Heights of the tool row, the keys and the words, in pixels. */
    private static float[] heights(Context c, Prefs prefs, boolean withWords) {
        float dp = c.getResources().getDisplayMetrics().density, screen = c.getResources().getConfiguration().screenHeightDp * dp;
        boolean floats = prefs.get(Prefs.STYLE, Prefs.STANDARD) == Prefs.FLOATING;
        int size = prefs.get(Prefs.SIZE, 1);
        float s = (size == 0 ? 0.88f : size == 2 ? 1.14f : 1) * (floats ? 0.86f : 1);
        float words = withWords ? WORDS_DP * dp * Math.min(1, s) : 0;
        float strip = STRIP_DP * dp * Math.min(1, s), keys = KeyboardView.ROWS_DP * dp * s;
        float his = floats ? prefs.get(kept(c, Prefs.FLOAT_H), 0f) * dp : 0;
        if (his > 0) {                              // the rows on top grow and shrink with the keys, but never get big
            float all = Math.max(LEAST_HEIGHT_DP * dp, Math.min(MOST_HEIGHT * screen, his)), part = Math.min(1, all / ((STRIP_DP + WORDS_DP + KeyboardView.ROWS_DP) * dp));
            strip = STRIP_DP * dp * part;
            words = prefs.on(Prefs.WORDS, true) ? WORDS_DP * dp * part : 0;
            return new float[]{strip, all - strip - words, words};
        }
        // Sideways there is little height: never cover more than about half of the screen (a floating one covers less of its width).
        // The words get some room of their own there, or every key would be smaller for them.
        float most = Math.max(170 * dp, screen * (floats ? 0.6f : 0.52f) + Math.min(words, 0.06f * screen)), k = Math.min(1, most / (strip + keys + words));
        return new float[]{strip * k, keys * k, words * k};
    }

    static int stripHeight(Context c, Prefs prefs) { return Math.round(heights(c, prefs, prefs.on(Prefs.WORDS, true))[0]); }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        float dp = getResources().getDisplayMetrics().density, screen = getResources().getConfiguration().screenHeightDp * dp;
        boolean floats = floating();
        int width = MeasureSpec.getSize(widthSpec), room = MeasureSpec.getMode(heightSpec) == MeasureSpec.UNSPECIFIED
                ? Math.round(screen) : MeasureSpec.getSize(heightSpec);
        float[] h = heights(getContext(), prefs, wordsOn);
        // A tool's panel takes the place of the words too, so the keyboard doesn't jump when one opens.
        boolean showsWords = wordsOn && panel == null && h[2] > 0;
        float stripH = h[0], bodyH = h[1] + (wordsOn && panel != null ? h[2] : 0);
        words.setVisibility(showsWords ? VISIBLE : GONE);
        size(words, Math.round(h[2]));
        int left = floats ? 0 : l, right = floats ? 0 : r, bottom = floats ? 0 : b;
        size(strip, Math.round(stripH));
        size(boxRow, Math.round(stripH));
        size(body, Math.round(bodyH) + bottom);
        size(handle, Math.round(HANDLE_DP * dp));
        handle.setVisibility(floats ? VISIBLE : GONE);
        for (FrameLayout f : new FrameLayout[]{words, strip, boxRow}) f.setPadding(left, 0, right, 0);
        if (panel != null) panel.setPadding(left, 0, right, bottom);
        keys.insets(left, right, bottom);
        int cardWidth = floats ? Math.min(width - l - r, Math.round(Math.max(LEAST_WIDTH_DP, prefs.get(kept(getContext(), Prefs.FLOAT_W), (float) WIDTH_DP)) * dp)) : width;
        boolean split = prefs.get(Prefs.STYLE, Prefs.STANDARD) == Prefs.SPLIT;
        // Each half as wide as a thumb reaches: at least a fifth of the width stays empty between them.
        keys.split(!split ? 0 : Math.max(0.2f * (width - left - right), width - left - right - 2 * 270 * dp));
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) card.getLayoutParams();
        p.width = cardWidth;
        p.height = -2;
        card.setElevation(floats ? 8 * dp : 0);
        if (sizer.getVisibility() == VISIBLE && !floats) sizer.setVisibility(GONE);
        super.onMeasure(widthSpec, floats ? MeasureSpec.makeMeasureSpec(room, MeasureSpec.EXACTLY) : heightSpec);
        if (floats) setMeasuredDimension(width, room);
        if (sizer.getVisibility() == VISIBLE) sizer.measure(MeasureSpec.makeMeasureSpec(card.getMeasuredWidth() + 2 * over(), MeasureSpec.EXACTLY),
                MeasureSpec.makeMeasureSpec(card.getMeasuredHeight() + 2 * over(), MeasureSpec.EXACTLY));
        paintCard(floats);
    }

    private static void size(View v, int height) {
        LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) v.getLayoutParams();
        if (p.width == -1 && p.height == height) return;
        p.width = -1;
        p.height = height;
        v.forceLayout();                            // or Android takes the sizes it measured last time
        ((View) v.getParent()).forceLayout();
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
        if (sizer.getVisibility() == VISIBLE) sizer.layout(x - over(), y - over(), x + w + over(), y + h + over());
        if (Build.VERSION.SDK_INT >= 29) setSystemGestureExclusionRects(grips(x, y, x + w, y + h));
    }

    /**
     * The places he pulls at: with the keyboard against the side of the screen, Android would take a pull inwards for its Back swipe.
     * It gives up 200dp of each side at most, so the corners go first.
     */
    private List<Rect> grips(int x, int y, int x2, int y2) {
        List<Rect> l = new ArrayList<>();
        if (!floating()) return l;
        int o = over(), at = Ui.px(getContext(), 56), half = Ui.px(getContext(), 26);
        if (!sizing()) {
            l.add(new Rect(x, y2 - Ui.px(getContext(), HANDLE_DP), x + Ui.px(getContext(), 48), y2));
            return l;
        }
        for (int[] s : new int[][]{{x - o, x + at}, {x2 - at, x2 + o}}) {
            l.add(new Rect(s[0], y - o, s[1], y + at));
            l.add(new Rect(s[0], y2 - at, s[1], y2 + o));
            l.add(new Rect(s[0], (y + y2) / 2 - half, s[1], (y + y2) / 2 + half));
        }
        return l;
    }

    private int over() { return Ui.px(getContext(), Sizer.OVER_DP); }

    private static float fraction(float f) { return f >= 0 && f <= 1 ? f : 0.5f; }

    /** Where the keyboard itself is inside its window: the only place that takes touches while it floats. */
    void place(Rect out) { out.set(card.getLeft(), card.getTop(), card.getRight(), card.getBottom()); }

    /** The same, with the frame around it while he sizes it. */
    void touchable(Rect out) {
        place(out);
        if (sizing()) out.inset(-over(), -over());
    }

    // ---- his own size, floating ----

    boolean sizing() { return sizer.getVisibility() == VISIBLE; }

    void sizing(boolean on) {
        if (on == sizing()) return;
        keys.cancelAll();
        sizer.setElevation(Ui.px(getContext(), 9));             // over the card, which floats at 8
        sizer.setVisibility(on ? VISIBLE : GONE);
        requestLayout();
    }

    private void resetSize() {
        forgetSize(getContext(), prefs);
        requestLayout();
    }

    /** He pulls at these sides: they follow the finger, the opposite ones stay where they are. */
    private void pull(int sides, float dx, float dy, boolean begin) {
        if (!floating()) return;
        float dp = getResources().getDisplayMetrics().density, screen = getResources().getConfiguration().screenHeightDp * dp;
        if (begin) {
            place(held);
            heldKeys = strip.getHeight() + body.getHeight() + (words.getVisibility() == VISIBLE ? words.getHeight() : 0);
            return;
        }
        float left = held.left, top = held.top, right = held.right, bottom = held.bottom;
        int roomR = getWidth() - r, roomB = getHeight() - b;
        if ((sides & Sizer.MOVE) != 0) {
            left += dx;
            top += dy;
        } else {
            if ((sides & (Sizer.LEFT | Sizer.RIGHT)) != 0) {
                float least = Math.min(LEAST_WIDTH_DP * dp, roomR - l), w = right - left + ((sides & Sizer.LEFT) != 0 ? -dx : dx);
                w = Math.max(least, Math.min((sides & Sizer.LEFT) != 0 ? right - l : roomR - left, w));
                if ((sides & Sizer.LEFT) != 0) left = right - w; else right = left + w;
                prefs.set(kept(getContext(), Prefs.FLOAT_W), w / dp);
            }
            if ((sides & (Sizer.TOP | Sizer.BOTTOM)) != 0) {
                float rest = held.height() - heldKeys, big = (STRIP_DP + WORDS_DP + KeyboardView.ROWS_DP) * dp;
                boolean away = !wordsOn && prefs.on(Prefs.WORDS, true);         // a password box: the words are not there, but count
                float most = Math.min(MOST_HEIGHT * screen, ((sides & Sizer.TOP) != 0 ? bottom - t : roomB - top) - rest);
                float all = Math.min(most, heldKeys + ((sides & Sizer.TOP) != 0 ? -dy : dy));
                if (away) all = all + WORDS_DP * dp > big ? all + WORDS_DP * dp : all / (1 - WORDS_DP * dp / big);
                all = Math.max(LEAST_HEIGHT_DP * dp, Math.min(MOST_HEIGHT * screen, all));
                prefs.set(kept(getContext(), Prefs.FLOAT_H), all / dp);
                float now = all - (away ? WORDS_DP * dp * Math.min(1, all / big) : 0) + rest;
                if ((sides & Sizer.TOP) != 0) top = bottom - now; else bottom = top + now;
            }
        }
        // Where it stands is kept as a share of the room around it.
        float roomX = roomR - l - (right - left), roomY = roomB - t - (bottom - top);
        if (roomX > 0) prefs.set(Prefs.FLOAT_X, Math.max(0, Math.min(1, (left - l) / roomX)));
        if (roomY > 0) prefs.set(Prefs.FLOAT_Y, Math.max(0, Math.min(1, (top - t) / roomY)));
        requestLayout();
    }

    /** The bar under the floating keyboard: drag it to move. Left the button for the size (tapped, the whole frame; pulled, this
     * corner at once), right the one back to the standard keyboard.
     */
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
        ImageButton size = Ui.icon(c, R.drawable.ic_resize, "Resize keyboard", v -> sizing(true));
        float[] from = new float[2];
        boolean[] pulled = {false}, gone = {false};
        size.setOnTouchListener((v, e) -> {
            float dx = e.getRawX() - from[0], dy = e.getRawY() - from[1];
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
                from[0] = e.getRawX();
                from[1] = e.getRawY();
                pulled[0] = gone[0] = false;
                pull(Sizer.LEFT | Sizer.BOTTOM, 0, 0, true);
            } else if (e.getActionMasked() == MotionEvent.ACTION_MOVE) {
                if (Math.hypot(dx, dy) > Ui.px(c, 10)) pulled[0] = true;
                if (pulled[0] && !gone[0]) pull(Sizer.LEFT | Sizer.BOTTOM, dx, dy, false);
            } else if (e.getActionMasked() == MotionEvent.ACTION_POINTER_UP && e.getActionIndex() == 0) gone[0] = pulled[0] = true;
            if (pulled[0] && e.getActionMasked() == MotionEvent.ACTION_UP) { v.setPressed(false); return true; }     // it was a pull, not a tap
            return pulled[0];
        });
        f.addView(size, new FrameLayout.LayoutParams(Ui.px(c, 48), -1, Gravity.START));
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

    // ---- the knock under his finger ----

    /** Fingers on something in a list, and where each came down: one can be there to scroll, so only a tap knocks. */
    private final SparseArray<float[]> waiting = new SparseArray<>();

    /** Every button on the keyboard answers the finger the way the keys do (those knock by themselves: KeyboardView). */
    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        int i = e.getActionIndex(), finger = e.getPointerId(i);
        float x = e.getX(i), y = e.getY(i);
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                waiting.clear();
            case MotionEvent.ACTION_POINTER_DOWN:                // the other thumb
                View on = button(this, x, y);
                if (on == null) break;
                if (scrolls(on)) waiting.put(finger, new float[]{x, y}); else Buzz.tap(getContext());
                break;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_POINTER_UP:
                float[] from = waiting.get(finger);
                if (from != null && Math.hypot(x - from[0], y - from[1]) < ViewConfiguration.get(getContext()).getScaledTouchSlop()) Buzz.tap(getContext());
                waiting.remove(finger);
                break;
            case MotionEvent.ACTION_CANCEL:
                waiting.clear();
                break;
        }
        return super.dispatchTouchEvent(e);
    }

    /** The button at this place, the topmost one; null = none (a key, a text box, the writing sheet, the bar). */
    private View button(ViewGroup g, float x, float y) {
        for (int i = g.getChildCount() - 1; i >= 0; i--) {
            View v = g.getChildAt(i);
            float a = x + g.getScrollX() - v.getLeft(), b = y + g.getScrollY() - v.getTop();
            if (v.getVisibility() != VISIBLE || a < 0 || b < 0 || a >= v.getWidth() || b >= v.getHeight()) continue;
            if (v instanceof ViewGroup) {
                View in = button((ViewGroup) v, a, b);
                if (in != null) return in;
            }
            if (v instanceof android.widget.AbsListView) return null;       // a list says it can be tapped, but only what is in it can
            if (v == sizer) return null;                    // nothing under the frame can be tapped
            if (v.isClickable() && v != card && !(v instanceof EditText)) return v;
        }
        return null;
    }

    private static boolean scrolls(View v) {
        for (android.view.ViewParent p = v.getParent(); p instanceof ViewGroup; p = p.getParent())
            if (((ViewGroup) p).shouldDelayChildPressedState() && (p instanceof android.widget.ScrollView || p instanceof android.widget.HorizontalScrollView || p instanceof android.widget.AbsListView)) return true;
        return false;
    }

    // ---- for the test script ----

    /** Every button's name and place. Names only: nothing he typed or copied. */
    static void dump(View v, PrintWriter out) {
        if (v.getVisibility() != VISIBLE) return;
        CharSequence name = v.getTag() instanceof String ? (String) v.getTag() : v.getContentDescription();      // a tag where the words are his own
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
