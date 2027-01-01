package com.rmation;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.net.*;

public class MainActivity extends Activity {
    WebView web; ValueCallback<Uri[]> picker;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        // ask for the fastest refresh rate (120Hz where the screen has it)
        Display d = getWindowManager().getDefaultDisplay();
        Display.Mode best = d.getMode();
        for (Display.Mode m : d.getSupportedModes())
            if (m.getPhysicalWidth() == best.getPhysicalWidth() && m.getRefreshRate() > best.getRefreshRate()) best = m;
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.preferredDisplayModeId = best.getModeId();
        getWindow().setAttributes(p);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams fp) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("*/*"), 1);
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override protected void onActivityResult(int q, int r, Intent i) {
        if (picker != null) picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r, i));
        picker = null;
    }

    class Bridge {
        // Roblox APIs block file:// pages (CORS), so requests go through Java
        @JavascriptInterface public void request(int id, String url, String body) {
            new Thread(() -> {
                int status = 0; byte[] out = new byte[0];
                try {
                    URL u = new URL(url);
                    String h = u.getHost();
                    if (!u.getProtocol().equals("https") || !(h.endsWith(".roblox.com") || h.endsWith(".rbxcdn.com"))) throw new IOException("blocked");
                    HttpURLConnection c = (HttpURLConnection) u.openConnection();
                    c.setConnectTimeout(15000); c.setReadTimeout(20000);
                    if (body.length() > 0) {
                        c.setDoOutput(true);
                        c.setRequestProperty("Content-Type", "application/json");
                        c.getOutputStream().write(body.getBytes("UTF-8"));
                    }
                    status = c.getResponseCode();
                    InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    byte[] buf = new byte[16384]; int n;
                    while (in != null && (n = in.read(buf)) > 0) o.write(buf, 0, n);
                    out = o.toByteArray();
                } catch (Exception e) { status = 0; }
                String js = "__res(" + id + "," + status + ",'" + Base64.encodeToString(out, Base64.NO_WRAP) + "')";
                runOnUiThread(() -> web.evaluateJavascript(js, null));
            }).start();
        }

        @JavascriptInterface public void save(String name, String text) {
            String msg = "Saved to Download/RMation/" + name;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                v.put(MediaStore.Downloads.RELATIVE_PATH, "Download/RMation");
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(text.getBytes("UTF-8")); }
            } catch (Exception e) { msg = "Save failed: " + e.getMessage(); }
            String m = msg;
            runOnUiThread(() -> Toast.makeText(MainActivity.this, m, Toast.LENGTH_LONG).show());
        }
    }
}
