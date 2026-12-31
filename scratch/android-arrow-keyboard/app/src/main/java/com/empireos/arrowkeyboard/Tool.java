package com.empireos.arrowkeyboard;

/** The buttons of the row at the top, in the order he asked for them. */
enum Tool {
    AI("AI writing tools", R.drawable.ic_ai),
    EMOJI("Emoji", R.drawable.ic_emoji),
    TRANSLATE("Translate", R.drawable.ic_translate),
    CLIPBOARD("Clipboard", R.drawable.ic_clipboard),
    STYLE("Keyboard style", R.drawable.ic_style),
    WRITE("Handwriting", R.drawable.ic_write),
    PASS("Saved logins", R.drawable.ic_pass),
    SETTINGS("Settings", R.drawable.ic_settings);

    final String label;
    final int icon;

    Tool(String label, int icon) { this.label = label; this.icon = icon; }
}
