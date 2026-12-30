package com.empireos.arrowkeyboard;

/**
 * Which text box he is in, so that something slow (a word being read, a last translation, a key waiting behind them) goes into the
 * box it was meant for or nowhere. An app that starts typing anew without this keyboard having put anything in has most likely
 * moved to another box of the same kind on the same page: web pages and Compose screens call every box "the same one again".
 */
final class Place {
    /** Right after this keyboard put something in or pressed Send, a new start is the app's answer to that (it emptied its box). */
    static final int ANSWER_MS = 300;

    /** Where his cursor was at one moment. */
    static final class Mark {
        private final int box, starts, puts;
        private Mark(Place p) { box = p.box; starts = p.starts; puts = p.puts; }
    }

    private int box, starts, puts;
    private long typed = -ANSWER_MS;

    void started(boolean same, long now) {
        if (!same) box++;
        if (!same || now - typed >= ANSWER_MS) starts++;
    }

    /** A key of his went in. */
    void typed(long now) { typed = now; }

    /** Something slow went in. */
    void put(long now) { puts++; typed = now; }

    Mark mark() { return new Mark(this); }

    boolean still(Mark m) { return m.box == box && (m.starts == starts || m.puts != puts); }
}
