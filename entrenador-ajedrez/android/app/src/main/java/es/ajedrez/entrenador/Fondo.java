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
import java.net.HttpURLConnection;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.ZoneOffset;
import org.json.JSONException;
import org.json.JSONObject;

/** Cada hora, más o menos: avisa de partidas nuevas y, por la tarde, de los ejercicios que tocan. */
public class Fondo extends JobService {
    private static final int TAREA = 1, PARTIDAS = 1, EJERCICIOS = 2;
    private volatile boolean parada;

    static SharedPreferences datos(Context c) { return c.getSharedPreferences("app", MODE_PRIVATE); }

    static void programa(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (j.getPendingJob(TAREA) == null)
            j.schedule(new JobInfo.Builder(TAREA, new ComponentName(c, Fondo.class)).setPeriodic(3600_000L)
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
        int hora = LocalTime.now().getHour();
        String hoy = LocalDate.now().toString();
        if (o.optBoolean("dia") && hora >= 18 && hora < 23 && !hoy.equals(s.getString("recordado", ""))) {
            int n = Nuevas.tocan(o.optJSONArray("toca"), System.currentTimeMillis());
            if (n > 0) {
                avisa(EJERCICIOS, "Ejercicios", n == 1 ? "Tienes 1 ejercicio para hoy" : "Tienes " + n + " ejercicios para hoy", "Salen de tus propios errores. Son unos minutos.", "entrenar");
                s.edit().putString("recordado", hoy).apply();
            }
        }
        String u = o.optString("usuario");
        if (!o.optBoolean("nuevas") || !u.matches("[a-z0-9_-]+")) return;
        long desde = Math.max(o.optLong("visto"), s.getLong("avisado", 0));
        // Se cuenta desde lo último visto en la app; "avisado" solo evita repetir el mismo aviso.
        Nuevas v = new Nuevas();
        LocalDate utc = LocalDate.now(ZoneOffset.UTC);
        for (String m : Nuevas.meses(YearMonth.from(utc), utc.getDayOfMonth())) {
            JSONObject j = baja(u + "/games/" + m);
            if (j != null) v.suma(j, u, o.optLong("visto"), o.optJSONArray("no"));
        }
        if (v.n == 0 || v.ultima <= desde || parada) return;
        avisa(PARTIDAS, "Partidas nuevas", v.titulo(), v.texto(), null);
        s.edit().putLong("avisado", v.ultima).apply();
    }

    private static JSONObject baja(String ruta) {
        HttpURLConnection c = null;
        try {
            c = Principal.pide(ruta);
            if (c.getResponseCode() != 200) return null;
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream i = c.getInputStream()) { byte[] t = new byte[16384]; for (int n; (n = i.read(t)) > 0; ) b.write(t, 0, n); }
            return new JSONObject(b.toString("UTF-8"));
        } catch (IOException | JSONException e) { return null; }
        finally { if (c != null) c.disconnect(); }
    }

    private void avisa(int id, String canal, String titulo, String texto, String ir) {
        NotificationManager m = getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("c" + id, canal, NotificationManager.IMPORTANCE_DEFAULT));
        Intent i = new Intent(this, Principal.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (ir != null) i.putExtra("ir", ir);
        m.notify(id, new Notification.Builder(this, "c" + id).setSmallIcon(R.drawable.aviso).setColor(0xff2743cf).setContentTitle(titulo).setContentText(texto)
            .setStyle(new Notification.BigTextStyle().bigText(texto)).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(this, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build());
    }
}
