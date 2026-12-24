package es.ajedrez.entrenador;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Recordatorio de la sesión diaria: a tu hora habitual y a las 21:00, solo si ese día falta la sesión. */
public class Recordar extends BroadcastReceiver {
    static final int NOCHE = 21 * 60, FIN = 23 * 60 + 30;

    @Override public void onReceive(Context c, Intent i) {
        PendingResult r = goAsync();
        new Thread(() -> { try { mira(c); } finally { r.finish(); } }).start();
    }

    /** 0 = nada, 1 = aviso de tu hora, 2 = aviso de las 21:00. */
    static int toca(int ahora, int hora, boolean hecho, boolean ya1, boolean ya2) {
        if (hecho || ahora >= FIN) return 0;
        if (ahora >= NOCHE) return ya2 || (ya1 && hora >= NOCHE - 60) ? 0 : 2;
        return hora >= 0 && ahora >= hora && ahora < hora + 120 && !ya1 ? 1 : 0;
    }

    /** Minuto del día del próximo aviso; pasado de 1440 = mañana. */
    static int proximo(int ahora, int hora) {
        if (hora >= 0 && hora < NOCHE && ahora < hora) return hora;
        if (ahora < NOCHE) return NOCHE;
        return 1440 + (hora >= 0 && hora < NOCHE ? hora : NOCHE);
    }

    /** Deja puesta la próxima alarma sin avisar de nada: la app está abierta. */
    static void programa(Context c) {
        try {
            JSONObject o = new JSONObject(Fondo.datos(c).getString("fondo", "{}")), p = o.optJSONObject("plan");
            alarma(c, p == null ? -1 : p.optInt("hora", -1), p != null && o.optBoolean("dia"));
        } catch (JSONException e) { android.util.Log.w("Ajedrez", "recordatorio", e); }
    }

    static synchronized void mira(Context c) {
        try {
            SharedPreferences s = Fondo.datos(c);
            JSONObject o = new JSONObject(s.getString("fondo", "{}")), p = o.optJSONObject("plan");
            if (p == null || !o.optBoolean("dia")) { alarma(c, -1, false); return; }
            LocalDate d = LocalDate.now();
            LocalTime t = LocalTime.now();
            String hoy = d.toString();
            int hora = p.optInt("hora", -1);
            int k = toca(t.getHour() * 60 + t.getMinute(), hora, hoy.equals(p.optString("hecho")), hoy.equals(s.getString("rec1", "")), hoy.equals(s.getString("rec2", "")));
            if (k > 0 && hechaFuera(o.optJSONObject("nube"), hoy)) {
                p.put("hecho", hoy).put("dia", hoy).put("racha", 0);
                s.edit().putString("fondo", o.toString()).apply();
                k = 0;
            }
            if (k > 0) {
                boolean deHoy = hoy.equals(p.optString("dia")), sigue = deHoy || d.minusDays(1).toString().equals(p.optString("hecho"));
                int r = sigue ? p.optInt("racha") : 0;
                String q = deHoy ? p.optString("quedan") : "";
                Fondo.avisa(c, 2, "Sesión diaria", r > 1 ? "Racha de " + r + " días: ¿seguimos?" : "Tu sesión de ajedrez",
                    q.isEmpty() ? "Si hoy vas justo, elige la de 10 minutos." : "Te queda: " + q + ".", "entrenar");
                s.edit().putString("rec" + k, hoy).apply();
            }
            alarma(c, hora, true);
        } catch (JSONException e) { android.util.Log.w("Ajedrez", "recordatorio", e); }
    }

    /** ¿Se acabó la sesión de hoy en otro dispositivo? Si no se puede saber, se avisa igual. */
    private static boolean hechaFuera(JSONObject n, String hoy) {
        if (n == null || !n.optString("r").matches("[\\w.-]+/[\\w.-]+")) return false;
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL("https://api.github.com/repos/" + n.optString("r") + "/contents/progreso.json").openConnection();
            h.setConnectTimeout(3000);
            h.setReadTimeout(4000);
            h.setInstanceFollowRedirects(false);
            h.setRequestProperty("Authorization", "Bearer " + n.optString("c"));
            h.setRequestProperty("Accept", "application/vnd.github.raw+json");
            if (h.getResponseCode() != 200) return false;
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream i = h.getInputStream()) { byte[] t = new byte[16384]; for (int x; (x = i.read(t)) > 0; ) b.write(t, 0, x); }
            return hecha(new JSONObject(b.toString("UTF-8")).optJSONArray("ajustes"), hoy);
        } catch (IOException | JSONException e) { return false; }
        finally { if (h != null) h.disconnect(); }
    }
    static boolean hecha(JSONArray a, String hoy) {
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject d = a.optJSONObject(i);
            if (d != null && ("dia-" + hoy).equals(d.optString("id"))) return d.optLong("fin") > 0;
        }
        return false;
    }

    private static void alarma(Context c, int hora, boolean pon) {
        AlarmManager a = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 9, new Intent(c, Recordar.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (!pon) { a.cancel(pi); return; }
        LocalTime t = LocalTime.now();
        LocalDateTime x = LocalDate.now().atStartOfDay();
        int m = proximo(t.getHour() * 60 + t.getMinute(), hora);
        x = x.toLocalDate().plusDays(m / 1440).atTime(m % 1440 / 60, m % 60);
        long ms = x.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        // Sin hora exacta, Android puede retrasarla hasta una hora.
        if (android.os.Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi);
        else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi);
    }
}
