package com.piyushxe1.thewishlist;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.net.Uri;
import android.util.Base64;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Shared state between the web app and the home screen widgets: the latest wishlist snapshot and cached pictures. */
public final class WidgetStore {
    private static final String TAG = "WishWidgets";
    private static final String PREFS = "wishlist_widgets";
    private static final String KEY_DATA = "data";
    private static final int IMAGE_PX = 288;
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();

    private WidgetStore() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Save a snapshot from the web layer. Uploaded (data:) pictures are written to files so the snapshot stays small. */
    static void save(Context context, String json) throws Exception {
        JSONObject data = new JSONObject(json);
        JSONArray wishes = data.optJSONArray("wishes");
        List<String> remote = new ArrayList<>();
        java.util.Set<String> used = new java.util.HashSet<>();
        if (wishes != null) {
            for (int i = 0; i < wishes.length(); i++) {
                JSONObject wish = wishes.getJSONObject(i);
                String image = wish.optString("image", "");
                if (image.startsWith("data:")) {
                    String key = sha1(image);
                    File file = imageFile(context, key);
                    if (!file.exists()) {
                        try {
                            byte[] bytes = Base64.decode(image.substring(image.indexOf(',') + 1), Base64.DEFAULT);
                            writeRounded(BitmapFactory.decodeByteArray(bytes, 0, bytes.length), file);
                        } catch (Exception error) {
                            Log.w(TAG, "Could not store an uploaded picture", error);
                        }
                    }
                    wish.put("image", "cache:" + key);
                    used.add(key);
                } else if (image.startsWith("photo:")) {
                    // A photo the app keeps as a file in its own storage.
                    String name = new File(image.substring(6)).getName();
                    String key = "p-" + sha1(name);
                    File file = imageFile(context, key);
                    if (!file.exists()) {
                        try {
                            File photo = new File(new File(context.getFilesDir(), "photos"), name);
                            BitmapFactory.Options options = new BitmapFactory.Options();
                            options.inSampleSize = 2;
                            writeRounded(BitmapFactory.decodeFile(photo.getAbsolutePath(), options), file);
                        } catch (Exception error) {
                            Log.w(TAG, "Could not read a stored photo", error);
                        }
                    }
                    wish.put("image", "cache:" + key);
                    used.add(key);
                } else if (image.startsWith("http")) {
                    remote.add(image);
                    used.add(sha1(image));
                }
            }
        }
        prefs(context).edit().putString(KEY_DATA, data.toString()).apply();
        refreshAll(context);
        forgetUnused(context, used);
        if (!remote.isEmpty()) {
            final Context app = context.getApplicationContext();
            IO.execute(() -> {
                boolean fetched = false;
                for (String url : remote) fetched |= download(app, url);
                if (fetched) refreshAll(app);
            });
        }
    }

    static JSONObject data(Context context) {
        try {
            return new JSONObject(prefs(context).getString(KEY_DATA, "{}"));
        } catch (Exception error) {
            return new JSONObject();
        }
    }

    static List<JSONObject> wishes(Context context) {
        List<JSONObject> out = new ArrayList<>();
        JSONArray array = data(context).optJSONArray("wishes");
        if (array == null) return out;
        for (int i = 0; i < array.length(); i++) {
            JSONObject wish = array.optJSONObject(i);
            if (wish != null) out.add(wish);
        }
        return out;
    }

    // ---------- pictures ----------
    static File imageFile(Context context, String key) {
        File dir = new File(context.getFilesDir(), "widget-images");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, key + ".png");
    }

    /** Delete cached widget pictures no wish shows any more, so the folder does not keep growing. */
    private static void forgetUnused(Context context, java.util.Set<String> used) {
        File dir = new File(context.getFilesDir(), "widget-images");
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File file : files) {
            String name = file.getName();
            if (name.endsWith(".png") && !used.contains(name.substring(0, name.length() - 4))) file.delete();
        }
    }

    static String imageKey(String image) {
        if (image == null || image.isEmpty()) return null;
        return image.startsWith("cache:") ? image.substring(6) : sha1(image);
    }

    /** The cached, rounded picture for a wish, or null when it is not available yet. */
    static Bitmap picture(Context context, JSONObject wish) {
        String key = imageKey(wish.optString("image", ""));
        if (key == null) return null;
        File file = imageFile(context, key);
        return file.exists() ? BitmapFactory.decodeFile(file.getAbsolutePath()) : null;
    }

    private static boolean download(Context context, String url) {
        File file = imageFile(context, sha1(url));
        if (file.exists()) return false;
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(12000);
            connection.setInstanceFollowRedirects(true);
            try (InputStream input = connection.getInputStream()) {
                BitmapFactory.Options options = new BitmapFactory.Options();
                options.inSampleSize = 2;
                Bitmap bitmap = BitmapFactory.decodeStream(input, null, options);
                if (bitmap == null) return false;
                writeRounded(bitmap, file);
                return true;
            }
        } catch (Exception error) {
            Log.w(TAG, "Could not fetch a widget picture", error);
            return false;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    /** Centre-crop to a square, scale down and round the corners so it looks right inside any widget. */
    private static void writeRounded(Bitmap source, File file) throws Exception {
        if (source == null) return;
        int side = Math.min(source.getWidth(), source.getHeight());
        Bitmap square = Bitmap.createBitmap(source, (source.getWidth() - side) / 2, (source.getHeight() - side) / 2, side, side);
        Bitmap scaled = Bitmap.createScaledBitmap(square, IMAGE_PX, IMAGE_PX, true);
        Bitmap out = Bitmap.createBitmap(IMAGE_PX, IMAGE_PX, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setShader(new BitmapShader(scaled, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        float radius = IMAGE_PX * 0.22f;
        canvas.drawRoundRect(new RectF(0, 0, IMAGE_PX, IMAGE_PX), radius, radius, paint);
        try (FileOutputStream stream = new FileOutputStream(file)) {
            out.compress(Bitmap.CompressFormat.PNG, 100, stream);
        }
    }

    // ---------- refreshing and intents ----------
    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] spotlight = manager.getAppWidgetIds(new ComponentName(context, SpotlightWidget.class));
        if (spotlight.length > 0) SpotlightWidget.render(context, manager, spotlight);
        int[] pulse = manager.getAppWidgetIds(new ComponentName(context, PulseWidget.class));
        if (pulse.length > 0) PulseWidget.render(context, manager, pulse);
        int[] list = manager.getAppWidgetIds(new ComponentName(context, ListWidget.class));
        if (list.length > 0) {
            ListWidget.render(context, manager, list);
            manager.notifyAppWidgetViewDataChanged(list, R.id.list_items);
        }
    }

    /** Opens the app at a deep link such as thewishlist://wish/w1. */
    static PendingIntent open(Context context, String uri) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(uri), context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, uri.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** An amount in the currency chosen in the app (falls back to the phone's own). */
    static String money(Context context, double value) {
        NumberFormat format = NumberFormat.getCurrencyInstance(Locale.getDefault());
        try {
            String code = data(context).optString("currency", "");
            if (!code.isEmpty()) format.setCurrency(java.util.Currency.getInstance(code));
        } catch (Exception ignored) {
            // Unknown code: keep the phone's currency.
        }
        format.setMaximumFractionDigits(0);
        format.setMinimumFractionDigits(0);
        return format.format(value);
    }

    static int percent(JSONObject wish) {
        if (wish.isNull("price")) return 0;
        double price = wish.optDouble("price", 0);
        return price > 0 ? (int) Math.min(100, Math.round(wish.optDouble("saved", 0) / price * 100)) : 0;
    }

    static int color(JSONObject wish) {
        try {
            return android.graphics.Color.parseColor(wish.optString("color", "#c9694e"));
        } catch (Exception error) {
            return 0xFFC9694E;
        }
    }

    static String sha1(String value) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-1").digest(value.getBytes("UTF-8"));
            StringBuilder out = new StringBuilder();
            for (byte b : hash) out.append(String.format(Locale.US, "%02x", b));
            return out.toString();
        } catch (Exception error) {
            return Integer.toHexString(value.hashCode());
        }
    }
}
