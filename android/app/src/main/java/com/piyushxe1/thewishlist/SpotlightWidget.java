package com.piyushxe1.thewishlist;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.List;

/** One wish at a time: picture, title, note and savings progress. Arrows flip through the list. */
public class SpotlightWidget extends AppWidgetProvider {
    static final String ACTION_STEP = "com.piyushxe1.thewishlist.widget.SPOTLIGHT_STEP";
    static final String EXTRA_STEP = "step";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        render(context, manager, ids);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (!ACTION_STEP.equals(intent.getAction())) return;
        int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) return;
        int size = Math.max(1, WidgetStore.wishes(context).size());
        int next = Math.floorMod(index(context, id) + intent.getIntExtra(EXTRA_STEP, 1), size);
        WidgetStore.prefs(context).edit().putInt("spotlight_" + id, next).apply();
        render(context, AppWidgetManager.getInstance(context), new int[] { id });
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        for (int id : ids) WidgetStore.prefs(context).edit().remove("spotlight_" + id).apply();
    }

    private static int index(Context context, int id) {
        return WidgetStore.prefs(context).getInt("spotlight_" + id, 0);
    }

    static void render(Context context, AppWidgetManager manager, int[] ids) {
        List<JSONObject> wishes = WidgetStore.wishes(context);
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_spotlight);
            if (wishes.isEmpty()) {
                views.setTextViewText(R.id.spot_title, context.getString(R.string.widget_empty_title));
                views.setTextViewText(R.id.spot_note, context.getString(R.string.widget_empty_body));
                views.setTextViewText(R.id.spot_category, context.getString(R.string.widget_spotlight_kicker));
                views.setViewVisibility(R.id.spot_progress, View.GONE);
                views.setTextViewText(R.id.spot_amount, "");
                views.setTextViewText(R.id.spot_percent, "");
                views.setViewVisibility(R.id.spot_prev, View.GONE);
                views.setViewVisibility(R.id.spot_next, View.GONE);
                views.setOnClickPendingIntent(R.id.spot_root, WidgetStore.open(context, "thewishlist://new"));
                manager.updateAppWidget(id, views);
                continue;
            }
            int position = Math.floorMod(index(context, id), wishes.size());
            JSONObject wish = wishes.get(position);
            String wishId = wish.optString("id");
            views.setTextViewText(R.id.spot_category, "✦ " + wish.optString("category") + "  ·  " + (position + 1) + "/" + wishes.size());
            views.setTextViewText(R.id.spot_title, wish.optString("title"));
            String note = wish.optString("note", "");
            views.setTextViewText(R.id.spot_note, note.isEmpty() ? wish.optString("kind") : note);
            if (!wish.isNull("price")) {
                int percent = WidgetStore.percent(wish);
                views.setViewVisibility(R.id.spot_progress, View.VISIBLE);
                views.setProgressBar(R.id.spot_progress, 100, percent, false);
                views.setTextViewText(R.id.spot_amount, WidgetStore.money(wish.optDouble("saved", 0)) + " of " + WidgetStore.money(wish.optDouble("price", 0)));
                views.setTextViewText(R.id.spot_percent, percent >= 100 ? "Ready ✦" : percent + "% there");
            } else {
                views.setViewVisibility(R.id.spot_progress, View.GONE);
                views.setTextViewText(R.id.spot_amount, "A wish without a price tag");
                views.setTextViewText(R.id.spot_percent, "High".equals(wish.optString("priority")) ? "✦ favourite" : "");
            }
            Bitmap picture = WidgetStore.picture(context, wish);
            if (picture != null) views.setImageViewBitmap(R.id.spot_image, picture);
            else views.setImageViewResource(R.id.spot_image, R.drawable.widget_image_placeholder);

            boolean many = wishes.size() > 1;
            views.setViewVisibility(R.id.spot_prev, many ? View.VISIBLE : View.GONE);
            views.setViewVisibility(R.id.spot_next, many ? View.VISIBLE : View.GONE);
            views.setOnClickPendingIntent(R.id.spot_prev, step(context, id, -1));
            views.setOnClickPendingIntent(R.id.spot_next, step(context, id, 1));
            views.setOnClickPendingIntent(R.id.spot_root, WidgetStore.open(context, "thewishlist://wish/" + wishId));
            views.setOnClickPendingIntent(R.id.spot_progress, WidgetStore.open(context, "thewishlist://save/" + wishId));
            views.setOnClickPendingIntent(R.id.spot_amount, WidgetStore.open(context, "thewishlist://save/" + wishId));
            manager.updateAppWidget(id, views);
        }
    }

    private static PendingIntent step(Context context, int id, int step) {
        Intent intent = new Intent(context, SpotlightWidget.class).setAction(ACTION_STEP)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).putExtra(EXTRA_STEP, step);
        return PendingIntent.getBroadcast(context, id * 4 + (step > 0 ? 1 : 2), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
