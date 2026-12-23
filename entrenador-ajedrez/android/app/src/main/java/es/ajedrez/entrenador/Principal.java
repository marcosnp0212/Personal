package es.ajedrez.entrenador;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

/** La app web va dentro del APK. Esta clase la sirve, pide las partidas a chess.com y pone lo que un WebView no trae. */
public class Principal extends Activity {
    // Dominio que Android reserva para contenido local: nada de esto sale a la red.
    private static final String HOST = "appassets.androidplatform.net", INICIO = "https://" + HOST + "/index.html";
    private static final Pattern RUTA_CC = Pattern.compile("/cc/[A-Za-z0-9_%-]+/games/(archives|\\d{4}/\\d{2})");
    private static final int ABRIR = 1, GUARDAR = 2;
    private WebView web;
    private ValueCallback<Uri[]> elegido;
    private String porGuardar, compartido;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (b == null) compartido = texto(getIntent());
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fondo));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Nativo(), "Nativo");
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (elegido != null) elegido.onReceiveValue(null);
                elegido = cb;
                // Android no conoce .pgn: se deja elegir cualquier archivo.
                return lanza(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), ABRIR);
            }
        });
        setContentView(web);
        web.loadUrl(INICIO);
    }

    private static String texto(Intent i) {
        return i != null && Intent.ACTION_SEND.equals(i.getAction()) ? i.getStringExtra(Intent.EXTRA_TEXT) : null;
    }

    private boolean lanza(Intent i, int codigo) {
        try { startActivityForResult(i, codigo); return true; }
        catch (ActivityNotFoundException e) {
            if (codigo == ABRIR && elegido != null) { elegido.onReceiveValue(null); elegido = null; }
            aviso("No hay ninguna app para archivos.");
            return true;
        }
    }
    private void aviso(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String t = texto(i);
        if (t != null) { compartido = t; web.evaluateJavascript("window.alCompartir&&alCompartir()", null); }
    }

    @Override protected void onActivityResult(int codigo, int res, Intent d) {
        super.onActivityResult(codigo, res, d);
        Uri u = res == RESULT_OK && d != null ? d.getData() : null;
        if (codigo == ABRIR && elegido != null) { elegido.onReceiveValue(u == null ? null : new Uri[]{u}); elegido = null; }
        if (codigo == GUARDAR) {
            if (u != null && porGuardar != null)
                try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { o.write(porGuardar.getBytes(StandardCharsets.UTF_8)); aviso("Copia guardada."); }
                catch (IOException | RuntimeException e) { aviso("No he podido guardar la copia."); }
            porGuardar = null;
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.atrasApp&&atrasApp())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    private class Nativo {
        @JavascriptInterface public void guarda(String nombre, String datos) {
            runOnUiThread(() -> {
                porGuardar = datos;
                lanza(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, nombre), GUARDAR);
            });
        }
        @JavascriptInterface public void despierta(boolean si) {
            runOnUiThread(() -> {
                if (si) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        /** Lo que se compartió con la app; se entrega una sola vez. */
        @JavascriptInterface public String compartido() { String t = compartido; compartido = null; return t; }
    }

    private class Cliente extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            if ("https".equals(r.getUrl().getScheme()))
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { aviso("No hay navegador."); }
            return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getEncodedPath();
            if (p != null && RUTA_CC.matcher(p).matches()) return chessCom(p.substring(4));
            try { return resp(tipo(p), 200, "OK", getAssets().open("www" + p)); }
            catch (IOException e) { return resp("text/plain", 404, "Not Found", vacio()); }
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    }

    private static InputStream vacio() { return new ByteArrayInputStream(new byte[0]); }
    private static WebResourceResponse resp(String tipo, int cod, String txt, InputStream in) {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        return new WebResourceResponse(tipo, "utf-8", cod, txt, h, in);
    }
    private static String tipo(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "text/plain";
    }

    /** Pide a la API pública de chess.com. Aquí no se aplica CORS. */
    private static WebResourceResponse chessCom(String ruta) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("https://api.chess.com/pub/player/" + ruta).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "EntrenadorAjedrez/1.0 (Android)");
            c.setRequestProperty("Accept", "application/json");
            int cod = c.getResponseCode();
            if (cod == 200) {
                String t = c.getContentType();
                return resp(t != null && t.contains("json") ? "application/json" : "text/plain", 200, "OK", c.getInputStream());
            }
            c.disconnect();
            return resp("text/plain", cod >= 400 && cod < 600 ? cod : 502, "Error", vacio());
        } catch (IOException e) {
            if (c != null) c.disconnect();
            return resp("text/plain", 502, "Error", vacio());
        }
    }
}
