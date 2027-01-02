import { son } from "/appli/sons.js";
/* Ouverture des packs : plus le pack est cher, plus la mise en scène est longue et forte.
   Ici, rien n'est tiré au sort : le serveur a déjà choisi et rangé les cartes. */
const calme = matchMedia("(prefers-reduced-motion:reduce)").matches, al = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
export const dos = (c) => "/appli/m/dos_" + c.r + (c.h ? "h" : "") + ".webp";
const PRE = new Map(), vite = (u) => { if (!PRE.has(u)) { const i = new Image(); i.src = u; PRE.set(u, i.decode().then(() => i, () => i)); } return PRE.get(u); };
export const prepare = (cartes) => Promise.all([...new Set(cartes.map(dos))].map(vite));
const el = (c, h = "", p) => { const e = document.createElement("div"); e.className = c; e.innerHTML = h; p && p.append(e); return e; };

/* ---------- Sons graves et déchirure, fabriqués sur place ---------- */
let A = null; const ctx = () => { if (son.coupe()) return null; try { A ||= new AudioContext(); A.state === "suspended" && A.resume(); return A; } catch { return null; } };
function grave(f = 62, f2 = 34, d = .45, v = .5) { const a = ctx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .05); }
function souffle(d = .35, f = 2600, f2 = 900, v = .22) { const a = ctx(); if (!a) return; const n = a.sampleRate * d | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = b; q.type = "bandpass"; q.Q.value = .8; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(q).connect(g).connect(a.destination); s.start(t); }

/* ---------- Particules, sur une seule toile ---------- */
function toile(parent) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), d = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * d; c.height = innerHeight * d; parent.append(c);
  let L = [], av = 0, mort = false;
  (function f(t) {
    if (mort || !c.isConnected) return; const k = Math.min(2.4, av ? (t - av) / 16.7 : 1); av = t; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    L = L.filter((p) => (p.v -= k) > 0);
    for (const p of L) {
      p.x += p.vx * k; p.y += p.vy * k; p.vx *= Math.pow(p.f, k); p.vy = p.vy * Math.pow(p.f, k) + p.g * k; p.w += p.s * k; x.globalAlpha = Math.min(1, p.v / p.e) * p.o; x.fillStyle = x.strokeStyle = p.c;
      if (p.q === "poudre") { const r = p.r * (1.9 - p.v / p.v0), G = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); G.addColorStop(0, p.c); G.addColorStop(1, "transparent"); x.fillStyle = G; x.fillRect(p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.q === "trait") { x.lineWidth = p.r; x.lineCap = "round"; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 2.6, p.y - p.vy * 2.6); x.stroke(); }
      else if (p.q === "flash") { const r = p.r * (p.v / p.v0), G = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); G.addColorStop(0, "#fff"); G.addColorStop(.2, "#dfeaffcc"); G.addColorStop(1, "transparent"); x.fillStyle = G; x.fillRect(p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.q === "morceau") { x.save(); x.translate(p.x, p.y); x.rotate(p.w); const z = p.r * (1 + (1 - p.v / p.v0) * p.z); x.scale(z * Math.cos(p.t += p.ts * k), z); x.drawImage(p.i, -p.i.lw / 2, -p.i.lh / 2, p.i.lw, p.i.lh); x.restore(); }
      else { x.save(); x.translate(p.x, p.y); x.rotate(p.w); x.scale(1, Math.abs(Math.cos(p.w * 1.7)) * .85 + .15); x.fillRect(-p.r, -p.r * .55, p.r * 2, p.r * 1.1); x.restore(); }
    }
    requestAnimationFrame(f);
  })(0);
  const mets = (o) => L.push({ vx: 0, vy: 0, g: 0, f: .97, w: al(0, 6), s: al(-.25, .25), r: 3, c: "#fff", v: 60, e: 22, o: 1, q: "", ...o, v0: o.v || 60 });
  return { mets, gerbe(n, px, py, cs, o = {}) { for (let i = 0; i < n; i++) { const a = al(o.a0 ?? 0, o.a1 ?? TAU), v = al(o.v0 ?? 3, o.v1 ?? 14); mets({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? .16, r: al(1.6, 4.6) * (o.t || 1), c: cs[i % cs.length], v: al(50, 120), q: o.q || "" }); } }, fin() { mort = true; c.remove(); } };
}
const COUL = { E: ["#ff5f9a", "#ffc2dc", "#b04cff"], L: ["#fff3cf", "#f0b34a", "#d98b1f"], S: ["#ff6fb5", "#ffd36e", "#8dffb0", "#6fe3ff", "#8f8bff", "#fff"], G: ["#fffaf0", "#f7d582", "#d99a35", "#fff"] };

/* ---------- Mise en scène ---------- */
let saute = null;
export const passer = () => saute && saute();
export async function ouvrirPack(k, bouton, cartes) {
  if (calme) return;
  await Promise.race([prepare(cartes), new Promise((r) => setTimeout(r, 1200))]);
  const B = bouton.getBoundingClientRect(), img = bouton.querySelector("img").src, S = el("sc sc-" + k, '<div class="voile"></div>', document.body), T = toile(S), cx = B.left + B.width / 2, cy = B.top + B.height / 2;
  const P = el("pq", "", S); P.style.cssText = `left:${B.left}px;top:${B.top}px;width:${B.width}px;height:${B.height}px`;
  let coupe = false; const stop = new Promise((ok) => { const t0 = performance.now(); saute = () => { if (performance.now() - t0 < 700) return; coupe = true; ok(); }; /* un double appui ne saute rien */ }), att = (ms) => coupe ? 0 : Promise.race([new Promise((r) => setTimeout(r, ms)), stop]);
  const an = (e, f, o) => e.animate(f, { fill: "forwards", easing: "cubic-bezier(.2,.8,.2,1)", ...o }), tremble = (n, d) => an(S, Array.from({ length: 9 }, (_, i) => ({ transform: i === 8 ? "none" : `translate(${al(-n, n)}px,${al(-n, n)}px)` })), { duration: d, easing: "linear" });
  const eclair = (c, d = 500) => { const e = el("ecl", "", S); e.style.background = c; an(e, [{ opacity: 0 }, { opacity: 1, offset: .14 }, { opacity: 0 }], { duration: d }).onfinish = () => e.remove(); };
  /* L'éventail des dos sort du pack : on devine la rareté avant de retourner */
  const EV = el("ev", "", P), n = cartes.length; cartes.forEach((c, i) => { const e = el("evc" + (c.h ? " h" : ""), '<img src="' + dos(c) + '" alt="">', EV); e.style.opacity = 0; });
  const eventail = (d, haut) => [...EV.children].forEach((e, i) => { const t = i - (n - 1) / 2; an(e, [{ opacity: 1, transform: "translateY(4%) scale(.8)" }, { opacity: 1, transform: `translate(${t * (n > 3 ? 27 : 32)}%,${-haut + Math.abs(t) * 6}%) rotate(${t * 8}deg) scale(${n > 3 ? .74 : .8})` }], { duration: d, delay: i * 70, easing: "cubic-bezier(.2,1.25,.35,1)" }); });
  const face = (clip, cl = "") => { const e = el("fc " + cl, '<img src="' + img + '" alt="">', P); e.style.clipPath = clip; return e; };
  const voile = (v, d) => an(S.querySelector(".voile"), [{}, { opacity: v }], { duration: d });
  bouton.style.visibility = "hidden"; const ai = document.querySelector("#ov .ou p"); if (ai) ai.style.opacity = 0; el("pas", "Touche encore pour passer", S);

  if (k === "main") {
    const F = face("none"); voile(.93, 420); grave(70, 30, .7, .5); await att(430);
    const R = el("fai ro", "", S), Z = el("fai bl", "", S), ang = (x0) => Math.atan2(cx - x0, cy + 60) * -180 / Math.PI;
    for (const [e, x0, s] of [[R, 0, 1], [Z, innerWidth, -1]]) { const a = ang(x0); an(e, [{ opacity: 0, transform: `rotate(${a - s * 34}deg)` }, { opacity: 1, transform: `rotate(${a + s * 26}deg)`, offset: .45 }, { opacity: 1, transform: `rotate(${a}deg)` }], { duration: 1150, easing: "ease-in-out" }); }
    const foule = setInterval(() => T.mets({ x: al(0, innerWidth), y: al(0, innerHeight * .9), r: al(18, 60), v: 9, e: 1, q: "flash" }), 130);
    await att(1150); son.cloche();
    for (let i = 0; i < 3 && !coupe; i++) { an(P, [{ transform: "scale(1)" }, { transform: `scale(${1.05 + i * .025})`, offset: .3 }, { transform: "scale(1)" }], { duration: 210 }); tremble(3 + i * 2, 190); await att(200); }
    clearInterval(foule); await att(130);
    /* Déchirure au centre, une moitié dans chaque coin */
    const z = Array.from({ length: 15 }, (_, i) => [50 + (i % 2 ? al(1, 4) : al(-4, -1)), i / 14 * 100]), g = face("polygon(0 0," + z.map((p) => p[0] + "% " + p[1] + "%").join() + ",0 100%)"), d = face("polygon(100% 0," + z.map((p) => p[0] + "% " + p[1] + "%").join() + ",100% 100%)"); F.remove();
    souffle(.4, 3200, 700, .3); grave(90, 28, .6, .55); eclair("radial-gradient(circle at 50% 44%,#fff,#ffdada88 34%,transparent 70%)", 560); tremble(8, 320);
    an(g, [{}, { transform: "translate(-86vw,10vh) rotate(-38deg)", opacity: .2 }], { duration: 900, easing: "cubic-bezier(.3,.05,.6,.7)" }); an(d, [{}, { transform: "translate(86vw,10vh) rotate(38deg)", opacity: .2 }], { duration: 900, easing: "cubic-bezier(.3,.05,.6,.7)" });
    if (!coupe) { T.gerbe(70, cx, cy, ["#ff2f45", "#ff8a97", "#fff"], { a0: 2.1, a1: 4.6, v1: 17, q: "trait" }); T.gerbe(70, cx, cy, ["#3d7bff", "#a9c6ff", "#fff"], { a0: -1.4, a1: 1, v1: 17, q: "trait" }); T.gerbe(50, cx, cy, ["#ff2f45", "#3d7bff", "#fff"], { v1: 11 }); }
    eventail(620, 4); await att(1150);
  } else if (k === "legende") {
    const F = face("none"), R = el("ray", "", S); R.style.left = cx + "px"; R.style.top = cy + "px"; voile(.97, 600);
    /* Fissures d'or : elles gagnent du terrain à chaque battement */
    let traits = ""; const br = (x, y, a, l, w, m) => { let p = `M${x | 0} ${y | 0}`; for (let i = 0; i < l; i++) { a += al(-.55, .55); const q = al(30, 62); x += Math.cos(a) * q; y += Math.sin(a) * q; p += `L${x | 0} ${y | 0}`; if (w > 3 && Math.random() < .34) br(x, y, a + (Math.random() < .5 ? -1 : 1) * al(.5, 1.1), 4, w * .5, 1); } traits += `<path pathLength="1" style="--m:${m}" stroke-width="${w}" d="${p}"/>`; };
    const morceaux = casser(bouton.querySelector("img"), B.width, B.height);
    for (let i = 0; i < 9; i++) br(335, 480, i / 9 * TAU + al(-.2, .2), 11, 7, 0);
    const fis = el("fis", `<svg viewBox="0 0 670 1004"><g class="h1">${traits}</g><g>${traits}</g></svg>`, P); await att(520);
    for (let i = 0; i < 3 && !coupe; i++) {
      for (const p of fis.querySelectorAll("path")) { const m = +p.style.getPropertyValue("--m"); an(p, [{}, { strokeDashoffset: m ? [1, .55, 0][i] : [.62, .26, 0][i] }], { duration: 300 }); }
      for (const [dt, v] of [[0, .6], [170, .4]]) { grave(66 + i * 6, 32, .34, v); an(P, [{}, { transform: `scale(${1.05 + i * .035})`, offset: .35 }, { transform: `scale(${1 + i * .02})` }], { duration: 240 }); tremble(2 + i * 3, 170); if (!coupe) T.gerbe(8 + i * 10, cx, cy, COUL.L, { v1: 6 + i * 3, g: .04, q: "trait" }); await att(170 + dt * .2); }
      an(R, [{}, { opacity: .3 + i * .3, transform: `translate(-50%,-50%) scale(${.5 + i * .3})` }], { duration: 400 }); await att(430 - i * 90);
    }
    an(P, [{}, { transform: "scale(.9)" }], { duration: 260, easing: "ease-in" }); await att(300);
    /* Explosion en éclats */
    if (!coupe) for (const e of morceaux) { const a = Math.atan2(e.my, e.mx) + al(-.35, .35), v = al(7, 21); T.mets({ x: cx + e.mx * .9, y: cy + e.my * .9, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, g: .22, f: .972, w: 0, s: al(-.11, .11), r: .9, z: al(-.2, 1), t: 0, ts: al(-.16, .16), v: al(70, 110), e: 30, q: "morceau", i: e.c }); }
    F.remove(); fis.remove(); an(P, [{}, { transform: "none" }], { duration: 120 }); grave(110, 24, 1.3, .8); souffle(.9, 1800, 160, .4); eclair("radial-gradient(circle at 50% 44%,#fffdf4,#ffe09a 40%,#ffb53d55 75%,transparent)", 900); tremble(13, 520);
    for (const q of [0, 130]) { const o = el("onde", "", S); o.style.left = cx + "px"; o.style.top = cy + "px"; an(o, [{ opacity: .95, transform: "translate(-50%,-50%) scale(.1)" }, { opacity: 0, transform: "translate(-50%,-50%) scale(3.6)" }], { duration: 1000, delay: q }); }
    an(R, [{}, { opacity: 1, transform: "translate(-50%,-50%) scale(1.5)" }], { duration: 700 });
    if (!coupe) { T.gerbe(150, cx, cy, COUL.L, { v1: 22, t: 1.25 }); T.gerbe(70, cx, cy, COUL.L, { v1: 26, q: "trait", g: .05 }); const pl = setInterval(() => { for (let i = 0; i < 3; i++) T.mets({ x: al(0, innerWidth), y: -12, vy: al(1.5, 4), vx: al(-.6, .6), g: .03, f: .995, r: al(1.6, 4.4), c: COUL.L[i], v: al(90, 190) }); }, 55); setTimeout(() => clearInterval(pl), 1900); }
    eventail(900, 2); son.gagne(); await att(1850);
  } else {
    /* Pesée : le poids s'affiche, se bloque, puis la bande s'arrache */
    const bas = face("inset(9.5% 0 0 0)"), ht = face("inset(0 0 90.5% 0)", "bd"), cible = [115, 125, 135, 145, 155, 170, 185, 205, 265][al(0, 9) | 0], pes = el("pes", "<b>0,0</b><span>livres</span>", S), b = pes.firstChild; voile(.5, 300); pes.style.top = Math.min(innerHeight - 110, B.bottom + 14) + "px";
    an(pes, [{ opacity: 0, transform: "translate(-50%,16px)" }, { opacity: 1, transform: "translate(-50%,0)" }], { duration: 260 }); an(P, [{}, { transform: "translateY(13px) scale(1.02,.975)", offset: .35 }, { transform: "translateY(5px)" }], { duration: 620, easing: "cubic-bezier(.3,1.5,.5,1)" }); grave(80, 46, .22, .35);
    const t0 = performance.now(); let dt = 0, s = 0; while ((dt = performance.now() - t0) < 950 && !coupe) { const x = dt / 950, v = cible * (1 - Math.pow(1 - x, 3)) + Math.sin(x * 26) * 9 * (1 - x); b.textContent = Math.max(0, v).toFixed(1).replace(".", ","); if (dt - s > 50 + x * 90) { s = dt; son.tic(); } await new Promise(requestAnimationFrame); }
    b.textContent = cible + ",0"; pes.classList.add("ok"); son.bon(); an(pes, [{}, { transform: "translate(-50%,0) scale(1.14)", offset: .3 }, { transform: "translate(-50%,0)" }], { duration: 300 }); await att(430);
    const la = el("lame", "", P); souffle(.34, 4200, 1900, .3); an(la, [{ left: "-6%", opacity: 1 }, { left: "104%", opacity: 1 }], { duration: 330, easing: "ease-in" }); const y = B.top + B.height * .095;
    for (let i = 0; i < 8 && !coupe; i++) { T.gerbe(4, B.left + B.width * i / 7, y, ["#fff", "#e9dfcc", "#c9c2b4"], { a0: -2.6, a1: -.5, v1: 7, q: "trait" }); await att(38); }
    la.remove(); an(ht, [{}, { transform: "translate(52%,-420%) rotate(46deg)", opacity: 0 }], { duration: 620, easing: "cubic-bezier(.3,0,.7,.6)" });
    if (!coupe) for (let i = 0; i < 16; i++) T.mets({ x: al(B.left, B.right), y, vx: al(-1.4, 1.4), vy: al(-3.4, -.6), r: al(22, 58), c: "#fff6e62b", v: al(36, 70), e: 40, q: "poudre" });
    eventail(560, 42); await att(620); an(bas, [{}, { transform: "translateY(90vh) rotate(5deg)" }], { duration: 620, easing: "cubic-bezier(.6,0,.9,.5)" }); an(pes, [{}, { opacity: 0 }], { duration: 250 }); await att(380);
  }
  saute = null; an(S, [{}, { opacity: 0 }], { duration: coupe ? 200 : 420, easing: "ease-in" }); setTimeout(() => { T.fin(); S.remove(); }, 1000);
}

/* Le pack découpé d'avance en 35 morceaux : rien à calculer au moment du choc */
function casser(img, w, h) {
  const c = 5, l = 7, d = Math.min(2, devicePixelRatio || 1), M = [], pt = Array.from({ length: l + 1 }, (_, j) => Array.from({ length: c + 1 }, (_, i) => [(i + (i && i < c ? al(-.34, .34) : 0)) / c * w, (j + (j && j < l ? al(-.34, .34) : 0)) / l * h]));
  for (let j = 0; j < l; j++) for (let i = 0; i < c; i++) {
    const q = [pt[j][i], pt[j][i + 1], pt[j + 1][i + 1], pt[j + 1][i]], X = q.map((p) => p[0]), Y = q.map((p) => p[1]), x0 = Math.min(...X), y0 = Math.min(...Y), lw = Math.max(...X) - x0, lh = Math.max(...Y) - y0, e = document.createElement("canvas"), x = e.getContext("2d");
    e.width = Math.ceil(lw * d); e.height = Math.ceil(lh * d); e.lw = lw; e.lh = lh; x.scale(d, d); x.beginPath(); q.forEach((p) => x.lineTo(p[0] - x0, p[1] - y0)); x.closePath(); x.save(); x.clip(); try { x.drawImage(img, -x0, -y0, w, h); } catch { /* image absente */ } x.restore(); x.strokeStyle = "#ffe2a0"; x.lineWidth = 1.6; x.stroke(); M.push({ c: e, mx: x0 + lw / 2 - w / 2, my: y0 + lh / 2 - h / 2 });
  }
  return M;
}

/* Avant de retourner une belle carte, elle se charge ; après, la pluie prend sa couleur. */
const DUREE = { C: 0, R: 0, E: 380, L: 850, S: 1150, G: 1700 };
export async function charge(b, r) {
  if (calme || !DUREE[r]) return; const G = b.closest(".tr"); b.classList.add("cha"); G.classList.add("foc"); b.style.setProperty("--dc", DUREE[r] + "ms");
  const n = { E: 1, L: 2, S: 3, G: 4 }[r]; for (let i = 0; i < n; i++) { grave(60 + i * 12, 34, .3, .3 + i * .1); await new Promise((ok) => setTimeout(ok, DUREE[r] / n)); }
}
export function pluie(b, r) {
  const G = b.closest(".tr"); setTimeout(() => G && G.classList.remove("foc"), 350); b.classList.remove("cha"); if (calme || !COUL[r]) return;
  const o = b.getBoundingClientRect(), S = el("sc", "", document.body), T = toile(S), x = o.left + o.width / 2, y = o.top + o.height / 2, n = { E: 34, L: 90, S: 130, G: 190 }[r]; T.gerbe(n, x, y, COUL[r], { v1: r === "E" ? 9 : 17, t: r === "G" ? 1.35 : 1 }); if (r !== "E") T.gerbe(n / 2 | 0, x, y, COUL[r], { v1: 21, q: "trait", g: .05 });
  setTimeout(() => { T.fin(); S.remove(); }, 2600);
}
