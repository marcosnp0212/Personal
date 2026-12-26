package es.ajedrez.entrenador;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Cada cuarto de hora, más o menos (Android no deja menos): avisa de partidas nuevas y repasa el recordatorio de la sesión diaria. */
public class Fondo extends JobService {
    /** Partidas encontradas con la app cerrada; la página las recoge al abrirse. */
    static final String GUARDADO = "cc-guardado.json";
    private static final int TAREA = 1, PARTIDAS = 1;
    private static final long CADA = 900_000L;
    private volatile boolean parada;

    static SharedPreferences datos(Context c) { return c.getSharedPreferences("app", MODE_PRIVATE); }

    static void programa(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        JobInfo ya = j.getPendingJob(TAREA);
        if (ya == null || ya.getIntervalMillis() != CADA)
            j.schedule(new JobInfo.Builder(TAREA, new ComponentName(c, Fondo.class)).setPeriodic(CADA)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    @Override public boolean onStartJob(JobParameters p) {
        parada = false;
        new Thread(() -> {
            try { mira(); } catch (JSONException | RuntimeException e) { android.util.Log.w("Ajedrez", "tarea de fondo", e); }
            if (!parada) jobFinished(p, false);
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { parada = true; return false; }

    private void mira() throws JSONException {
        SharedPreferences s = datos(this);
        String cfg = s.getString("fondo", null);
        if (cfg == null) return;
        JSONObject o = new JSONObject(cfg);
        Recordar.mira(this);
        String u = o.optString("usuario");
        if (!o.optBoolean("nuevas") || !u.matches("[a-z0-9_-]+")) return;
        long desde = Math.max(o.optLong("visto"), s.getLong("avisado", 0));
        // Las estadísticas dicen cuándo acabó la última partida puntuada. La lista solo se pide si hay algo nuevo: chess.com la congela
        // cinco minutos cada vez que alguien la pide, y gastarla aquí retrasaría la siguiente partida.
        JSONObject e = baja(u + "/stats");
        if (e == null || Nuevas.ultimaDe(e, o.optJSONArray("no")) <= desde) return;
        // Se cuenta desde lo último visto en la app; "avisado" solo evita repetir el mismo aviso.
        Nuevas v = new Nuevas();
        JSONArray g = new JSONArray();
        LocalDate utc = LocalDate.now(ZoneOffset.UTC);
        for (String m : Nuevas.meses(YearMonth.from(utc), utc.getDayOfMonth())) {
            JSONObject j = baja(u + "/games/" + m);
            if (j != null) v.suma(j, u, o.optLong("visto"), o.optJSONArray("no"));
            if (j != null) Nuevas.junta(g, j, o.optLong("visto"));
        }
        if (g.length() > 0)
            try (OutputStream f = openFileOutput(GUARDADO, MODE_PRIVATE)) { f.write(new JSONObject().put("u", u).put("games", g).toString().getBytes(StandardCharsets.UTF_8)); }
            catch (IOException x) { android.util.Log.w("Ajedrez", "guardar partidas", x); }
        if (v.n == 0 || v.ultima <= desde || parada) return;
        avisa(this, PARTIDAS, "Partidas nuevas", v.titulo(), v.texto(), null);
        s.edit().putLong("avisado", v.ultima).apply();
    }

    private static JSONObject baja(String ruta) {
        HttpURLConnection c = null;
        try {
            c = Principal.insiste(ruta);
            if (c.getResponseCode() != 200) return null;
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream i = c.getInputStream()) { byte[] t = new byte[16384]; for (int n; (n = i.read(t)) > 0; ) b.write(t, 0, n); }
            return new JSONObject(b.toString("UTF-8"));
        } catch (IOException | JSONException e) { return null; }
        finally { if (c != null) c.disconnect(); }
    }

    static void avisa(Context c, int id, String canal, String titulo, String texto, String ir) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("c" + id, canal, NotificationManager.IMPORTANCE_DEFAULT));
        Intent i = new Intent(c, Principal.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (ir != null) i.putExtra("ir", ir);
        m.notify(id, new Notification.Builder(c, "c" + id).setSmallIcon(R.drawable.aviso).setColor(0xff2456c9).setContentTitle(titulo).setContentText(texto)
            .setStyle(new Notification.BigTextStyle().bigText(texto)).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build());
    }
}
