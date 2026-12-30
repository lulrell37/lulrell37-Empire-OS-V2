package com.empireos.arrowkeyboard;

/** Space or Enter tapped while a word is still being read: it goes in after the word, and not at all when a word is missing. */
final class After {
    private int reading;
    private boolean missed;
    private Runnable next;

    void begin() { reading++; }

    void end(boolean typed) {
        reading--;
        if (!typed) { missed = true; next = null; }         // he decides about sending the rest
        if (reading > 0 || next == null) return;
        Runnable r = next;
        next = null;
        r.run();
    }

    /** `read` reads what is still on the sheet; a reader that fails at once has already called end(false) by the time it returns. */
    void run(Runnable read, Runnable then) {
        missed = false;
        read.run();
        if (missed) return;
        if (reading > 0) next = then; else then.run();
    }
}
