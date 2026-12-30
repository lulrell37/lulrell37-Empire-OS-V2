package com.empireos.arrowkeyboard;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/**
 * Handwritten words still being read and the keys tapped around them, in one line, in the order he made them. A key goes in when
 * every word before it is in; Enter not at all when one of those is missing.
 */
final class After {
    /** A word (no `go`) or a key. */
    static final class Item {
        private Runnable go;
        private boolean sends, done;
        private long at;
    }

    private final List<Item> line = new ArrayList<>();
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

    boolean busy() { return !line.isEmpty(); }

    /** A key is waiting that was tapped after this word was begun and before this moment. */
    boolean keyBetween(Item word, long when) {
        for (int i = line.indexOf(word) + 1; i < line.size(); i++) if (line.get(i).go != null && line.get(i).at < when) return true;
        return false;
    }

    Item begin() {
        Item word = new Item();
        line.add(word);
        return word;
    }

    void end(Item word, boolean typed) {
        word.done = true;
        if (!typed) {                                                       // he decides about sending the rest
            missed = true;
            for (int i = line.size() - 1; i > line.indexOf(word); i--) if (line.get(i).sends) line.remove(i);
        }
        while (!line.isEmpty() && (line.get(0).go != null || line.get(0).done)) {
            Item first = line.remove(0);
            if (first.go != null) first.go.run();
        }
    }

    /** `read` reads what is still on the sheet; a reader that fails at once has already called end(…, false) by the time it returns. */
    void run(Runnable read, Runnable then, boolean sends, long now) {
        missed = false;
        read.run();
        if (missed && sends) return;
        if (line.isEmpty()) { then.run(); return; }
        Item key = new Item();
        key.go = then;
        key.sends = sends;
        key.at = now;
        line.add(key);
    }
}
