package com.empireos.arrowkeyboard;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** The app icon: two buttons to turn the keyboard on, and a box to try it in. */
public class SetupActivity extends Activity {
    private static final int GOLD = 0xFFE8C98A, TEXT = 0xFFF2ECDE, MUTED = 0xFFA99E88, CARD = 0xFF14110C;
    private Button enable, choose;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = px(24);
        box.setPadding(p, p, p, p);
        box.addView(label("Arrow Keyboard", 28, GOLD));
        box.addView(label("Step 1 opens Settings: flip the switch next to Arrow Keyboard. Step 2: pick it from the list. The arrow keys then work in every app.", 16, MUTED));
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
        box.addView(label("The globe key switches back to your Samsung keyboard any time. "
                + "This app has no internet access, so nothing you type can leave the phone.", 14, MUTED));

        ScrollView scroll = new ScrollView(this);
        scroll.addView(box);
        setContentView(scroll);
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

    private Button button(android.view.View.OnClickListener tap) {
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
