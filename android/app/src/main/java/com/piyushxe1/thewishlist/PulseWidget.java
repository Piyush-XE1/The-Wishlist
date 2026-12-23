package com.piyushxe1.thewishlist;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

/** Total saved, overall progress ring, counts and a quick "new wish" button. */
public class PulseWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        render(context, manager, ids);
    }

    static void render(Context context, AppWidgetManager manager, int[] ids) {
        JSONObject totals = WidgetStore.data(context).optJSONObject("totals");
        if (totals == null) totals = new JSONObject();
        int percent = (int) Math.round(totals.optDouble("percent", 0));
        int open = totals.optInt("open", 0);
        int granted = totals.optInt("granted", 0);
        double goal = totals.optDouble("goal", 0);
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_pulse);
            views.setProgressBar(R.id.pulse_bar, 100, percent, false);
            views.setTextViewText(R.id.pulse_saved, WidgetStore.money(context, totals.optDouble("saved", 0)));
            views.setTextViewText(R.id.pulse_goal, goal > 0 ? "of " + WidgetStore.money(context, goal) + " · " + percent + "%" : "No prices set yet");
            int ready = totals.optInt("ready", 0);
            views.setTextViewText(R.id.pulse_counts, open + " wanted" + (ready > 0 ? " · " + ready + " ready" : "") + (granted > 0 ? " · " + granted + " got" : ""));
            views.setOnClickPendingIntent(R.id.pulse_root, WidgetStore.open(context, "thewishlist://open"));
            views.setOnClickPendingIntent(R.id.pulse_add, WidgetStore.open(context, "thewishlist://new"));
            manager.updateAppWidget(id, views);
        }
    }
}
