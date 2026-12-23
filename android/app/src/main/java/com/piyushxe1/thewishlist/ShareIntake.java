package com.piyushxe1.thewishlist;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.util.Log;

import com.getcapacitor.JSObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.concurrent.Executors;

/** Turns "Share → The Wishlist" from any app (a link, some text, a photo) into a new-wish draft. */
final class ShareIntake {
    interface Callback { void onShare(JSObject share); }

    private ShareIntake() {}

    static boolean isShare(Intent intent) {
        return intent != null && Intent.ACTION_SEND.equals(intent.getAction());
    }

    @SuppressWarnings("deprecation")
    static void read(Context context, Intent intent, Callback callback) {
        final String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        if (subject == null) subject = intent.getStringExtra(Intent.EXTRA_TITLE);
        final String title = subject;
        final String type = intent.getType() == null ? "" : intent.getType();
        final Uri stream = Build.VERSION.SDK_INT >= 33
            ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class)
            : (Uri) intent.getParcelableExtra(Intent.EXTRA_STREAM);
        final Context app = context.getApplicationContext();
        Executors.newSingleThreadExecutor().execute(() -> {
            JSObject share = new JSObject();
            if (title != null) share.put("title", title);
            if (text != null) {
                share.put("text", text);
                java.util.regex.Matcher link = android.util.Patterns.WEB_URL.matcher(text);
                if (link.find()) share.put("url", link.group());
            }
            if (stream != null && type.startsWith("image/")) {
                String image = encodeImage(app, stream);
                if (image != null) share.put("image", image);
            }
            callback.onShare(share);
        });
    }

    /** Down-sample a shared photo to at most 1200px and return it as a JPEG data URL. */
    private static String encodeImage(Context context, Uri uri) {
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            try (InputStream input = context.getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(input, null, bounds); }
            int sample = 1;
            while (Math.max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= 1200) sample *= 2;
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inSampleSize = sample;
            Bitmap bitmap;
            try (InputStream input = context.getContentResolver().openInputStream(uri)) { bitmap = BitmapFactory.decodeStream(input, null, options); }
            if (bitmap == null) return null;
            float scale = Math.min(1f, 1200f / Math.max(bitmap.getWidth(), bitmap.getHeight()));
            if (scale < 1f) bitmap = Bitmap.createScaledBitmap(bitmap, Math.round(bitmap.getWidth() * scale), Math.round(bitmap.getHeight() * scale), true);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.JPEG, 82, out);
            return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception error) {
            Log.w("WishShare", "Could not read the shared picture", error);
            return null;
        }
    }
}
