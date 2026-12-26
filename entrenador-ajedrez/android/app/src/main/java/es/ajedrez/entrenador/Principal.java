package es.ajedrez.entrenador;

import android.view.View;
import android.graphics.drawable.ColorDrawable;
import android.content.res.Configuration;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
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
    private static final Pattern RUTA_CC = Pattern.compile("/cc/[A-Za-z0-9_%-]+/(stats|games/(archives|\\d{4}/\\d{2}(/pgn)?))");
    private static final int ABRIR = 1, GUARDAR = 2, COPIA = 3;
    private WebView web;
    private ValueCallback<Uri[]> elegido;
    private String porGuardar, compartido;
    private volatile boolean puesta;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (b == null) compartido = texto(getIntent());
        Fondo.programa(this);
        web = new WebView(this);
        pintaBarras(Fondo.datos(this).getString("tema", "light"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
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
        // La pantalla de entrada (el logo) se queda hasta que hay algo que enseñar, y como mucho un segundo: así no sale en blanco.
        long hasta = android.os.SystemClock.uptimeMillis() + 1000;
        web.getViewTreeObserver().addOnPreDrawListener(new android.view.ViewTreeObserver.OnPreDrawListener() {
            @Override public boolean onPreDraw() {
                if (!puesta && android.os.SystemClock.uptimeMillis() < hasta) { web.postInvalidateDelayed(30); return false; }
                web.getViewTreeObserver().removeOnPreDrawListener(this);
                return true;
            }
        });
        web.loadUrl(INICIO);
    }

    /** Barras del sistema y fondo: "light", "dark" o "" para seguir al sistema. */
    private void pintaBarras(String tema) {
        boolean noche = tema.isEmpty() ? (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES : tema.equals("dark");
        if (Build.VERSION.SDK_INT >= 31) getSplashScreen().setSplashScreenTheme(noche ? R.style.TemaNoche : R.style.Tema);
        int color = noche ? 0xff0f1626 : 0xffffffff, claras = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        web.setBackgroundColor(color);
        getWindow().setBackgroundDrawable(new ColorDrawable(color));
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        View v = getWindow().getDecorView();
        v.setSystemUiVisibility(noche ? v.getSystemUiVisibility() & ~claras : v.getSystemUiVisibility() | claras);
    }

    private static String texto(Intent i) {
        if (i != null && i.hasExtra("ir")) return "ir:" + i.getStringExtra("ir");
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
                aviso(escribe(u, porGuardar) ? "Copia guardada." : "No he podido guardar la copia.");
            porGuardar = null;
        }
        if (codigo == COPIA && u != null) {
            try {
                getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                Fondo.datos(Principal.this).edit().putString("copia", u.toString()).apply();
                web.evaluateJavascript("copiaElegida()", null);
            } catch (SecurityException e) { aviso("Ese sitio no permite copias automáticas. Elige otro."); }
        }
    }

    /** Escribe en el archivo elegido; con "wt" se sustituye entero. */
    private boolean escribe(Uri u, String t) {
        try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { o.write(t.getBytes(StandardCharsets.UTF_8)); return true; }
        catch (IOException | RuntimeException e) { return false; }
    }
    @Override protected void onResume() { super.onResume(); getSystemService(NotificationManager.class).cancelAll(); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.atrasApp&&atrasApp())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    private class Nativo {
        @JavascriptInterface public void listo() { puesta = true; web.postInvalidate(); }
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
        /** Manda el texto a la app de Claude o, si no está, a la que se elija. */
        @JavascriptInterface public void comparte(String t) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t);
            runOnUiThread(() -> {
                try { startActivity(new Intent(i).setPackage("com.anthropic.claude")); }
                catch (ActivityNotFoundException e) { startActivity(Intent.createChooser(i, null)); }
            });
        }
        @JavascriptInterface public void fondo(String json) { Fondo.datos(Principal.this).edit().putString("fondo", json).apply(); Recordar.programa(Principal.this); }
        @JavascriptInterface public void tema(String t) {
            Fondo.datos(Principal.this).edit().putString("tema", t).apply();
            runOnUiThread(() -> pintaBarras(t));
        }
        /** patron: milisegundos separados por comas, vibrar y callar por turnos. fuerza: de 1 a 255. */
        @JavascriptInterface public void vibra(String patron, int fuerza) {
            Vibrator v = getSystemService(Vibrator.class);
            if (v == null || !v.hasVibrator()) return;
            String[] p = patron.split(",");
            long[] t = new long[p.length + 1];
            int[] a = new int[p.length + 1];
            for (int i = 0; i < p.length; i++) { t[i + 1] = Math.min(400, Long.parseLong(p[i])); a[i + 1] = i % 2 == 0 ? Math.max(1, Math.min(255, fuerza)) : 0; }
            v.vibrate(VibrationEffect.createWaveform(t, a, -1));
        }
        @JavascriptInterface public String marca() { return Build.MANUFACTURER; }
        /** Ficha de la app en los ajustes de Android: batería, avisos e inicio automático. */
        @JavascriptInterface public void permisos() {
            runOnUiThread(() -> startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));
        }
        @JavascriptInterface public void permiso() {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1));
        }
        @JavascriptInterface public void eligeCopia(String nombre) {
            runOnUiThread(() -> lanza(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, nombre), COPIA));
        }
        @JavascriptInterface public boolean hayCopia() { return Fondo.datos(Principal.this).contains("copia"); }
        @JavascriptInterface public void dejaCopia() { Fondo.datos(Principal.this).edit().remove("copia").apply(); }
        @JavascriptInterface public boolean copiaEn(String t) {
            String u = Fondo.datos(Principal.this).getString("copia", null);
            return u != null && escribe(Uri.parse(u), t);
        }
        @JavascriptInterface public int version() {
            try { return (int) getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode(); }
            catch (PackageManager.NameNotFoundException | NoSuchMethodError e) { return Integer.MAX_VALUE; }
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
            if ("/cc/guardado".equals(p))
                try { return resp("application/json", 200, "OK", openFileInput(Fondo.GUARDADO)); }
                catch (IOException e) { return resp("text/plain", 404, "Not Found", vacio()); }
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

    static HttpURLConnection pide(String ruta) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL("https://api.chess.com/pub/player/" + ruta).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "EntrenadorAjedrez/1.0 (Android)");
        c.setRequestProperty("Accept", ruta.endsWith("/pgn") ? "*/*" : "application/json");
        return c;
    }

    /** Como pide(), con dos reintentos: al volver a la app o con la pantalla apagada, la conexión tarda un momento en despertar. */
    static HttpURLConnection insiste(String ruta) throws IOException {
        for (int i = 0; ; i++) {
            HttpURLConnection c = pide(ruta);
            try {
                if (c.getResponseCode() < 500 || i == 2) return c;
                c.disconnect();
            } catch (IOException e) {
                c.disconnect();
                if (i == 2) throw e;
            }
            try { Thread.sleep(700L * (i + 1)); } catch (InterruptedException e) { throw new IOException(e); }
        }
    }

    /** Pide a la API pública de chess.com. Aquí no se aplica CORS. */
    private static WebResourceResponse chessCom(String ruta) {
        HttpURLConnection c = null;
        try {
            c = insiste(ruta);
            int cod = c.getResponseCode();
            if (cod == 200) {
                String t = c.getContentType();
                WebResourceResponse w = resp(t != null && t.contains("json") ? "application/json" : "text/plain", 200, "OK", c.getInputStream());
                // la página necesita saber cuándo hizo chess.com esta copia
                for (String k : new String[]{"Last-Modified", "Age"}) { String l = c.getHeaderField(k); if (l != null) w.getResponseHeaders().put(k, l); }
                return w;
            }
            c.disconnect();
            return resp("text/plain", cod >= 400 && cod < 600 ? cod : 502, "Error", vacio());
        } catch (IOException e) {
            if (c != null) c.disconnect();
            return resp("text/plain", 502, "Error", vacio());
        }
    }
}
