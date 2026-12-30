package com.empireos.arrowkeyboard;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.MotionEvent;
import android.view.View;

import com.google.mlkit.common.MlKitException;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.vision.digitalink.common.RecognitionCandidate;
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognition;
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognitionModel;
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognitionModelIdentifier;
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognizer;
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognizerOptions;
import com.google.mlkit.vision.digitalink.recognition.Ink;
import com.google.mlkit.vision.digitalink.recognition.RecognitionContext;
import com.google.mlkit.vision.digitalink.recognition.WritingArea;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;

/** Handwriting to text, on the phone (Google's recogniser; one language is about 20 MB, downloaded once), and the sheet to write on. */
final class Handwriting {
    private final android.os.Handler later = new android.os.Handler(android.os.Looper.getMainLooper());
    private DigitalInkRecognizer now;
    private String language = "";

    Handwriting(Context c) { Translate.start(c); }

    static List<Lang> languages() {
        Set<String> tags = new LinkedHashSet<>();
        for (DigitalInkRecognitionModelIdentifier i : DigitalInkRecognitionModelIdentifier.allModelIdentifiers())
            if (!i.getLanguageTag().contains("-x-") && !i.getLanguageTag().startsWith("zxx")) tags.add(i.getLanguageTag());
        return Lang.of(tags);
    }

    private static DigitalInkRecognitionModel model(String tag) {
        try {
            DigitalInkRecognitionModelIdentifier i = DigitalInkRecognitionModelIdentifier.fromLanguageTag(tag);
            return i == null ? null : DigitalInkRecognitionModel.builder(i).build();
        } catch (MlKitException e) {
            return null;
        }
    }

    void ready(String tag, Consumer<Boolean> then) {
        DigitalInkRecognitionModel m = model(tag);
        if (m == null) { then.accept(false); return; }
        RemoteModelManager.getInstance().isModelDownloaded(m).addOnCompleteListener(t -> then.accept(t.isSuccessful() && t.getResult()));
    }

    /** Null when it worked, else why not. */
    void download(String tag, Consumer<String> then) {
        DigitalInkRecognitionModel m = model(tag);
        if (m == null) { then.accept("that language has no handwriting"); return; }
        RemoteModelManager.getInstance().download(m, new DownloadConditions.Builder().build())
                .addOnCompleteListener(t -> then.accept(t.isSuccessful() ? null : Translate.why(t.getException())));
    }

    /** What was written, best guess first; empty when nothing could be read. `before` = the text it carries on from. */
    void read(String tag, Ink ink, float width, float height, String before, Consumer<List<String>> then) {
        DigitalInkRecognitionModel m = model(tag);
        if (m == null || ink.getStrokes().isEmpty()) { then.accept(new ArrayList<>()); return; }
        if (now == null || !language.equals(tag)) {
            close();
            language = tag;
            now = DigitalInkRecognition.getClient(DigitalInkRecognizerOptions.builder(m).setMaxResultCount(5).build());
        }
        RecognitionContext c = RecognitionContext.builder().setPreContext(before).setWritingArea(new WritingArea(width, height)).build();
        Consumer<List<String>> once = After.once(then);
        later.postDelayed(() -> once.accept(new ArrayList<>()), 5000);          // keys wait for this word: never for ever
        now.recognize(ink, c).addOnCompleteListener(t -> {
            List<String> l = new ArrayList<>();
            if (t.isSuccessful()) for (RecognitionCandidate r : t.getResult().getCandidates()) if (!r.getText().trim().isEmpty() && !l.contains(r.getText().trim())) l.add(r.getText().trim());
            once.accept(l);
        });
    }

    void close() {
        if (now != null) now.close();
        now = null;
    }

    /**
     * The same, minded of the box: no gaps in an email address or a number. In an address bar, where he may be searching, and in
     * a mail's To, where he may be writing a name, only between words.
     */
    static String joined(String before, String written, int type) {
        boolean between = Field.kind(type) != Layouts.PLAIN && !before.isEmpty() && !Character.isLetterOrDigit(before.codePointBefore(before.length()));
        return gapless(type) || between ? written : joined(before, written);
    }

    private static boolean gapless(int type) {
        int c = type & android.text.InputType.TYPE_MASK_CLASS;
        return Field.kind(type) == Layouts.EMAIL && !Field.multiLine(type) || c == android.text.InputType.TYPE_CLASS_NUMBER || c == android.text.InputType.TYPE_CLASS_PHONE;
    }

    /** The readings as they can stand in this box. */
    static List<String> fit(List<String> all, int type) {
        Set<String> out = new LinkedHashSet<>();
        for (String s : all) out.add(gapless(type) || Field.kind(type) == Layouts.EMAIL && s.matches(".*[@.].*") ? s.replace(" ", "") : s);
        return new ArrayList<>(out);
    }

    /** A gap goes before a new piece of writing when it would otherwise run into the word before it. */
    static String joined(String before, String written) {
        if (before.isEmpty() || written.isEmpty()) return written;
        int last = before.codePointBefore(before.length()), first = written.codePointAt(0);
        boolean wordBefore = Character.isLetterOrDigit(last) || ".,!?;:)…".indexOf(last) >= 0;
        // Chinese, Japanese and Thai run on without gaps.
        return wordBefore && (Character.isLetterOrDigit(first) || "¡¿“«(".indexOf(first) >= 0) && !runsOn(last) && !runsOn(first) ? " " + written : written;
    }

    private static boolean runsOn(int c) {
        Character.UnicodeScript s = Character.UnicodeScript.of(c);
        return s == Character.UnicodeScript.HAN || s == Character.UnicodeScript.HIRAGANA || s == Character.UnicodeScript.KATAKANA
                || s == Character.UnicodeScript.THAI || s == Character.UnicodeScript.LAO || s == Character.UnicodeScript.KHMER;
    }

    /** The sheet: draws what the finger or pen writes, and says when he has stopped for a moment. */
    @SuppressLint("ViewConstructor")
    static final class Sheet extends View {
        private static final int PAUSE_MS = 700;
        private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint();
        private final Path path = new Path(), before = new Path();
        private final Runnable started, stopped;
        private final boolean ruled;
        private Ink.Builder ink = Ink.builder();
        private Ink.Stroke.Builder stroke;
        private int strokes, finger = -1;

        /** `started` = the first stroke of a clean sheet, `stopped` = no stroke for a moment. */
        Sheet(Context c, boolean ruled, Runnable started, Runnable stopped) {
            super(c);
            this.started = started;
            this.stopped = stopped;
            this.ruled = ruled;
            pen.setStyle(Paint.Style.STROKE);
            pen.setStrokeWidth(Ui.px(c, 3.5f));
            pen.setStrokeCap(Paint.Cap.ROUND);
            pen.setStrokeJoin(Paint.Join.ROUND);
            pen.setColor(ruled ? Ui.GOLD : 0xFFB8862B);
            line.setColor(Ui.KEY);
            line.setStrokeWidth(Ui.px(c, 1));
        }

        /** Hands over what has been written and starts a clean sheet. */
        Ink take() {
            Ink done = ink.build();
            clear();
            return done;
        }

        void clear() {
            removeCallbacks(stopped);
            ink = Ink.builder();
            stroke = null;
            strokes = 0;
            path.reset();
            invalidate();
        }

        boolean empty() { return strokes == 0; }

        @SuppressLint("ClickableViewAccessibility")
        @Override public boolean onTouchEvent(MotionEvent e) {
            int a = e.getActionMasked();
            if (a == MotionEvent.ACTION_DOWN) {
                removeCallbacks(stopped);
                if (strokes == 0) started.run();
                finger = e.getPointerId(0);
                stroke = Ink.Stroke.builder();
                before.set(path);
                path.moveTo(e.getX(), e.getY());
                path.lineTo(e.getX() + 0.1f, e.getY());         // a dot shows too
                add(e.getX(), e.getY(), e.getEventTime());
                strokes++;
            } else if (stroke != null && (a == MotionEvent.ACTION_MOVE || a == MotionEvent.ACTION_UP)) {
                int p = e.findPointerIndex(finger);             // a resting palm is another pointer
                if (p >= 0) {
                    for (int i = 0; i < e.getHistorySize(); i++) to(e.getHistoricalX(p, i), e.getHistoricalY(p, i), e.getHistoricalEventTime(i));
                    to(e.getX(p), e.getY(p), e.getEventTime());
                }
            }
            if (stroke != null && a == MotionEvent.ACTION_CANCEL) {         // a palm, says Android: it was never writing
                stroke = null;
                path.set(before);
                strokes--;
                postDelayed(stopped, PAUSE_MS);
            }
            if (stroke != null && (a == MotionEvent.ACTION_UP
                    || a == MotionEvent.ACTION_POINTER_UP && e.getPointerId(e.getActionIndex()) == finger)) {
                ink.addStroke(stroke.build());
                stroke = null;
                postDelayed(stopped, PAUSE_MS);
            }
            invalidate();
            return true;
        }

        private void to(float x, float y, long t) {
            path.lineTo(x, y);
            add(x, y, t);
        }

        private void add(float x, float y, long t) { stroke.addPoint(Ink.Point.create(x, y, t)); }

        @Override protected void onDraw(Canvas c) {
            if (ruled) c.drawLine(Ui.px(getContext(), 16), getHeight() * 0.72f, getWidth() - Ui.px(getContext(), 16), getHeight() * 0.72f, line);
            c.drawPath(path, pen);
        }

        @Override protected void onDetachedFromWindow() {
            super.onDetachedFromWindow();
            removeCallbacks(stopped);
        }
    }
}
