package com.empireos.arrowkeyboard;

import android.content.Context;

import com.google.mlkit.common.MlKit;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/** Google's translator, running on the phone. A language is downloaded once (about 30 MB); the words never leave the phone. */
final class Translate {
    /** One for each pair he uses: the last words in one language still finish after he picks another. */
    private final Map<String, Translator> open = new HashMap<>();

    Translate(Context c) { start(c); }

    /** After a restart the keyboard can be running before the phone is unlocked, when ML Kit's own start-up was skipped. */
    static void start(Context c) {
        try { MlKit.initialize(c); } catch (IllegalStateException alreadyRunning) { /* its own start-up ran */ }
    }

    static List<Lang> languages() { return Lang.of(TranslateLanguage.getAllLanguages()); }

    /** Which of the two languages still have to be downloaded. English comes with it. */
    void missing(String from, String to, Consumer<List<String>> then) {
        RemoteModelManager.getInstance().getDownloadedModels(TranslateRemoteModel.class).addOnCompleteListener(t -> {
            List<String> need = new ArrayList<>(), have = new ArrayList<>();
            have.add(TranslateLanguage.ENGLISH);
            if (t.isSuccessful()) for (TranslateRemoteModel m : t.getResult()) have.add(m.getLanguage());
            for (String l : new String[]{from, to}) if (!have.contains(l) && !need.contains(l)) need.add(l);
            then.accept(need);
        });
    }

    /** Null when it worked, else why not. */
    void download(List<String> languages, Consumer<String> then) {
        if (languages.isEmpty()) { then.accept(null); return; }
        TranslateRemoteModel m = new TranslateRemoteModel.Builder(languages.get(0)).build();
        RemoteModelManager.getInstance().download(m, new DownloadConditions.Builder().build()).addOnCompleteListener(t -> {
            if (t.isSuccessful()) download(languages.subList(1, languages.size()), then);
            else then.accept(why(t.getException()));
        });
    }

    /** The translation, or null and the reason. */
    void translate(String from, String to, String text, java.util.function.BiConsumer<String, String> then) {
        if (text.trim().isEmpty() || from.equals(to)) { then.accept(text.trim().isEmpty() ? "" : text, null); return; }
        Translator now = open.get(from + ">" + to);
        if (now == null) open.put(from + ">" + to, now = Translation.getClient(new TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build()));
        now.translate(text).addOnCompleteListener(t -> {
            if (t.isSuccessful()) then.accept(t.getResult(), null);
            else then.accept(null, why(t.getException()));
        });
    }

    void close() {
        for (Translator t : open.values()) t.close();
        open.clear();
    }

    static String why(Exception e) {
        String m = e == null || e.getMessage() == null ? "no reason given" : e.getMessage();
        return m.length() > 90 ? m.substring(0, 90) + "…" : m;
    }
}
