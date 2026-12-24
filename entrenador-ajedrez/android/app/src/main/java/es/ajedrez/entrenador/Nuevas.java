package es.ajedrez.entrenador;

import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Cuentas de la tarea de fondo, sin nada de Android para poder probarlas sueltas. */
final class Nuevas {
    int n;
    long ultima;
    String rival = "", res = "";

    /** Suma las partidas de un mes acabadas después de {@code desde} (en segundos). */
    void suma(JSONObject mes, String usuario, long desde, JSONArray no) throws JSONException {
        JSONArray g = mes.optJSONArray("games");
        if (g == null) return;
        for (int i = 0; i < g.length(); i++) {
            JSONObject j = g.getJSONObject(i);
            long fin = j.optLong("end_time");
            if (fin <= desde || !"chess".equals(j.optString("rules")) || esta(no, j.optString("time_class"))) continue;
            n++;
            if (fin <= ultima) continue;
            ultima = fin;
            JSONObject b = j.optJSONObject("white"), k = j.optJSONObject("black");
            if (b == null || k == null) continue;
            boolean blancas = usuario.equalsIgnoreCase(b.optString("username"));
            rival = (blancas ? k : b).optString("username");
            res = "win".equals((blancas ? b : k).optString("result")) ? "Ganaste" : "win".equals((blancas ? k : b).optString("result")) ? "Perdiste" : "Tablas";
        }
    }
    String titulo() { return n == 1 ? "Partida nueva por revisar" : n + " partidas nuevas por revisar"; }
    String texto() { return rival.isEmpty() ? "Toca para ver tus errores." : (n == 1 ? "" : "La última: ") + res + " contra " + rival + ". Toca para ver tus errores."; }

    private static boolean esta(JSONArray a, String x) {
        for (int i = 0; a != null && i < a.length(); i++) if (x.equals(a.optString(i))) return true;
        return false;
    }
    /** Mes actual y, los dos primeros días, también el anterior. */
    static List<String> meses(YearMonth m, int dia) {
        List<String> r = new ArrayList<>();
        if (dia <= 2) r.add(ruta(m.minusMonths(1)));
        r.add(ruta(m));
        return r;
    }
    private static String ruta(YearMonth m) { return m.toString().replace('-', '/'); }
    static int tocan(JSONArray t, long ahora) {
        int n = 0;
        for (int i = 0; t != null && i < t.length(); i++) if (t.optLong(i) <= ahora) n++;
        return n;
    }
}
