package com.empireos.arrowtest

import android.app.PendingIntent
import android.app.assist.AssistStructure
import android.content.Intent
import android.os.Build
import android.os.CancellationSignal
import android.service.autofill.*
import android.view.View
import android.view.autofill.AutofillId
import android.view.autofill.AutofillValue
import android.widget.RemoteViews
import androidx.autofill.inline.v1.InlineSuggestionUi

/** Stands in for Samsung Pass: a password app with a few saved logins, offered the way Android asks every one of them to. */
class LoginService : AutofillService() {
    override fun onFillRequest(q: FillRequest, cancel: CancellationSignal, back: FillCallback) {
        val at = mutableMapOf<String, AutofillId>()
        fun walk(n: AssistStructure.ViewNode) {
            n.autofillHints?.forEach { h -> n.autofillId?.let { at[h] = it } }
            for (i in 0 until n.childCount) walk(n.getChildAt(i))
        }
        q.fillContexts.last().structure.let { s -> for (i in 0 until s.windowNodeCount) walk(s.getWindowNodeAt(i).rootViewNode) }
        val name = at[View.AUTOFILL_HINT_USERNAME]; val pass = at[View.AUTOFILL_HINT_PASSWORD]
        if (name == null || pass == null) return back.onSuccess(null)
        val r = FillResponse.Builder()
        for ((i, who) in listOf("demo.user", "second.user", "third.user", "fourth.user", "fifth.user").withIndex()) {
            val menu = RemoteViews(packageName, android.R.layout.simple_list_item_1).apply { setTextViewText(android.R.id.text1, who) }
            val d = Dataset.Builder()
            val specs = if (Build.VERSION.SDK_INT >= 30) q.inlineSuggestionsRequest?.inlinePresentationSpecs else null
            if (specs != null && specs.isNotEmpty()) {
                val tap = PendingIntent.getService(this, 0, Intent(), PendingIntent.FLAG_IMMUTABLE)
                val slice = InlineSuggestionUi.newContentBuilder(tap).setTitle(who).setSubtitle("saved").build().slice
                val chip = InlinePresentation(slice, specs[minOf(i, specs.size - 1)], false)
                d.setValue(name, AutofillValue.forText(who), menu, chip).setValue(pass, AutofillValue.forText("demo-pass-$i"), menu, chip)
            } else d.setValue(name, AutofillValue.forText(who), menu).setValue(pass, AutofillValue.forText("demo-pass-$i"), menu)
            r.addDataset(d.build())
        }
        back.onSuccess(r.build())
    }

    override fun onSaveRequest(q: SaveRequest, back: SaveCallback) = back.onSuccess()
}
