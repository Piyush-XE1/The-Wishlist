package com.piyushxe1.thewishlist;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Supplies the rows of the list widget. */
public class ListWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Rows(getApplicationContext());
    }

    private static final class Rows implements RemoteViewsFactory {
        private final Context context;
        private List<JSONObject> wishes = new ArrayList<>();

        Rows(Context context) {
            this.context = context;
        }

        @Override public void onCreate() { wishes = WidgetStore.wishes(context); }
        @Override public void onDataSetChanged() { wishes = WidgetStore.wishes(context); }
        @Override public void onDestroy() { wishes.clear(); }
        @Override public int getCount() { return wishes.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int position) { return position < wishes.size() ? wishes.get(position).optString("id").hashCode() : position; }
        @Override public boolean hasStableIds() { return true; }

        @Override
        public RemoteViews getViewAt(int position) {
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_list_item);
            if (position >= wishes.size()) return row;
            JSONObject wish = wishes.get(position);
            row.setTextViewText(R.id.item_title, wish.optString("title"));
            row.setTextColor(R.id.item_dot, WidgetStore.color(wish));
            if (wish.isNull("price")) {
                row.setTextViewText(R.id.item_meta, "someday");
                row.setViewVisibility(R.id.item_progress, View.GONE);
            } else {
                int percent = WidgetStore.percent(wish);
                row.setTextViewText(R.id.item_meta, percent >= 100 ? "ready ✦" : percent + "%");
                row.setViewVisibility(R.id.item_progress, View.VISIBLE);
                row.setProgressBar(R.id.item_progress, 100, percent, false);
            }
            Intent fill = new Intent().setData(Uri.parse("thewishlist://wish/" + Uri.encode(wish.optString("id"))));
            row.setOnClickFillInIntent(R.id.item_root, fill);
            return row;
        }
    }
}
