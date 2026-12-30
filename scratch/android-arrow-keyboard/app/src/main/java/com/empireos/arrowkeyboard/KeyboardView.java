package com.empireos.arrowkeyboard;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.media.AudioManager;
import android.util.SparseArray;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Draws the keys and turns touches into key presses. Several fingers at once, long press, hold to repeat. */
final class KeyboardView extends View {
    interface Listener {
        void onText(String text);
        /** `again` = the key is being held and this is a repeat. */
        void onKey(int code, boolean again);
    }

    private static final int BG = 0xFF000000, KEY = 0xFF231F18, KEY_SPECIAL = 0xFF14110C, KEY_ARROW = 0xFF2E2718,
            PRESSED = 0xFF5E4F35, GOLD = 0xFFE8C98A, TEXT = 0xFFF2ECDE, MUTED = 0xFFA99E88, POPUP = 0xFF3A3222;
    /** Standard height of the keys: five 48dp rows and a small margin. */
    static final int ROWS_DP = 248;
    /** How far a bubble may reach over the top of the keys. */
    private static final int ABOVE_DP = 32;
    private static final long REPEAT_START_MS = 400, REPEAT_MS = 50;

    /** One finger on the keyboard. */
    private static final class Touch {
        Key key;
        float x, y;
        boolean upper;      // capital or not, decided when the finger went down
        boolean done;       // already acted on; lifting it does nothing
        String[] popup;     // long-press characters on show
        int pick;           // which one is under the finger, -1 = none
        float popupLeft, cell;
    }

    private final Listener listener;
    /** The phone's own "touch and hold delay" setting. */
    private final int longPressMs = ViewConfiguration.getLongPressTimeout();
    private final float dp = getResources().getDisplayMetrics().density;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Typeface medium = Typeface.create("sans-serif-medium", Typeface.NORMAL);
    private final SparseArray<Touch> touches = new SparseArray<>();
    private final SparseArray<Drawable> icons = new SparseArray<>();
    final Shift shift = new Shift();

    private List<Key> keys = new ArrayList<>();
    private int page = Layouts.LETTERS, wantedPage = Layouts.LETTERS, field = Layouts.PLAIN, enterIcon = R.drawable.ic_enter;
    private boolean secret;
    private int insetLeft, insetRight, insetBottom;
    private float rowH, gap;
    private final float pad;
    /** His own settings (the gear in the tool row). */
    boolean vibrate = true, sound, bubble = true;

    private Touch repeating, pressing;
    private final Runnable repeat = new Runnable() {
        @Override public void run() {
            if (repeating == null) return;
            listener.onKey(repeating.key.code, true);
            postDelayed(this, REPEAT_MS);
        }
    };
    private final Runnable longPress = this::openPopup;

    KeyboardView(Context context, Listener listener) {
        super(context);
        this.listener = listener;
        pad = 4 * dp;
    }

    /**
     * What the focused text field wants. A web page or Compose screen counts as one field to Android however many boxes
     * it has, so moving between them only shows up as a different kind of field; the same kind again (many apps do that
     * after every message) leaves his page and shift alone. A finger already on a key still types it: in one-box-per-digit
     * code screens the next digit is often down before the box moves on.
     */
    void show(int page, int field, int enterIcon, boolean secret, boolean fresh) {
        boolean other = fresh || page != wantedPage || field != this.field || secret != this.secret;
        this.enterIcon = enterIcon;
        if (other) {
            stopTimers();
            shift.reset();
            wantedPage = this.page = page;
            this.field = field;
            this.secret = secret;
        }
        rebuild();
    }

    boolean secret() { return secret; }

    void setPage(int page) {
        this.page = page;
        rebuild();
    }

    /** Lets go of everything: nothing keeps repeating once the keyboard is gone. */
    void cancelAll() {
        removeCallbacks(repeat);
        removeCallbacks(longPress);
        repeating = pressing = null;
        touches.clear();
        shift.cancel();
        invalidate();
    }

    List<Key> keys() { return keys; }

    // ---- size ----

    /** Room the phone's own bars take. The keys keep clear of it, but a tap there still goes to the nearest key. */
    void insets(int left, int right, int bottom) {
        if (left == insetLeft && right == insetRight && bottom == insetBottom) return;
        insetLeft = left; insetRight = right; insetBottom = bottom;
        rebuild();
    }

    /** The empty middle of the split keyboard; 0 = not split. */
    void split(float gap) {
        if (gap == this.gap) return;
        this.gap = gap;
        rebuild();
    }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        int h = Math.round(ROWS_DP * dp) + insetBottom;
        setMeasuredDimension(MeasureSpec.getSize(widthSpec), MeasureSpec.getMode(heightSpec) == MeasureSpec.EXACTLY ? MeasureSpec.getSize(heightSpec) : h);
        rebuild();
    }

    private void rebuild() {
        float width = getMeasuredWidth() - insetLeft - insetRight, height = getMeasuredHeight() - insetBottom;
        if (width <= 0 || height <= 0) return;
        rowH = (height - 2 * pad) / Layouts.ROWS;
        keys = Layouts.build(page, field, width, height, pad, gap);
        for (Key k : keys) { k.left += insetLeft; k.right += insetLeft; }
        invalidate();
    }

    // ---- touch ----

    @Override public boolean onTouchEvent(MotionEvent e) {
        int i = e.getActionIndex();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                cancelAll();
                // fall through
            case MotionEvent.ACTION_POINTER_DOWN:
                press(e.getPointerId(i), e.getX(i), e.getY(i));
                break;
            case MotionEvent.ACTION_MOVE:
                for (int p = 0; p < e.getPointerCount(); p++) {
                    Touch t = touches.get(e.getPointerId(p));
                    if (t != null) move(t, e.getX(p), e.getY(p));
                }
                break;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_POINTER_UP:
                Touch t = touches.get(e.getPointerId(i));
                if (t != null) {
                    move(t, e.getX(i), e.getY(i));
                    touches.remove(e.getPointerId(i));
                    release(t, e.getEventTime());
                }
                break;
            case MotionEvent.ACTION_CANCEL:
                cancelAll();
                break;
        }
        invalidate();
        return true;
    }

    private void press(int id, float x, float y) {
        // Fast two-thumb typing: the key still held is typed before the new one, in the order he hit them.
        for (int i = 0; i < touches.size(); i++) finish(touches.valueAt(i));
        stopTimers();

        Touch t = new Touch();
        t.x = x;
        t.y = y;
        t.key = Layouts.at(keys, x, y);
        if (t.key == null) return;
        touches.put(id, t);
        if (vibrate) performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
        if (sound) click(t.key);

        if (t.key.code == Key.SHIFT) {
            shift.down();
            return;
        }
        shift.keyDown();                            // held together with any key, shift was not just tapped
        if (t.key.repeats()) {
            t.done = true;
            repeating = t;
            listener.onKey(t.key.code, false);
            // The press can end the field (and this keyboard with it): only then is there nothing to repeat.
            if (repeating == t) postDelayed(repeat, REPEAT_START_MS);
        } else if (t.key.code == Key.TEXT) {
            t.upper = shift.upper();
            if (t.key.more.length > 0) {
                pressing = t;
                postDelayed(longPress, longPressMs);
            }
        }
    }

    private void click(Key k) {
        AudioManager a = getContext().getSystemService(AudioManager.class);
        if (a != null) a.playSoundEffect(k.code == Key.DELETE ? AudioManager.FX_KEYPRESS_DELETE : k.code == Key.ENTER
                ? AudioManager.FX_KEYPRESS_RETURN : k.text.equals(" ") ? AudioManager.FX_KEYPRESS_SPACEBAR : AudioManager.FX_KEYPRESS_STANDARD,
                0.5f);          // with a loudness it plays by this keyboard's own switch, not the phone's "touch sounds" one
    }

    private void move(Touch t, float x, float y) {
        t.x = x;
        t.y = y;
        if (t.popup != null) {
            pick(t);
            return;
        }
        float slop = 12 * dp;
        if (t.key.distance(x, y) <= slop * slop) return;
        if (t == repeating) {                       // slid off the arrow: stop moving the cursor
            repeating = null;
            removeCallbacks(repeat);
        }
        if (t.done || t.key.code != Key.TEXT) return;
        Key k = Layouts.at(keys, x, y);
        if (k != null && k.code == Key.TEXT && k != t.key) {
            t.key = k;
            removeCallbacks(longPress);
            pressing = null;
            if (k.more.length > 0) {
                pressing = t;
                postDelayed(longPress, longPressMs);
            }
        }
    }

    /** Timed by when the finger lifted, not when a busy phone got round to it. */
    private void release(Touch t, long when) {
        if (t == repeating || t == pressing) stopTimers();
        if (t.key.code != Key.SHIFT) finish(t);
        else if (shift.up(when)) listener.onKey(Key.SHIFT, false);
    }

    /** Does what the key does, once. */
    private void finish(Touch t) {
        if (t.done || t.key.code == Key.SHIFT) return;
        t.done = true;
        if (t.key.code == Key.TEXT) {
            String s = t.popup == null ? cased(t.key, t.upper) : t.pick < 0 ? null : t.popup[t.pick];
            t.popup = null;
            if (s == null) return;
            shift.typed();
            listener.onText(s);
        } else if (t.key.distance(t.x, t.y) <= 144 * dp * dp) {   // slid away = changed his mind
            listener.onKey(t.key.code, false);
        }
    }

    /** Nothing repeats and no long press opens any more; a finger that is down still types its key. */
    void stopTimers() {
        repeating = pressing = null;
        removeCallbacks(repeat);
        removeCallbacks(longPress);
    }

    private static String cased(Key k, boolean upper) { return upper && k.isLetter() ? up(k.text) : k.text; }

    /** ß has no single capital: it stays as it is. */
    private static String up(String s) {
        String u = s.toUpperCase(Locale.ROOT);
        return u.length() == s.length() ? u : s;
    }

    // ---- long press ----

    private void openPopup() {
        Touch t = pressing;
        pressing = null;
        if (t == null || t.done) return;
        String[] more = t.key.more.clone();
        if (t.upper) for (int i = 0; i < more.length; i++) more[i] = up(more[i]);
        t.cell = Math.max(t.key.right - t.key.left, 40 * dp);
        float w = t.cell * more.length, right = getWidth() - insetRight;
        // The first choice sits right over the finger, the rest run to whichever side has the room.
        if (t.key.left + w <= right) {
            t.popupLeft = t.key.left;
        } else {
            t.popupLeft = Math.max(insetLeft, Math.min(t.key.right, right) - w);
            for (int i = 0, j = more.length - 1; i < j; i++, j--) {
                String s = more[i]; more[i] = more[j]; more[j] = s;
            }
        }
        t.popup = more;
        pick(t);
        if (vibrate) performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        invalidate();
    }

    private void pick(Touch t) {
        int i = (int) Math.floor((t.x - t.popupLeft) / t.cell);
        t.pick = t.y > t.key.bottom + rowH ? -1 : Math.max(0, Math.min(t.popup.length - 1, i));
    }

    // ---- drawing ----

    @Override protected void onDraw(Canvas c) {
        for (Key k : keys) drawKey(c, k);
        for (int i = 0; i < touches.size(); i++) {
            Touch t = touches.valueAt(i);
            if (t.popup != null) drawPopup(c, t);
            else if (!t.done && !secret && bubble && t.key.code == Key.TEXT && !t.key.text.equals(" ")) drawPreview(c, t);
        }
    }

    private boolean isPressed(Key k) {
        for (int i = 0; i < touches.size(); i++) if (touches.valueAt(i).key == k) return true;
        return false;
    }

    private void drawKey(Canvas c, Key k) {
        float m = 2.5f * dp, v = Math.min(3.5f * dp, (k.bottom - k.top) * 0.08f);
        boolean enter = k.code == Key.ENTER;
        paint.setColor(isPressed(k) ? PRESSED : enter ? GOLD : k.isArrow() ? KEY_ARROW : k.code == Key.TEXT ? KEY : KEY_SPECIAL);
        c.drawRoundRect(k.left + m, k.top + v, k.right - m, k.bottom - v, 6 * dp, 6 * dp, paint);
        float cx = (k.left + k.right) / 2, cy = (k.top + k.bottom) / 2, h = k.bottom - k.top;
        int icon = icon(k);
        if (icon != 0) {
            int tint = enter && !isPressed(k) ? BG : k.isArrow() || (k.code == Key.SHIFT && shift.upper()) ? GOLD : TEXT;
            float s = Math.min(24 * dp, h * 0.6f) / 2;
            Drawable d = icons.get(icon);
            if (d == null) icons.put(icon, d = getContext().getDrawable(icon).mutate());
            d.setTint(tint);
            d.setBounds(Math.round(cx - s), Math.round(cy - s), Math.round(cx + s), Math.round(cy + s));
            d.draw(c);
            return;
        }
        if (k.text.equals(" ")) {
            text(c, "Space", cx, cy, Math.min(13 * dp, h * 0.4f), MUTED);
            return;
        }
        boolean page = k.code != Key.TEXT;
        text(c, cased(k, shift.upper()), cx, cy, Math.min((page ? 15 : 22) * dp, h * 0.5f), TEXT);
        if (k.isLetter() && k.more.length > 0) text(c, k.more[0], k.right - 9 * dp, k.top + v + h * 0.17f, Math.min(10 * dp, h * 0.25f), MUTED);
    }

    private int icon(Key k) {
        switch (k.code) {
            case Key.LEFT: return R.drawable.ic_left;
            case Key.RIGHT: return R.drawable.ic_right;
            case Key.UP: return R.drawable.ic_up;
            case Key.DOWN: return R.drawable.ic_down;
            case Key.DELETE: return R.drawable.ic_delete;
            case Key.GLOBE: return R.drawable.ic_globe;
            case Key.ENTER: return enterIcon;
            case Key.SHIFT: return shift.state == Shift.LOCK ? R.drawable.ic_shift_lock
                    : shift.upper() ? R.drawable.ic_shift_on : R.drawable.ic_shift;
            default: return 0;
        }
    }

    private void text(Canvas c, String s, float cx, float cy, float size, int color) {
        paint.setColor(color);
        paint.setTypeface(medium);
        paint.setTextSize(size);
        paint.setTextAlign(Paint.Align.CENTER);
        c.drawText(s, cx, cy - (paint.ascent() + paint.descent()) / 2, paint);
    }

    /** The bubble above a pressed key. On the top row it hangs over the tool row (Board lets it draw there). */
    private void drawPreview(Canvas c, Touch t) {
        Key k = t.key;
        float h = Math.min(52 * dp, rowH * 1.1f), top = k.top - Math.min(h, k.top + ABOVE_DP * dp);
        paint.setColor(POPUP);
        c.drawRoundRect(k.left, top, k.right, top + h, 8 * dp, 8 * dp, paint);
        text(c, cased(k, t.upper), (k.left + k.right) / 2, top + h / 2, h * 0.55f, TEXT);
    }

    private void drawPopup(Canvas c, Touch t) {
        float h = Math.min(52 * dp, rowH * 1.1f), top = t.key.top - Math.min(h, t.key.top + ABOVE_DP * dp);
        paint.setColor(POPUP);
        c.drawRoundRect(t.popupLeft, top, t.popupLeft + t.cell * t.popup.length, top + h, 8 * dp, 8 * dp, paint);
        for (int i = 0; i < t.popup.length; i++) {
            float l = t.popupLeft + i * t.cell;
            if (i == t.pick) {
                paint.setColor(GOLD);
                c.drawRoundRect(l + 2 * dp, top + 2 * dp, l + t.cell - 2 * dp, top + h - 2 * dp, 6 * dp, 6 * dp, paint);
            }
            text(c, t.popup[i], l + t.cell / 2, top + h / 2, h * 0.45f, i == t.pick ? BG : TEXT);
        }
    }
}
