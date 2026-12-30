package com.empireos.arrowkeyboard;

/**
 * What the AI tools had open: a request being typed, or one sent off and what came back. Turning the phone builds the keyboard
 * anew; this is how AI opens again where he was, for a minute. Closed by him, or once he types on in his own text, it starts over.
 */
final class Kept {
    /** The turn and the closing are one event; Android tells them in either order. */
    private static final long TOGETHER = 3000, LASTS = 60 * 1000;

    final Ai.Job job;
    final AiPanel.Source source;
    final String text;
    /** Still being typed: not sent yet. */
    final boolean typing;
    String out, wrong;
    private String app;
    private long closed = -1;
    private boolean turned;

    Kept(Ai.Job job, AiPanel.Source source, String text, boolean typing) { this.job = job; this.source = source; this.text = text; this.typing = typing; }

    void closed(String app, long now) {
        this.app = app;
        closed = now;
        turned = false;
    }

    void turned(long now) { if (closed >= 0 && now - closed < TOGETHER) turned = true; }

    /** Only in the app it was for, and soon. */
    boolean opensAgain(String app, long now) { return turned && now - closed < LASTS && this.app != null && this.app.equals(app); }
}
