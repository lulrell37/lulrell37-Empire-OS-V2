package com.empireos.arrowkeyboard;

/**
 * What the AI tools had open: a request being typed, or one sent off and what came back. Turning the phone builds the keyboard
 * anew; this is how AI opens again where he was, for a minute. Closed by him, or once he types on in his own text, it starts over.
 */
final class Kept {
    /** The turn and the closing are one event; Android tells them in either order. */
    private static final long TOGETHER = 3000, LASTS = 60 * 1000;
    /** How long after a turn the app can still be starting its text box again; a text box after that is one he went to himself. */
    private static final long SETTLES = 15 * 1000;

    final Ai.Job job;
    final AiPanel.Source source;
    final String text;
    /** Still being typed: not sent yet. */
    final boolean typing;
    String out, wrong;
    private String app;
    private long closed = -1, turnedAt, ended = -1;
    private boolean turned;

    Kept(Ai.Job job, AiPanel.Source source, String text, boolean typing) { this.job = job; this.source = source; this.text = text; this.typing = typing; }

    /** The next step of the same thing: typed on, sent off, tried again. */
    Kept after(Kept before) {
        turned = before != null && before.turned;
        if (turned) turnedAt = before.turnedAt;
        return this;
    }

    /** By the turn, or by the app: after a turn some start their text box a second time, a moment later. */
    void closed(String app, long now) {
        this.app = app;
        closed = now;
    }

    void turned(long now) {
        boolean byThis = closed >= 0 && now - closed < TOGETHER || ended >= 0 && now - ended < TOGETHER;
        if (!turned && !byThis) return;
        turned = true;
        turnedAt = now;
    }

    /** A text box starts. Well after the turn it is another message: what the AI had open for the last one is not for this one. */
    void started(long now) {
        if (!turned || now - turnedAt <= SETTLES) return;
        turned = false;
        ended = now;
    }

    /** Only in the app it was for, and soon. */
    boolean opensAgain(String app, long now) { return turned && now - closed < LASTS && this.app != null && this.app.equals(app); }
}
