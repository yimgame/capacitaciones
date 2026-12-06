"""IA (Gemini, plan gratis de Google) para los juegos — 2026-12-06.

- Tutti frutti: valida las respuestas que NO están en la lista del curso («¿"pistón" es una parte del vehículo?»).
  Cada palabra se consulta UNA vez: queda en la tabla tutifruti_respuestas (ok / no / revision). Las aprobadas se suman
  a la lista del juego, así la próxima vez ni se consulta. Si la IA no contesta (caída, límite del día, sin clave),
  queda «revision»: no suma ni resta, y el capacitador decide en Panel → Juegos.
- Editor: «✨ Sugerir con IA» arma el contenido de un juego a partir de un tema.

A Google solo le llega la categoría, la letra y las palabras (nunca nombre, DNI ni nada del chofer).
La clave se guarda en el volumen de datos del panel (/data/secretos/gemini_api_key, o GEMINI_API_KEY_FILE): nunca en el
repo. Se carga y se renueva desde Panel → ⚙️ Configuración; también se puede dar la primera vez con GEMINI_API_KEY (.env). Modelo: GEMINI_MODEL o el alias
«gemini-flash-lite-latest» (los modelos con número se retiran; el alias apunta siempre al último).
"""
import json
import os
import re
import threading
import time
import unicodedata
from contextlib import closing
from datetime import date

import httpx

from . import cursos

MODELOS = [m for m in (os.environ.get("GEMINI_MODEL"), "gemini-flash-lite-latest", "gemini-flash-latest") if m]
URL = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"
MAX_POR_SESION = 80          # palabras que un chofer puede mandar a validar en un curso
MAX_POR_DIA = 1500           # tope diario de palabras consultadas a la IA (el plan gratis tiene límite por día)
_por_sesion, _dia, _lock = {}, {"fecha": "", "n": 0}, threading.Lock()


def archivo_clave():
    return os.environ.get("GEMINI_API_KEY_FILE") or os.path.join(os.path.dirname(os.environ.get("PANEL_DB", "/data/panel.db")),
                                                                  "secretos", "gemini_api_key")


def clave():
    """La clave sale del archivo (se relee en cada uso: cambiarla desde el panel no necesita reiniciar).
    Si todavía no hay archivo, la variable GEMINI_API_KEY (opcional, del .env)."""
    ruta = archivo_clave()
    if ruta:
        try:
            with open(ruta) as f:
                return f.read().strip()
        except OSError:
            pass
    return os.environ.get("GEMINI_API_KEY", "").strip()


def disponible():
    return bool(clave())


def norm(t):
    t = unicodedata.normalize("NFD", str(t or "").lower()).replace("ñ", "ñ")
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return " ".join(re.sub(r"[^a-zñ0-9 ]", " ", t).split())[:40]


def iniciar():
    with closing(cursos.con()) as c, c:
        c.execute("""CREATE TABLE IF NOT EXISTS tutifruti_respuestas (
            curso TEXT NOT NULL, categoria TEXT NOT NULL, palabra TEXT NOT NULL, original TEXT,
            estado TEXT NOT NULL, fuente TEXT, veces INTEGER NOT NULL DEFAULT 1, creado TEXT, revisado TEXT,
            revisado_por TEXT, PRIMARY KEY (curso, categoria, palabra))""")


def _gemini(texto, timeout=15, con_clave=None):
    """Manda un pedido que contesta JSON. Devuelve el JSON o None (sin clave, caída, límite, respuesta rara)."""
    k = con_clave or clave()
    if not k:
        return None
    cuerpo = {"contents": [{"parts": [{"text": texto}]}],
              "generationConfig": {"temperature": 0, "responseMimeType": "application/json"}}
    for modelo in MODELOS:
        try:
            r = httpx.post(URL.format(modelo), headers={"x-goog-api-key": k}, json=cuerpo, timeout=timeout)
            if r.status_code != 200:
                continue                      # 404 modelo retirado, 429 límite, 503 mucha demanda: probar el otro
            partes = r.json()["candidates"][0]["content"]["parts"]
            return json.loads("".join(p.get("text", "") for p in partes))
        except Exception:
            continue
    return None


# ------------------------------------------------------------------ renovar la clave desde el panel (admin)
def estado():
    """Para la página de configuración: nunca devuelve la clave, solo si hay, de dónde sale y sus últimos 4."""
    ruta, k = archivo_clave(), clave()
    origen = "archivo" if os.path.exists(ruta) and k else "variable" if k else ""
    with closing(cursos.con()) as c:
        c.execute("CREATE TABLE IF NOT EXISTS config_eventos (fecha TEXT, usuario TEXT, accion TEXT)")
        ultimo = c.execute("SELECT fecha, usuario FROM config_eventos WHERE accion='clave_ia' ORDER BY fecha DESC LIMIT 1").fetchone()
    return {"configurada": bool(k), "origen": origen, "final": k[-4:] if len(k) > 8 else "", "editable": bool(ruta),
            "modelos": MODELOS, "ultimo": dict(ultimo) if ultimo else None}


def probar(k=None):
    return isinstance(_gemini('Respondé solo este JSON: {"ok": true}', timeout=20, con_clave=k), dict)


def guardar_clave(nueva, usuario):
    """Prueba la clave nueva con una consulta real y, si anda, reemplaza el archivo (escritura atómica, 0600).
    Si no anda, no toca nada: sigue la anterior."""
    nueva = (nueva or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9._\-]{20,200}", nueva):
        raise ValueError("Eso no parece una clave de Gemini (copiala entera, sin espacios).")
    ruta = archivo_clave()
    if not probar(nueva):
        raise ValueError("Google no aceptó esa clave (o no contestó). No se cambió nada: sigue la anterior.")
    os.makedirs(os.path.dirname(ruta), mode=0o700, exist_ok=True)
    tmp = ruta + ".nueva"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(nueva)
    os.replace(tmp, ruta)
    with closing(cursos.con()) as c, c:
        c.execute("CREATE TABLE IF NOT EXISTS config_eventos (fecha TEXT, usuario TEXT, accion TEXT)")
        c.execute("INSERT INTO config_eventos VALUES (datetime('now'), ?, 'clave_ia')", (usuario,))


def _cupo(sesion, n):
    with _lock:
        hoy = date.today().isoformat()
        if _dia["fecha"] != hoy:
            _dia.update(fecha=hoy, n=0)
            _por_sesion.clear()
        if _dia["n"] + n > MAX_POR_DIA or _por_sesion.get(sesion, 0) + n > MAX_POR_SESION:
            return False
        _dia["n"] += n
        _por_sesion[sesion] = _por_sesion.get(sesion, 0) + n
        return True


# ------------------------------------------------------------------ tutti frutti
def aprobadas(slug):
    """{categoria normalizada: [palabras aprobadas]} para sumar a la lista del juego."""
    with closing(cursos.con()) as c:
        filas = c.execute("SELECT categoria, original, palabra FROM tutifruti_respuestas WHERE curso=? AND estado='ok'", (slug,))
        salida = {}
        for f in filas:
            salida.setdefault(f["categoria"], []).append(f["original"] or f["palabra"])
        return salida


def validar(b):
    """POST /panel/publico/juego/tutifruti {sesion, curso, paso, letra, respuestas: [{cat, texto}]}
    -> {ok, estados: {"i": "ok"|"no"|"revision"}, ia: bool}. Solo las respuestas que no estaban en la lista."""
    b = b if isinstance(b, dict) else {}
    sesion, slug = str(b.get("sesion") or ""), str(b.get("curso") or "")
    with closing(cursos.con()) as c:
        s = c.execute("SELECT curso FROM examen_sesiones WHERE sesion=? AND creado>=?", (sesion, time.time() - 86400)).fetchone()
    if not s or s["curso"] != slug:
        return {"ok": False, "error": "Sesión inválida o vencida."}
    curso = cursos.obtener(slug) or {}
    paso = next((x for x in curso.get("flujo") or [] if x["id"] == b.get("paso") and x["tipo"] == "juego"
                 and x.get("juego") == "tutifruti"), None)
    letra = norm(b.get("letra"))[:1]
    if not paso or not letra:
        return {"ok": False, "error": "Pedido inválido."}
    cats = cursos.parsear_juego(paso)[0] or []
    pedidas = []
    for i, r in enumerate((b.get("respuestas") or [])[:8]):
        try:
            k = int(r.get("cat"))
        except (TypeError, ValueError, AttributeError):
            continue
        t = norm(r.get("texto"))
        if 0 <= k < len(cats) and t and t[0] == letra:
            pedidas.append((i, k, t, " ".join(str(r.get("texto")).split())[:40]))
    estados, preguntar = {}, []
    with closing(cursos.con()) as c, c:
        for i, k, t, original in pedidas:
            cat = norm(cats[k]["categoria"])
            f = c.execute("SELECT estado FROM tutifruti_respuestas WHERE curso=? AND categoria=? AND palabra=?", (slug, cat, t)).fetchone()
            if f and f["estado"] != "revision":
                estados[str(i)] = f["estado"]
                c.execute("UPDATE tutifruti_respuestas SET veces=veces+1 WHERE curso=? AND categoria=? AND palabra=?", (slug, cat, t))
            else:
                preguntar.append((i, k, t, original, cat))
    usa_ia = False
    if preguntar and _cupo(sesion, len(preguntar)):
        lista = "\n".join(f'- "{t}" para la categoría "{cats[k]["categoria"]}"' for _, k, t, _, _ in preguntar)
        r = _gemini(
            "Sos el juez de un juego de tutti frutti (también llamado basta o stop) de una capacitación para choferes, en español "
            f"rioplatense. La letra es «{letra.upper()}». Para cada respuesta decidí si es válida: tiene que empezar con esa letra "
            "y ser algo que pertenece de verdad a la categoría (se aceptan faltas de ortografía leves, sin tildes, singular o plural "
            "y nombres comunes en Argentina). Palabras inventadas o de otra categoría no valen.\n"
            f"{lista}\nRespondé SOLO un JSON con cada palabra tal cual como clave y true o false como valor.")
        if isinstance(r, dict):
            usa_ia = True
            r = {norm(x): v for x, v in r.items()}
            with closing(cursos.con()) as c, c:
                for i, k, t, original, cat in preguntar:
                    v = r.get(t)
                    estado = "ok" if v is True else "no" if v is False else "revision"
                    estados[str(i)] = estado
                    _guardar(c, slug, cat, t, original, estado, "ia" if estado != "revision" else None)
            preguntar = []
    if preguntar:                                  # sin IA: quedan para que las revise el capacitador
        with closing(cursos.con()) as c, c:
            for i, k, t, original, cat in preguntar:
                estados[str(i)] = "revision"
                _guardar(c, slug, cat, t, original, "revision", None)
    return {"ok": True, "estados": estados, "ia": usa_ia}


def _guardar(c, slug, cat, t, original, estado, fuente):
    c.execute("""INSERT INTO tutifruti_respuestas (curso, categoria, palabra, original, estado, fuente, creado)
                 VALUES (?,?,?,?,?,?,datetime('now'))
                 ON CONFLICT (curso, categoria, palabra) DO UPDATE SET veces=veces+1,
                   estado=CASE WHEN tutifruti_respuestas.estado='revision' THEN excluded.estado ELSE tutifruti_respuestas.estado END,
                   fuente=COALESCE(tutifruti_respuestas.fuente, excluded.fuente)""",
              (slug, cat, t, original, estado, fuente))


def revisiones(estado="", curso=""):
    q, args = "SELECT * FROM tutifruti_respuestas WHERE 1=1", []
    if estado:
        q += " AND estado=?"
        args.append(estado)
    if curso:
        q += " AND curso=?"
        args.append(curso)
    q += " ORDER BY CASE estado WHEN 'revision' THEN 0 ELSE 1 END, COALESCE(revisado, creado) DESC LIMIT 500"
    with closing(cursos.con()) as c:
        return [dict(r) for r in c.execute(q, args)]


def pendientes():
    with closing(cursos.con()) as c:
        return c.execute("SELECT COUNT(*) FROM tutifruti_respuestas WHERE estado='revision'").fetchone()[0]


def revisar(curso, categoria, palabra, accion, usuario):
    with closing(cursos.con()) as c, c:
        if accion == "borrar":
            c.execute("DELETE FROM tutifruti_respuestas WHERE curso=? AND categoria=? AND palabra=?", (curso, categoria, palabra))
        elif accion in ("ok", "no"):
            c.execute("""UPDATE tutifruti_respuestas SET estado=?, fuente='capacitador', revisado=datetime('now'), revisado_por=?
                         WHERE curso=? AND categoria=? AND palabra=?""", (accion, usuario, curso, categoria, palabra))


# ------------------------------------------------------------------ sugerencias para el editor
FORMATO = {
    "ahorcado": ("una lista de {n} palabras clave (de 4 a 14 letras, sin espacios) con una pista corta para cada una",
                 '{"items": [{"palabra": "...", "pista": "..."}]}'),
    "sopa": ("una lista de {n} palabras (de 4 a 12 letras, una sola palabra, sin espacios)", '{"items": ["...", "..."]}'),
    "ordenar": ("{n} frases cortas y correctas (de 5 a 12 palabras) con normas o consejos importantes", '{"items": ["...", "..."]}'),
    "tutifruti": ("4 categorías con al menos 25 respuestas válidas cada una, variadas y con muchas letras iniciales distintas",
                  '{"items": [{"categoria": "...", "validas": ["...", "..."]}]}'),
}


def sugerir(juego, tema):
    if juego not in FORMATO:
        raise ValueError("Juego inválido.")
    if not disponible():
        raise ValueError("Falta la clave de la IA (GEMINI_API_KEY en el stack).")
    tema = " ".join(str(tema or "").split())[:200] or "seguridad vial y manejo profesional"
    pide, forma = FORMATO[juego]
    n = 8 if juego != "ordenar" else 6
    r = _gemini(f"Armá contenido para un juego de una capacitación de choferes de camiones en Argentina, en español rioplatense, "
                f"sobre el tema: «{tema}». Necesito {pide.format(n=n)}. Todo tiene que ser correcto y útil para el tema. "
                f"Respondé SOLO JSON con esta forma: {forma}", timeout=40)
    items = r.get("items") if isinstance(r, dict) else None
    if not isinstance(items, list) or not items:
        raise ValueError("La IA no contestó. Probá de nuevo en un rato.")
    if juego == "ahorcado":
        lineas = [f'{str(x.get("palabra", "")).upper()} | {x.get("pista", "")}' for x in items if isinstance(x, dict)]
    elif juego == "tutifruti":
        lineas = [f'{x.get("categoria", "")}: ' + ", ".join(map(str, x.get("validas") or [])) for x in items if isinstance(x, dict)]
    else:
        lineas = [str(x) for x in items if isinstance(x, str)]
    texto = "\n".join(l for l in lineas if l.strip())
    if not texto:
        raise ValueError("La IA no contestó. Probá de nuevo en un rato.")
    return texto
