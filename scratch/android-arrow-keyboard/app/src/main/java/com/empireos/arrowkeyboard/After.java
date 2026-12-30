package com.empireos.arrowkeyboard;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** Keys tapped while a written word is still being read: they go in after it, and Enter not at all when the word is missing. */
final class After {
    private static final class Next {
        final Runnable go;
        final boolean sends;
        Next(Runnable go, boolean sends) { this.go = go; this.sends = sends; }
    }

    private final List<Next> next = new ArrayList<>();
    private int reading;
    private boolean missed;

    /** Only the first answer counts. */
    static <T> Consumer<T> once(Consumer<T> then) {
        boolean[] done = {false};
        return t -> {
            if (done[0]) return;
            done[0] = true;
            then.accept(t);
        };
    }

    boolean busy() { return reading > 0; }

    void begin() { reading++; }

    void end(boolean typed) {
        reading--;
        if (!typed) { missed = true; next.removeIf(n -> n.sends); }         // he decides about sending the rest
        if (reading > 0) return;
        List<Next> now = new ArrayList<>(next);
        next.clear();
        for (Next n : now) n.go.run();
    }

    /** `read` reads what is still on the sheet; a reader that fails at once has already called end(false) by the time it returns. */
    void run(Runnable read, Runnable then, boolean sends) {
        missed = false;
        read.run();
        if (reading > 0) next.add(new Next(then, sends));
        else if (!missed || !sends) then.run();
    }
}
