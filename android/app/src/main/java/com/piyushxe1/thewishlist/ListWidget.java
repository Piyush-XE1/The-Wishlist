package com.piyushxe1.thewishlist;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;

/** A scrollable list of every open wish. Tapping a row opens that wish in the app. */
public class ListWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        render(context, manager, ids);
        manager.notifyAppWidgetViewDataChanged(ids, R.id.list_items);
    }

    @SuppressWarnings("deprecation")
    static void render(Context context, AppWidgetManager manager, int[] ids) {
        int count = WidgetStore.wishes(context).size();
        String name = WidgetStore.data(context).optString("name", "");
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_list);
            Intent service = new Intent(context, ListWidgetService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
            service.setData(Uri.parse(service.toUri(Intent.URI_INTENT_SCHEME)));
            views.setRemoteAdapter(R.id.list_items, service);
            views.setEmptyView(R.id.list_items, R.id.list_empty);
            views.setTextViewText(R.id.list_kicker, (name.isEmpty() ? "The Wishlist" : name + "’s wishlist") + " · " + count + " wanted");
            views.setViewVisibility(R.id.list_empty, count == 0 ? View.VISIBLE : View.GONE);

            Intent template = new Intent(Intent.ACTION_VIEW).setClass(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
            views.setPendingIntentTemplate(R.id.list_items, PendingIntent.getActivity(context, 7000 + id, template, flags));
            views.setOnClickPendingIntent(R.id.list_add, WidgetStore.open(context, "thewishlist://new"));
            views.setOnClickPendingIntent(R.id.list_header, WidgetStore.open(context, "thewishlist://open"));
            views.setOnClickPendingIntent(R.id.list_empty, WidgetStore.open(context, "thewishlist://new"));
            manager.updateAppWidget(id, views);
        }
    }
}
