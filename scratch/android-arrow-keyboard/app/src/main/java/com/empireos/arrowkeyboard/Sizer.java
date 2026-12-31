package com.empireos.arrowkeyboard;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.Gravity;
import android.view.MotionEvent;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * The frame around the floating keyboard while he sizes it: pull a corner or a side, move it by the middle, Done. It reaches a bit
 * over the keyboard's edges, so a handle can be taken from outside too.
 */
@SuppressLint("ViewConstructor")
final class Sizer extends FrameLayout {
    static final int LEFT = 1, TOP = 2, RIGHT = 4, BOTTOM = 8, MOVE = 16;
    static final int OVER_DP = 16;

    interface Pull {
        /** First with `begin`, then at every move, how far the finger has gone since. */
        void pull(int sides, float dx, float dy, boolean begin);
    }

    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private final Pull pull;
    private int sides;
    private float fromX, fromY;

    Sizer(Context c, Pull pull, Runnable reset, Runnable done) {
        super(c);
        this.pull = pull;
        setWillNotDraw(false);
        setContentDescription("Keyboard size");
        TextView hint = Ui.text(c, "Pull the corners or sides", 14, Ui.TEXT);
        hint.setGravity(Gravity.CENTER);
        hint.setMaxLines(2);
        LinearLayout in = Ui.column(c, hint, Ui.row(c, Ui.margin(Ui.button(c, "Reset", false, v -> reset.run()), 6), Ui.margin(Ui.button(c, "Done", true, v -> done.run()), 6)));
        in.setGravity(Gravity.CENTER);
        addView(in, new LayoutParams(-2, -2, Gravity.CENTER));
    }

    @Override protected void onDraw(Canvas c) {
        float dp = getResources().getDisplayMetrics().density, o = OVER_DP * dp;
        r.set(o, o, getWidth() - o, getHeight() - o);
        p.setStyle(Paint.Style.FILL);
        p.setColor(0xD9000000);
        c.drawRoundRect(r, 14 * dp, 14 * dp, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2 * dp);
        p.setColor(Ui.GOLD);
        c.drawRoundRect(r, 14 * dp, 14 * dp, p);
        p.setStyle(Paint.Style.FILL);
        for (float x : new float[]{r.left, r.centerX(), r.right}) for (float y : new float[]{r.top, r.centerY(), r.bottom})
            if (x != r.centerX() || y != r.centerY()) c.drawCircle(x, y, (x == r.centerX() || y == r.centerY() ? 6 : 8) * dp, p);
    }

    /** Which sides a finger there takes hold of. */
    static int sides(float x, float y, float width, float height, float dp) {
        float o = OVER_DP * dp, near = Math.min(36 * dp, width / 4), nearY = Math.min(36 * dp, height / 4);
        int s = (x < o + near ? LEFT : x > width - o - near ? RIGHT : 0) | (y < o + nearY ? TOP : y > height - o - nearY ? BOTTOM : 0);
        return s == 0 ? MOVE : s;
    }

    /** The Reset and Done buttons get their taps first; everything else here is a pull. */
    @SuppressLint("ClickableViewAccessibility")
    @Override public boolean onTouchEvent(MotionEvent e) {
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                sides = sides(e.getX(), e.getY(), getWidth(), getHeight(), getResources().getDisplayMetrics().density);
                fromX = e.getRawX();
                fromY = e.getRawY();
                pull.pull(sides, 0, 0, true);
                break;
            case MotionEvent.ACTION_POINTER_UP:
                if (e.getActionIndex() == 0) sides = 0;         // the finger that pulled is gone; the other one is somewhere else
                break;
            case MotionEvent.ACTION_MOVE:
            case MotionEvent.ACTION_UP:
                if (sides != 0) pull.pull(sides, e.getRawX() - fromX, e.getRawY() - fromY, false);
                break;
        }
        return true;
    }
}
