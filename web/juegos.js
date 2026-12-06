// Juegos del flujo de un curso (2026-12-06): ahorcado, sopa de letras, ordenar la frase y tutti frutti.
// Son de práctica: no cuentan para la nota. montarJuego(caja, paso, alTerminar) arma el juego del paso y, cuando el
// chofer lo termina, llama alTerminar({ juego, titulo, puntos, maximo }). Los datos vienen ya armados del panel
// (cursos.parsear_juego): ahorcado [{palabra, pista}], sopa [PALABRA], ordenar [frase], tutifruti [{categoria, validas}].

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const azar = (n) => Math.floor(Math.random() * n);
const mezclar = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// sin tildes pero con ñ (igual que el panel)
const plano = (t) => String(t).normalize("NFD").replace(/ñ/g, "ñ").replace(/Ñ/g, "Ñ").replace(/[̀-ͯ]/g, "");

let estilos = false;
function ponerEstilos() {
  if (estilos) return; estilos = true;
  const css = document.createElement("style");
  css.textContent = `
.jg { --jg-ok: var(--ok); --jg-mal: var(--mal); }
.jg-cab { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:14px; color:var(--suave); margin-bottom:8px; }
.jg-pista { background:var(--bg); border:1px dashed var(--borde); border-radius:10px; padding:10px 12px; margin:8px 0; font-size:15px; }
.jg-msg { font-weight:700; font-size:17px; margin:10px 0 0; min-height:1.4em; }
.jg-msg.ok { color:var(--ok); } .jg-msg.mal { color:var(--mal); }
.jg button.jg-sec { width:auto; margin:10px 0 0; padding:10px 16px; background:var(--bg); color:var(--txt); border:1px solid var(--borde); }
.jg button.jg-pri { width:auto; margin:10px 0 0; padding:10px 18px; }
/* ahorcado */
.ah-figura { display:block; width:150px; height:150px; margin:0 auto; }
.ah-figura .parte { opacity:0; transition:opacity .3s; } .ah-figura .parte.ver { opacity:1; }
.ah-palabra { display:flex; flex-wrap:wrap; justify-content:center; gap:6px; margin:10px 0; font:700 24px/1 ui-monospace,monospace; }
.ah-palabra span { width:1.25em; padding-bottom:4px; text-align:center; border-bottom:3px solid var(--txt); min-height:1.2em; }
.ah-palabra span.esp { border:0; width:.6em; }
.ah-palabra span.perdio { color:var(--mal); }
.ah-teclado { display:grid; grid-template-columns:repeat(9, 1fr); gap:5px; margin-top:8px; }
.ah-teclado button { width:auto; margin:0; padding:10px 0; font-size:16px; border-radius:8px; background:var(--bg); color:var(--txt); border:1px solid var(--borde); }
.ah-teclado button.si { background:var(--ok); color:#fff; border-color:var(--ok); opacity:1; }
.ah-teclado button.no { background:var(--borde); color:var(--suave); opacity:.6; }
.ah-vidas { font-size:14px; }
/* sopa */
.sp-grilla { display:grid; gap:2px; user-select:none; -webkit-user-select:none; touch-action:none; margin:6px auto; max-width:440px; }
.sp-grilla div { aspect-ratio:1; display:grid; place-items:center; font:700 clamp(12px, 3.6vw, 18px)/1 ui-monospace,monospace;
  background:var(--bg); border-radius:5px; cursor:pointer; transition:background .1s; }
.sp-grilla div.sel { background:var(--acento); color:#fff; }
.sp-lista { display:flex; flex-wrap:wrap; gap:6px; justify-content:center; margin-top:10px; }
.sp-lista span { padding:4px 10px; border-radius:999px; background:var(--bg); border:1px solid var(--borde); font-size:14px; font-weight:600; }
.sp-lista span.hallada { text-decoration:line-through; opacity:.55; }
/* ordenar */
.or-zona { min-height:54px; display:flex; flex-wrap:wrap; gap:6px; padding:8px; border:2px dashed var(--borde); border-radius:10px; margin:8px 0; align-content:flex-start; }
.or-zona.ok { border-style:solid; border-color:var(--ok); } .or-zona.mal { border-style:solid; border-color:var(--mal); animation:jg-temblar .35s; }
.or-ficha { width:auto; margin:0; padding:9px 12px; font-size:16px; font-weight:600; border-radius:9px; background:var(--panel); color:var(--txt); border:1px solid var(--borde); box-shadow:0 1px 0 var(--borde); }
.or-ficha:hover { border-color:var(--acento); }
@keyframes jg-temblar { 25% { transform:translateX(-6px); } 75% { transform:translateX(6px); } }
/* tutti frutti */
.tf-letra { width:86px; height:86px; margin:4px auto 8px; display:grid; place-items:center; border-radius:22px; font:800 54px/1 system-ui,sans-serif;
  color:#fff; background:linear-gradient(135deg, var(--acento), #8b5cf6); box-shadow:0 6px 18px rgba(0,0,0,.18); }
.tf-letra.girando { animation:tf-gira .12s linear infinite; }
@keyframes tf-gira { 50% { transform:scale(.92) rotate(-4deg); } }
.tf-tiempo { height:8px; background:var(--borde); border-radius:4px; overflow:hidden; margin:4px 0 10px; }
.tf-tiempo div { height:100%; background:var(--acento); width:100%; transition:width 1s linear; }
.tf-tiempo.poco div { background:var(--mal); }
.tf-fila { display:grid; grid-template-columns:minmax(0,1fr); gap:2px; margin:8px 0; }
.tf-fila label { margin:0; font-size:14px; }
.tf-fila input { width:100%; font:inherit; padding:11px; border:1px solid var(--borde); border-radius:8px; background:var(--bg); color:var(--txt); }
.tf-res { display:flex; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:8px; margin:6px 0; background:var(--bg); font-size:15px; }
.tf-res.ok { border-left:4px solid var(--ok); } .tf-res.mal { border-left:4px solid var(--mal); }
.tf-res small { display:block; color:var(--suave); font-size:13px; }
`;
  document.head.appendChild(css);
}

export function montarJuego(caja, paso, alTerminar, opciones = {}) {
  ponerEstilos();
  const datos = paso.datos || [];
  const fin = (puntos, maximo) => alTerminar({ juego: paso.juego, titulo: paso.titulo, puntos, maximo });
  if (!datos.length) { caja.innerHTML = '<p class="suave">Este juego no tiene contenido.</p>'; fin(0, 0); return () => {}; }
  const f = { ahorcado, sopa, ordenar, tutifruti }[paso.juego];
  return f ? f(caja, paso, datos, fin, opciones) || (() => {}) : (fin(0, 0), () => {});
}

// ------------------------------------------------------------------ ahorcado
function ahorcado(caja, paso, datos, fin) {
  const ronda = mezclar(datos).slice(0, Math.min(paso.cuantas || 3, datos.length));
  let i = 0, ganadas = 0;
  const VIDAS = 6;
  const figura = `<svg class="ah-figura" viewBox="0 0 120 120" aria-hidden="true" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round">
    <path d="M10 112h60M30 112V10h50v14"/>
    <circle class="parte" cx="80" cy="34" r="10"/><path class="parte" d="M80 44v30"/><path class="parte" d="M80 52l-14 12"/>
    <path class="parte" d="M80 52l14 12"/><path class="parte" d="M80 74l-12 20"/><path class="parte" d="M80 74l12 20"/></svg>`;
  const jugar = () => {
    const { palabra, pista } = ronda[i];
    const usadas = new Set(); let errores = 0, termino = false;
    const letras = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");
    caja.innerHTML = `<div class="jg"><div class="jg-cab"><span>Palabra ${i + 1} de ${ronda.length}</span><span class="ah-vidas" id="ah-vidas"></span></div>
      ${figura}<div class="ah-palabra" id="ah-palabra"></div>
      ${pista ? `<div class="jg-pista">💡 ${esc(pista)}</div>` : ""}
      <div class="ah-teclado" id="ah-teclado">${letras.map((l) => `<button type="button" data-l="${l}">${l}</button>`).join("")}</div>
      <div class="jg-msg" id="ah-msg"></div><div id="ah-seguir"></div></div>`;
    const pintar = (revelar) => {
      caja.querySelector("#ah-palabra").innerHTML = [...palabra].map((c) => c === " " ? '<span class="esp"></span>' :
        `<span class="${revelar && !usadas.has(c) ? "perdio" : ""}">${usadas.has(c) || revelar ? c : ""}</span>`).join("");
      caja.querySelector("#ah-vidas").textContent = "❤️".repeat(VIDAS - errores) + "🤍".repeat(errores);
      caja.querySelectorAll(".ah-figura .parte").forEach((p, k) => p.classList.toggle("ver", k < errores));
    };
    const terminar = (gano) => {
      termino = true; if (gano) ganadas++;
      pintar(!gano);
      caja.querySelectorAll("#ah-teclado button").forEach((b) => b.disabled = true);
      const m = caja.querySelector("#ah-msg");
      m.className = "jg-msg " + (gano ? "ok" : "mal"); m.textContent = gano ? "🎉 ¡Muy bien!" : `La palabra era ${palabra}.`;
      const ult = i === ronda.length - 1;
      caja.querySelector("#ah-seguir").innerHTML = `<button type="button" class="jg-pri">${ult ? "Ver resultado" : "Siguiente palabra →"}</button>`;
      caja.querySelector("#ah-seguir button").onclick = () => { if (ult) final(); else { i++; jugar(); } };
    };
    caja.querySelector("#ah-teclado").onclick = (e) => {
      const b = e.target.closest("button[data-l]"); if (!b || termino || b.disabled) return;
      const l = b.dataset.l; usadas.add(l); b.disabled = true;
      if (palabra.includes(l)) b.classList.add("si"); else { b.classList.add("no"); errores++; }
      pintar(false);
      if ([...palabra].every((c) => c === " " || usadas.has(c))) terminar(true);
      else if (errores >= VIDAS) terminar(false);
    };
    pintar(false);
  };
  const final = () => {
    caja.innerHTML = `<div class="jg"><p class="jg-msg ${ganadas ? "ok" : ""}">🏁 Adivinaste ${ganadas} de ${ronda.length} palabra${ronda.length > 1 ? "s" : ""}.</p></div>`;
    fin(ganadas, ronda.length);
  };
  jugar();
}

// ------------------------------------------------------------------ sopa de letras
function armarSopa(palabras) {
  const largo = Math.max(...palabras.map((p) => p.length));
  const total = palabras.reduce((a, p) => a + p.length, 0);
  let n = Math.max(8, largo, Math.ceil(Math.sqrt(total * 2.2)));
  const DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1]];            // →, ↓, ↘, ↗ (se lee siempre hacia adelante)
  for (let intento = 0; intento < 60; intento++) {
    if (intento && intento % 15 === 0 && n < 14) n++;
    const g = Array.from({ length: n }, () => Array(n).fill(""));
    const lugares = {}; let ok = true;
    for (const p of [...palabras].sort((a, b) => b.length - a.length)) {
      let puesto = false;
      for (let t = 0; t < 200 && !puesto; t++) {
        const [dr, dc] = DIRS[azar(DIRS.length)], r0 = azar(n), c0 = azar(n);
        const r1 = r0 + dr * (p.length - 1), c1 = c0 + dc * (p.length - 1);
        if (r1 < 0 || r1 >= n || c1 < 0 || c1 >= n) continue;
        if ([...p].every((ch, k) => [ "", ch ].includes(g[r0 + dr * k][c0 + dc * k]))) {
          [...p].forEach((ch, k) => { g[r0 + dr * k][c0 + dc * k] = ch; });
          lugares[p] = [r0, c0, r1, c1]; puesto = true;
        }
      }
      if (!puesto) { ok = false; break; }
    }
    if (!ok) continue;
    const relleno = "AABCDEEFGHIILMNNOOPRRSSTTUUV";
    for (const fila of g) for (let c = 0; c < n; c++) if (!fila[c]) fila[c] = relleno[azar(relleno.length)];
    return { n, g, lugares };
  }
  return null;
}
function sopa(caja, paso, datos, fin) {
  const s = armarSopa(datos);
  if (!s) { caja.innerHTML = '<p class="suave">No se pudo armar la sopa con estas palabras.</p>'; fin(0, datos.length); return; }
  const halladas = new Set(), COL = ["#22c55e", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#ef4444", "#84cc16"];
  const pintadas = {};                                      // "r,c" -> color
  caja.innerHTML = `<div class="jg"><div class="jg-cab"><span>Encontrá las palabras: arrastrá el dedo de la primera a la última letra (o tocá las dos)</span></div>
    <div class="sp-grilla" id="sp-g" style="grid-template-columns:repeat(${s.n},1fr)">${s.g.flat().map((ch, k) =>
      `<div data-r="${Math.floor(k / s.n)}" data-c="${k % s.n}">${ch}</div>`).join("")}</div>
    <div class="sp-lista" id="sp-l"></div><div class="jg-msg" id="sp-msg"></div>
    <button type="button" class="jg-sec" id="sp-rendir">🏳 Me rindo, mostrame las que faltan</button></div>`;
  const grilla = caja.querySelector("#sp-g"), celda = (r, c) => grilla.children[r * s.n + c];
  const lista = () => { caja.querySelector("#sp-l").innerHTML = datos.map((p) => `<span class="${halladas.has(p) ? "hallada" : ""}">${p}</span>`).join(""); };
  const linea = (a, b) => {                                 // celdas en línea recta entre a y b (o null)
    const dr = Math.sign(b[0] - a[0]), dc = Math.sign(b[1] - a[1]), lr = Math.abs(b[0] - a[0]), lc = Math.abs(b[1] - a[1]);
    if (lr && lc && lr !== lc) return null;
    return Array.from({ length: Math.max(lr, lc) + 1 }, (_, k) => [a[0] + dr * k, a[1] + dc * k]);
  };
  const colorear = () => {
    for (const d of grilla.children) { const k = d.dataset.r + "," + d.dataset.c;
      d.style.background = pintadas[k] || ""; d.style.color = pintadas[k] ? "#fff" : ""; }
  };
  const marcar = (celdas, color) => { celdas.forEach(([r, c]) => { pintadas[r + "," + c] = color; }); colorear(); };
  const terminado = (encontradas) => {                      // encontradas: undefined = las encontró todas
    caja.querySelector("#sp-rendir")?.remove();
    const m = caja.querySelector("#sp-msg"), todas = encontradas === undefined;
    m.className = "jg-msg " + (todas ? "ok" : ""); m.textContent = todas ? "🎉 ¡Encontraste todas!" : `Encontraste ${encontradas} de ${datos.length}.`;
    fin(todas ? datos.length : encontradas, datos.length);
  };
  const probar = (celdas) => {
    if (!celdas || celdas.length < 2) return false;
    const txt = celdas.map(([r, c]) => s.g[r][c]).join(""), rev = [...txt].reverse().join("");
    const p = datos.find((x) => !halladas.has(x) && (x === txt || x === rev));
    if (!p) return false;
    halladas.add(p); marcar(celdas, COL[halladas.size % COL.length]); lista();
    if (halladas.size === datos.length) terminado();
    return true;
  };
  // selección: arrastrar o tocar inicio y fin
  let inicio = null, actual = null, arrastrando = false;
  const pos = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.parentNode === grilla ? [+el.dataset.r, +el.dataset.c] : null; };
  const resaltar = (celdas) => { for (const d of grilla.children) d.classList.remove("sel"); (celdas || []).forEach(([r, c]) => celda(r, c).classList.add("sel")); };
  grilla.addEventListener("pointerdown", (e) => {
    const p = pos(e); if (!p || halladas.size === datos.length) return;
    e.preventDefault();
    if (inicio && !arrastrando) {                            // segundo toque
      const ok = probar(linea(inicio, p)); resaltar(null); inicio = null; if (!ok) navigator.vibrate?.(40); return;
    }
    inicio = p; actual = p; arrastrando = true; resaltar([p]);
  });
  grilla.addEventListener("pointermove", (e) => {
    if (!arrastrando || !inicio) return;
    const p = pos(e); if (!p || (actual && p[0] === actual[0] && p[1] === actual[1])) return;
    actual = p; resaltar(linea(inicio, p) || [inicio]);
  });
  const soltar = () => {
    if (!arrastrando) return; arrastrando = false;
    if (actual && (actual[0] !== inicio[0] || actual[1] !== inicio[1])) {
      const ok = probar(linea(inicio, actual)); resaltar(null); inicio = null; if (!ok) navigator.vibrate?.(40);
    }                                                         // si no se movió: queda como primer toque
  };
  grilla.addEventListener("pointerup", soltar); grilla.addEventListener("pointercancel", soltar);
  caja.querySelector("#sp-rendir").onclick = () => {
    const encontradas = halladas.size;
    for (const p of datos) if (!halladas.has(p)) { const [r0, c0, r1, c1] = s.lugares[p]; marcar(linea([r0, c0], [r1, c1]), "#9aa3b2"); halladas.add(p); }
    lista(); terminado(encontradas);
  };
  lista();
}

// ------------------------------------------------------------------ ordenar la frase
function ordenar(caja, paso, datos, fin) {
  const ronda = mezclar(datos).slice(0, Math.min(paso.cuantas || 3, datos.length));
  let i = 0, alPrimero = 0;
  const jugar = () => {
    const palabras = ronda[i].split(" ");
    let fichas = mezclar(palabras.map((t, k) => ({ t, k })));
    if (fichas.every((f, k) => f.t === palabras[k])) fichas = [...fichas.slice(1), fichas[0]];   // que no salga ya ordenada
    const puesta = []; let intentos = 0;
    caja.innerHTML = `<div class="jg"><div class="jg-cab"><span>Frase ${i + 1} de ${ronda.length}</span><span>Tocá las palabras en orden</span></div>
      <div class="or-zona" id="or-resp"></div><div class="or-zona" id="or-banco" style="border-color:transparent"></div>
      <div class="jg-msg" id="or-msg"></div><div id="or-acc"></div></div>`;
    const resp = caja.querySelector("#or-resp"), banco = caja.querySelector("#or-banco");
    const pintar = () => {
      resp.innerHTML = puesta.map((f, k) => `<button type="button" class="or-ficha" data-a="${k}">${esc(f.t)}</button>`).join("") ||
        '<span class="suave" style="padding:8px">Acá se arma la frase…</span>';
      banco.innerHTML = fichas.map((f, k) => `<button type="button" class="or-ficha" data-b="${k}">${esc(f.t)}</button>`).join("");
      caja.querySelector("#or-acc").innerHTML = puesta.length === palabras.length && !fichas.length ? '<button type="button" class="jg-pri" id="or-ok">Comprobar ✔</button>' : "";
      const b = caja.querySelector("#or-ok"); if (b) b.onclick = comprobar;
    };
    const comprobar = () => {
      intentos++;
      const bien = puesta.map((f) => f.t).join(" ") === ronda[i];
      resp.classList.remove("ok", "mal"); void resp.offsetWidth; resp.classList.add(bien ? "ok" : "mal");
      const m = caja.querySelector("#or-msg");
      if (bien || intentos >= 3) {
        if (bien && intentos === 1) alPrimero++;
        m.className = "jg-msg " + (bien ? "ok" : "mal");
        m.innerHTML = bien ? (intentos === 1 ? "🎉 ¡Perfecto!" : "✔ ¡Bien!") : `La frase era: «${esc(ronda[i])}»`;
        resp.onclick = banco.onclick = null;
        const ult = i === ronda.length - 1;
        caja.querySelector("#or-acc").innerHTML = `<button type="button" class="jg-pri">${ult ? "Ver resultado" : "Siguiente frase →"}</button>`;
        caja.querySelector("#or-acc button").onclick = () => { if (ult) final(); else { i++; jugar(); } };
      } else {
        m.className = "jg-msg mal"; m.textContent = `No es ese orden. Tocá una palabra de arriba para sacarla (te queda${3 - intentos > 1 ? "n" : ""} ${3 - intentos} intento${3 - intentos > 1 ? "s" : ""}).`;
      }
    };
    banco.onclick = (e) => { const b = e.target.closest("[data-b]"); if (!b) return; puesta.push(...fichas.splice(+b.dataset.b, 1)); caja.querySelector("#or-msg").textContent = ""; pintar(); };
    resp.onclick = (e) => { const b = e.target.closest("[data-a]"); if (!b) return; fichas.push(...puesta.splice(+b.dataset.a, 1)); resp.classList.remove("ok", "mal"); pintar(); };
    pintar();
  };
  const final = () => {
    caja.innerHTML = `<div class="jg"><p class="jg-msg ${alPrimero ? "ok" : ""}">🏁 Ordenaste ${alPrimero} de ${ronda.length} al primer intento.</p></div>`;
    fin(alPrimero, ronda.length);
  };
  jugar();
}

// ------------------------------------------------------------------ tutti frutti
function tutifruti(caja, paso, datos, fin, opciones) {
  const norm = (t) => plano(String(t).toLowerCase()).replace(/[^a-zñ0-9 ]/g, "").replace(/\s+/g, " ").trim();
  const cats = datos.map((c) => ({ ...c, set: new Set(c.validas.map(norm)) }));
  const ABC = "ABCDEFGHIJLMNOPRSTV";
  const sirve = ABC.split("").map((l) => ({ l, n: cats.filter((c) => [...c.set].some((v) => v[0] === l.toLowerCase())).length }))
    .filter((x) => x.n >= Math.max(1, Math.ceil(cats.length / 2)));
  const letras = mezclar(sirve.map((x) => x.l)).slice(0, Math.min(paso.rondas || 3, sirve.length || 1));
  if (!sirve.length) { caja.innerHTML = '<p class="suave">Faltan palabras en las categorías para jugar.</p>'; fin(0, 0); return; }
  const SEG = paso.segundos_ronda || 90;
  let r = 0, puntos = 0, reloj = null, maximo = 0;      // máximo: solo las categorías que tenían palabra con esa letra
  const hay = (c, letra) => [...c.set].some((v) => v[0] === letra.toLowerCase());
  const valida = (c, letra, txt) => {
    const t = norm(txt); if (!t || t[0] !== letra.toLowerCase()) return false;
    return c.set.has(t) || c.set.has(t.replace(/es$/, "")) || c.set.has(t.replace(/s$/, ""));
  };
  const ronda = () => {
    const letra = letras[r];
    caja.innerHTML = `<div class="jg"><div class="jg-cab"><span>Ronda ${r + 1} de ${letras.length}</span><span>⭐ ${puntos} puntos</span></div>
      <div class="tf-letra girando" id="tf-letra">?</div><div class="tf-tiempo" id="tf-t"><div></div></div>
      <div id="tf-campos">${cats.map((c, k) => `<div class="tf-fila"><label for="tf-${k}">${esc(c.categoria)}</label>
        <input id="tf-${k}" type="text" autocomplete="off" autocapitalize="sentences" disabled></div>`).join("")}</div>
      <button type="button" class="jg-pri" id="tf-stop" disabled>✋ ¡Basta para mí!</button></div>`;
    // la letra "gira" un momento antes de quedar fija
    let vueltas = 0; const el = caja.querySelector("#tf-letra");
    const giro = setInterval(() => {
      el.textContent = ABC[azar(ABC.length)];
      if (++vueltas >= 14) { clearInterval(giro); el.textContent = letra; el.classList.remove("girando"); empezar(); }
    }, 90);
    const empezar = () => {
      caja.querySelectorAll("#tf-campos input").forEach((x) => { x.disabled = false; x.placeholder = letra + "…"; });
      caja.querySelector("#tf-0").focus({ preventScroll: true });
      const stop = caja.querySelector("#tf-stop"); stop.disabled = false; stop.onclick = corregir;
      const t0 = Date.now(), barra = caja.querySelector("#tf-t");
      reloj = setInterval(() => {
        const falta = SEG - (Date.now() - t0) / 1000;
        barra.firstElementChild.style.width = Math.max(0, falta / SEG * 100) + "%";
        barra.classList.toggle("poco", falta < 10);
        if (falta <= 0) corregir();
      }, 250);
    };
    let corrigiendo = false;
    const corregir = async () => {
      if (corrigiendo) return; corrigiendo = true;
      clearInterval(reloj); reloj = null;
      const txts = cats.map((c, k) => caja.querySelector("#tf-" + k).value);
      caja.querySelectorAll("#tf-campos input").forEach((x) => x.disabled = true);
      const stop = caja.querySelector("#tf-stop"); stop.disabled = true;
      // estado de cada categoría: lista local primero; lo que no está en la lista (y empieza con la letra) lo valida la IA
      const est = cats.map((c, k) => !hay(c, letra) && !norm(txts[k]) ? "neutra" : valida(c, letra, txts[k]) ? "ok"
        : norm(txts[k])[0] === letra.toLowerCase() && opciones.validarTutifruti ? "consultar" : "no");
      const consultar = est.map((e, k) => e === "consultar" ? k : -1).filter((k) => k >= 0);
      if (consultar.length) {
        stop.textContent = "🤖 Revisando respuestas…";
        let r = null;
        try { r = await opciones.validarTutifruti(letra, consultar.map((k) => ({ cat: k, texto: txts[k] }))); } catch {}
        consultar.forEach((k, i) => { est[k] = (r && r[String(i)]) ? (r[String(i)] === "ok" ? "ia" : r[String(i)]) : "revision"; });
      }
      const filas = cats.map((c, k) => {
        const txt = txts[k], e = est[k];
        if (e === "neutra") return `<div class="tf-res"><div><b>${esc(c.categoria)}</b>: —<small>Con la ${letra} no había: no suma ni resta.</small></div><b>—</b></div>`;
        if (e === "revision") return `<div class="tf-res"><div><b>${esc(c.categoria)}</b>: ${esc(txt.trim())}<small>⏳ Queda en revisión: no suma ni resta.</small></div><b>⏳</b></div>`;
        const ok = e === "ok" || e === "ia";
        maximo += 10;
        if (ok) puntos += 10;
        const ejemplos = c.validas.filter((v) => norm(v)[0] === letra.toLowerCase()).slice(0, 3);
        return `<div class="tf-res ${ok ? "ok" : "mal"}"><div><b>${esc(c.categoria)}</b>: ${esc(txt.trim() || "—")}
          ${e === "ia" ? "<small>✨ Válida (la revisó la IA).</small>" : ok ? "" : ejemplos.length ? `<small>${norm(txt) && e === "no" && opciones.validarTutifruti && norm(txt)[0] === letra.toLowerCase() ? "No vale para esta categoría. " : ""}Podías poner: ${ejemplos.map(esc).join(", ")}</small>` : "<small>No había con esta letra.</small>"}</div>
          <b>${ok ? "+10" : "0"}</b></div>`;
      }).join("");
      const ult = r === letras.length - 1;
      caja.innerHTML = `<div class="jg"><div class="jg-cab"><span>Ronda ${r + 1} de ${letras.length} · letra <b>${letra}</b></span><span>⭐ ${puntos} puntos</span></div>
        ${filas}<button type="button" class="jg-pri" id="tf-sig">${ult ? "Ver resultado" : "Siguiente ronda →"}</button></div>`;
      caja.querySelector("#tf-sig").onclick = () => { if (ult) final(); else { r++; ronda(); } };
    };
  };
  const final = () => {
    caja.innerHTML = `<div class="jg"><p class="jg-msg ${puntos ? "ok" : ""}">🏁 Hiciste ${puntos} de ${maximo} puntos.</p></div>`;
    fin(puntos, maximo);
  };
  ronda();
  return () => clearInterval(reloj);
}
