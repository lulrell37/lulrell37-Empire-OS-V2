package com.empireos.arrowkeyboard;

import android.annotation.TargetApi;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Rect;
import android.graphics.drawable.Icon;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Size;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.InlineSuggestion;
import android.view.inputmethod.InlineSuggestionsRequest;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.inline.InlinePresentationSpec;

import androidx.autofill.inline.UiVersions;
import androidx.autofill.inline.common.ImageViewStyle;
import androidx.autofill.inline.common.TextViewStyle;
import androidx.autofill.inline.common.ViewStyle;
import androidx.autofill.inline.v1.InlineSuggestionUi;

import java.util.Collections;
import java.util.List;

/**
 * Saved logins in the top row (Android 11 and up). They come from whichever password app the phone is set to use, Samsung Pass on
 * a Galaxy. Android draws each one: this keyboard shows them but is never told the name or the password inside.
 */
final class Logins {
    /** Where Samsung keeps Pass: its own app, or since 2025 inside Samsung Wallet. */
    private static final String[] SAMSUNG = {"com.samsung.android.samsungpass", "com.samsung.android.spay"};

    private Logins() {}

    @TargetApi(30)
    static InlineSuggestionsRequest request(Context c, int row) {
        int h = Math.min(Ui.px(c, 36), row - Ui.px(c, 6)), pad = Ui.px(c, 12);
        Icon chip = Icon.createWithResource(c, R.drawable.chip).setTint(Ui.KEY);
        UiVersions.StylesBuilder styles = UiVersions.newStylesBuilder();
        styles.addStyle(InlineSuggestionUi.newStyleBuilder()
                .setSingleIconChipStyle(new ViewStyle.Builder().setBackground(chip).setPadding(0, 0, 0, 0).build())
                .setChipStyle(new ViewStyle.Builder().setBackground(chip).setPadding(pad, 0, pad, 0).build())
                .setStartIconStyle(new ImageViewStyle.Builder().setLayoutMargin(0, 0, 0, 0).build())
                .setEndIconStyle(new ImageViewStyle.Builder().setLayoutMargin(0, 0, 0, 0).build())
                .setTitleStyle(new TextViewStyle.Builder().setTextColor(Ui.TEXT).setTextSize(14).setLayoutMargin(Ui.px(c, 6), 0, Ui.px(c, 6), 0).build())
                .setSubtitleStyle(new TextViewStyle.Builder().setTextColor(Ui.MUTED).setTextSize(12).build())
                .build());
        Bundle style = styles.build();
        InlinePresentationSpec one = new InlinePresentationSpec.Builder(new Size(Ui.px(c, 48), h), new Size(Ui.px(c, 260), h)).setStyle(style).build();
        return new InlineSuggestionsRequest.Builder(Collections.singletonList(one)).setMaxSuggestionCount(8).build();
    }

    /** The row of them; `tools` goes back to the tool row. */
    @TargetApi(30)
    static View row(Context c, List<InlineSuggestion> all, Runnable tools) {
        LinearLayout in = Ui.row(c);
        HorizontalScrollView s = Ui.sideways(c, in);
        in.setTag(all);             // Android only remembers weakly whom to hand the drawn chips to: let go of these and none show up
        // Android draws each chip on a surface of its own, over everything: cut off what is scrolled out of the row.
        Runnable cut = () -> {
            for (int i = 0; i < in.getChildCount(); i++) {
                ViewGroup place = (ViewGroup) in.getChildAt(i);
                View v = place.getChildAt(0);
                if (v == null) continue;
                int left = s.getScrollX() - place.getLeft() - v.getLeft(), right = left + s.getWidth();
                // Android takes an empty cut for no cut at all, so one that is all the way out is hidden.
                v.setVisibility(right > 0 && (left < v.getWidth() || v.getWidth() == 0) ? View.VISIBLE : View.INVISIBLE);
                v.setClipBounds(new Rect(Math.max(0, left), 0, Math.max(0, Math.min(v.getWidth(), right)), v.getHeight()));
            }
        };
        s.setOnScrollChangeListener((v, x, y, ox, oy) -> cut.run());
        in.addOnLayoutChangeListener((v, a, b, d, e, f, g, h, i) -> cut.run());
        for (InlineSuggestion x : all) {
            LinearLayout place = Ui.row(c);
            place.setPadding(Ui.px(c, 3), 0, Ui.px(c, 3), 0);         // each keeps its place, whichever is drawn first
            in.addView(place);
            x.inflate(c, new Size(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT), c.getMainExecutor(),
                    v -> { if (v != null) { knock(v); place.addView(v); v.addOnLayoutChangeListener((w, a, b, d, e, f, g, h, i) -> cut.run()); place.setContentDescription("Saved login"); } });
        }
        return Ui.row(c, Ui.size(Ui.icon(c, R.drawable.ic_tools, "Show tools", v -> tools.run()), 44, -1), Ui.grow(s, false));
    }

    /** The finger lands on Android's own surface, not on this keyboard; it does tell the view here that it was tapped. */
    @TargetApi(30)
    private static void knock(View v) {
        v.setOnClickListener(w -> Buzz.tap(w.getContext()));
        v.setClickable(false);                      // or Board would count it a second time
    }

    // ---- the panel ----

    static Intent samsung(Context c) {
        PackageManager p = c.getPackageManager();
        for (String app : SAMSUNG) {
            Intent i = p.getLaunchIntentForPackage(app);
            if (i != null) return i;
        }
        return null;
    }

    /** The phone's page for choosing where saved logins come from ("Preferred service" on a Galaxy), or the nearest there is. */
    static Intent[] choose(Context c) {
        return new Intent[]{new Intent(Settings.ACTION_REQUEST_SET_AUTOFILL_SERVICE, android.net.Uri.parse("package:" + c.getPackageName())),
                new Intent(Settings.ACTION_SETTINGS)};
    }

    /** The password app the phone uses now; empty for none, null when the phone won't say. */
    static String source(Context c) {
        try {
            String s = Settings.Secure.getString(c.getContentResolver(), "autofill_service");
            ComponentName n = s == null ? null : ComponentName.unflattenFromString(s);
            if (n == null) return "";
            if (n.getPackageName().startsWith("com.samsung.android.samsungpass")) return "Samsung Pass";
            PackageManager p = c.getPackageManager();
            return p.getApplicationLabel(p.getApplicationInfo(n.getPackageName(), 0)).toString();
        } catch (SecurityException | PackageManager.NameNotFoundException e) {
            return null;
        }
    }
}
