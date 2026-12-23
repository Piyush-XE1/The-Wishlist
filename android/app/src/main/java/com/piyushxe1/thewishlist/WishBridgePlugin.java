package com.piyushxe1.thewishlist;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** The web app's window onto Android: widgets, launcher shortcuts, incoming shares and settings screens. */
@CapacitorPlugin(name = "WishBridge")
public class WishBridgePlugin extends Plugin {
    private static WishBridgePlugin instance;
    private static JSObject pendingShare;

    @Override
    public void load() {
        instance = this;
    }

    /** Called by MainActivity when a share arrives; delivered now if the web app is listening, else kept for getPendingShare. */
    static synchronized void deliverShare(JSObject share) {
        if (instance != null && instance.hasListeners("shareReceived")) {
            instance.notifyListeners("shareReceived", share, true);
        } else {
            pendingShare = share;
        }
    }

    @PluginMethod
    public void getPendingShare(PluginCall call) {
        JSObject result;
        synchronized (WishBridgePlugin.class) {
            result = pendingShare != null ? pendingShare : new JSObject();
            result.put("present", pendingShare != null);
            pendingShare = null;
        }
        call.resolve(result);
    }

    @PluginMethod
    public void updateWidgets(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("Missing widget data");
            return;
        }
        final Context context = getContext().getApplicationContext();
        getBridge().execute(() -> {
            try {
                WidgetStore.save(context, data);
                call.resolve();
            } catch (Exception error) {
                call.reject("Could not update widgets", error);
            }
        });
    }

    @PluginMethod
    public void setShortcuts(PluginCall call) {
        Context context = getContext();
        try {
            JSArray items = call.getArray("shortcuts", new JSArray());
            List<ShortcutInfoCompat> shortcuts = new ArrayList<>();
            int max = Math.min(2, ShortcutManagerCompat.getMaxShortcutCountPerActivity(context) - 3);
            for (int i = 0; i < items.length() && i < max; i++) {
                JSONObject item = items.getJSONObject(i);
                String id = item.getString("id");
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("thewishlist://wish/" + Uri.encode(id)), context, MainActivity.class);
                shortcuts.add(new ShortcutInfoCompat.Builder(context, "wish_" + id)
                    .setShortLabel(item.optString("title", "Wish"))
                    .setLongLabel(item.optString("title", "Wish") + " · " + item.optString("subtitle", ""))
                    .setIcon(IconCompat.createWithResource(context, R.drawable.ic_shortcut_star))
                    .setIntent(intent)
                    .setRank(i)
                    .build());
            }
            ShortcutManagerCompat.setDynamicShortcuts(context, shortcuts);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not update shortcuts", error);
        }
    }

    @PluginMethod
    public void requestPinWidget(PluginCall call) {
        Context context = getContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        String kind = call.getString("kind", "spotlight");
        Class<?> provider = "pulse".equals(kind) ? PulseWidget.class : "list".equals(kind) ? ListWidget.class : SpotlightWidget.class;
        JSObject result = new JSObject();
        boolean supported = manager.isRequestPinAppWidgetSupported();
        if (supported) manager.requestPinAppWidget(new ComponentName(context, provider), null, null);
        result.put("supported", supported);
        call.resolve(result);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }
}
