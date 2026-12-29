package com.empireos.arrowkeyboard;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** The app icon: two buttons to turn the keyboard on, a box to try it in, and where the AI is connected. */
public class SetupActivity extends Activity {
    private static final int GOLD = 0xFFE8C98A, TEXT = 0xFFF2ECDE, MUTED = 0xFFA99E88, CARD = 0xFF14110C;
    private Button enable, choose, connect;
    private EditText server, key;
    private TextView told, title;
    private Prefs prefs;
    private final Ai ai = new Ai();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = px(24);
        box.setPadding(p, p, p, p);
        box.addView(label("Arrow Keyboard", 28, GOLD));
        box.addView(label("Step 1 opens Settings: flip the switch next to Arrow Keyboard. Step 2: pick it from the list. The arrow keys are on the numbers screen: tap !#1.", 16, MUTED));
        box.addView(enable = button(v -> startActivity(new Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))));
        box.addView(choose = button(v -> imm().showInputMethodPicker()));
        box.addView(label("Try it here", 16, MUTED));

        EditText tryIt = new EditText(this);
        tryIt.setId(android.R.id.edit);             // with a name, Android keeps what he typed when the phone turns
        tryIt.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        tryIt.setMinLines(4);
        tryIt.setGravity(Gravity.TOP);
        tryIt.setTextColor(TEXT);
        tryIt.setHintTextColor(MUTED);
        tryIt.setBackgroundColor(CARD);
        tryIt.setPadding(px(12), px(12), px(12), px(12));
        tryIt.setHint("Type a few lines, then use the arrow keys");
        box.addView(tryIt, wide());
        prefs = new Prefs(this);
        box.addView(title = label("AI writing tools", 20, GOLD));
        box.addView(told = label("", 16, MUTED));
        box.addView(server = field("Server address", InputType.TYPE_TEXT_VARIATION_URI, prefs.server()), wide());
        box.addView(key = field("Server key", InputType.TYPE_TEXT_VARIATION_PASSWORD, ""), wide());
        box.addView(connect = button(v -> connect()));
        tellConnection();

        box.addView(label("The globe key switches back to your Samsung keyboard any time.\n\n"
                + "What you type stays on your phone. Translating and handwriting run on the phone too. Only the AI tools send text, and only the text "
                + "you use one on, to your own Empire OS server.\n\nTranslation and handwriting are by Google (ML Kit), which gets anonymous usage counts, never your words.", 14, MUTED));

        ScrollView scroll = new ScrollView(this);
        scroll.addView(box);
        setContentView(scroll);
        if (state == null) toAi(getIntent());
    }

    /** "Connect the AI" on the keyboard, with this screen still open from before. */
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        toAi(i);
    }

    private void toAi(Intent i) {
        if (i.getBooleanExtra("ai", false)) title.postDelayed(() -> {
            key.requestFocus();
            ((ScrollView) title.getParent().getParent()).smoothScrollTo(0, title.getTop());
        }, 300);
    }

    private EditText field(String hint, int kind, String text) {
        EditText e = new EditText(this);
        e.setInputType(InputType.TYPE_CLASS_TEXT | kind);
        e.setHint(hint);
        e.setText(text);
        e.setTextColor(TEXT);
        e.setHintTextColor(MUTED);
        e.setBackgroundColor(CARD);
        e.setPadding(px(12), px(12), px(12), px(12));
        e.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        return e;
    }

    private void tellConnection() {
        boolean on = !prefs.key().isEmpty();
        told.setText(on ? "Connected  ✓" : "They run on your Empire OS server. Paste its key once: the SYNC_TOKEN from your Replit secrets, the same one the Empire OS app was given.");
        connect.setText(on ? "Connect again" : "Connect");
    }

    /** Tries the key on one small sentence before keeping it. */
    private void connect() {
        String at = Ai.address(server.getText().toString()), k = key.getText().toString().trim();
        if (at == null) { told.setText("That server address doesn't look right. It starts with https://"); return; }
        if (k.isEmpty()) { told.setText("Paste the key first."); return; }
        if (!k.matches("[\\x21-\\x7e]+")) { told.setText("That key has a space or a special character in it. Copy it again."); return; }
        connect.setEnabled(false);
        told.setText("Trying it…");
        ai.run(at, k, Ai.Job.GRAMMAR, "helo", (out, wrong) -> {
            connect.setEnabled(true);
            if (out == null) { told.setText("It didn't connect: " + wrong + "."); return; }
            prefs.connect(at, k);
            key.setText("");
            Clips.get(this).forget(k);             // the key he just copied doesn't stay in the clipboard panel
            tellConnection();
        });
    }

    @Override protected void onDestroy() {
        ai.stop();
        super.onDestroy();
    }

    /** Coming back from Settings or the picker (a window over this one): show which steps are done. */
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) showSteps();
    }

    @Override protected void onResume() {
        super.onResume();
        showSteps();
    }

    private void showSteps() {
        boolean on = false;
        for (InputMethodInfo i : imm().getEnabledInputMethodList()) on |= i.getPackageName().equals(getPackageName());
        String now = Settings.Secure.getString(getContentResolver(), Settings.Secure.DEFAULT_INPUT_METHOD);
        ComponentName c = now == null ? null : ComponentName.unflattenFromString(now);
        boolean chosen = on && c != null && c.getPackageName().equals(getPackageName());
        enable.setText(on ? "1. Turned on  ✓" : "1. Turn on Arrow Keyboard");
        choose.setText(chosen ? "2. Chosen  ✓" : "2. Choose Arrow Keyboard");
        choose.setEnabled(on);
        choose.setAlpha(on ? 1 : 0.4f);
    }

    private InputMethodManager imm() { return getSystemService(InputMethodManager.class); }

    private int px(int dp) { return Math.round(dp * getResources().getDisplayMetrics().density); }

    private LinearLayout.LayoutParams wide() {
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        l.topMargin = px(8);
        return l;
    }

    private TextView label(String s, int size, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setPadding(0, px(12), 0, px(4));
        return t;
    }

    private Button button(View.OnClickListener tap) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setTextSize(18);
        b.setTextColor(0xFF000000);
        b.setBackgroundTintList(android.content.res.ColorStateList.valueOf(GOLD));
        b.setMinHeight(px(56));
        b.setOnClickListener(tap);
        b.setLayoutParams(wide());
        return b;
    }
}
