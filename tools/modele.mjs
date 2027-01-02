/* Pronostic calculé : régression logistique entraînée sur les combats passés des fiches (donnees/fiches.json).
   Chaque combat d'entraînement n'utilise que ce qui était connu la veille. Le test porte sur les 12 derniers mois,
   jamais vus à l'entraînement, et sa réussite est affichée telle quelle dans l'appli. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), J = 864e5, borne = (x, a, b) => Math.max(a, Math.min(b, x)), sig = (x) => 1 / (1 + Math.exp(-x));
export const cleNom = (n) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
function preparer(F) {
  const P = {}, B = new Map(); for (const [n, f] of Object.entries(F)) { const k = cleNom(n); P[k] = { f, c: (f.c || []).filter((c) => c.q).map((c) => ({ ...c, j: Date.parse(c.q) })).sort((a, b) => a.j - b.j) }; }
  for (const [k, p] of Object.entries(P)) for (const c of p.c) { const o = cleNom(c.a), [a, b] = k < o ? [k, o] : [o, k], id = a + "|" + b + "|" + c.q; if (!B.has(id)) B.set(id, { a, b, j: c.j, w: c.r === "V" ? k : c.r === "D" ? o : "", m: c.m, ufc: /\bUFC\b/.test(c.e) }); }
  const L = [...B.values()].sort((x, y) => x.j - y.j), E = {}, H = {}; for (const x of L) { x.ea = E[x.a] ?? 1500; x.eb = E[x.b] ?? 1500; if (x.w) { const p = 1 / (1 + 10 ** ((x.eb - x.ea) / 400)), K = (x.ufc ? 46 : 34) * (x.m === "K" || x.m === "S" ? 1.15 : 1), d = K * ((x.w === x.a ? 1 : 0) - p); E[x.a] = x.ea + d; E[x.b] = x.eb - d; } (H[x.a] ||= []).push([x.j, E[x.a] ?? 1500]); (H[x.b] ||= []).push([x.j, E[x.b] ?? 1500]); }
  return { P, L, E };
}
/* État d'un combattant juste avant une date */
function etat(P, k, j) {
  const p = P[k]; if (!p) return null; const C = p.c.filter((c) => c.j < j - J), n = C.length; if (n < 3) return null; let v = 0, ko = 0, so = 0, dec = 0, dk = 0, ds = 0, dd = 0, u = 0, uv = 0, forme = 0, poids = 0, se = 0;
  for (const c of C) { const w = c.r === "V"; if (w) { v++; c.m === "K" ? ko++ : c.m === "S" ? so++ : dec++; } else if (c.r === "D") c.m === "K" ? dk++ : c.m === "S" ? ds++ : dd++; if (/\bUFC\b/.test(c.e)) { u++; if (w) uv++; } }
  C.slice(-5).forEach((c, i) => { const q = i + 1; poids += q; forme += c.r === "V" ? q : c.r === "D" ? 0 : q / 2; }); for (let i = n - 1; i >= 0 && C[i].r === C[n - 1].r; i--) se++; const d = n - v, dern = C[n - 1];
  return { n, v, d, ko, so, dec, dk, ds, dd, u, tx: (v + 2) / (n + 4), tu: (uv + 1.5) / (u + 3), fo: forme / poids, se: dern.r === "V" ? Math.min(se, 8) : dern.r === "D" ? -Math.min(se, 4) : 0, age: p.f.n ? (j - Date.parse(p.f.n)) / J / 365.25 : null, al: p.f.al || null, h: p.f.h || null, pause: (j - dern.j) / J / 365.25, kr: dern.r === "D" && dern.m === "K" ? 1 : 0 };
}
const traits = (a, b, ea, eb) => [(ea - eb) / 200, (a.tx - b.tx) * 4, (a.tu - b.tu) * 3, (a.fo - b.fo) * 1.5, (a.se - b.se) / 4, a.age && b.age ? (b.age - a.age) / 6 : 0, a.age && b.age ? (Math.max(0, a.age - 35) - Math.max(0, b.age - 35)) / -3 : 0, a.al && b.al ? borne((a.al - b.al) / 10, -2, 2) : 0, (Math.log(a.n) - Math.log(b.n)), b.kr - a.kr, Math.max(0, b.pause - 1) - Math.max(0, a.pause - 1)];
function apprendre(X, Y, l2) { const n = X[0].length, w = Array(n).fill(0); for (let t = 0; t < 1500; t++) { const g = Array(n).fill(0); for (let i = 0; i < X.length; i++) { let s = 0; for (let k = 0; k < n; k++) s += w[k] * X[i][k]; const e = sig(s) - Y[i]; for (let k = 0; k < n; k++) g[k] += e * X[i][k]; } for (let k = 0; k < n; k++) w[k] -= .6 * (g[k] / X.length + l2 * w[k]); } return w; }
const pt = (w, x) => sig(x.reduce((s, v, k) => s + v * w[k], 0));
/* Huit mesures tirées des combats, rangées de 0 à 100 parmi tous les combattants suivis */
export const AXES = ["KO", "Soumission", "Finition rapide", "Longs combats", "Solidité", "Forme", "Expérience", "Niveau"];
export function profils(F) {
  const { P, E } = preparer(F), t = Date.now(), B = {}; for (const n of Object.keys(F)) { const k = cleNom(n), e = etat(P, k, t); if (!e || !F[n].v) continue; const C = P[k].c, G = C.filter((c) => c.r === "V"), lg = C.filter((c) => c.t >= 3), dec = (x, y, m) => (x + m * 3) / (y + 3); B[n] = [dec(e.ko, e.v, .42), dec(e.so, e.v, .2), dec(G.filter((c) => c.t === 1 && (c.m === "K" || c.m === "S")).length, e.v, .3), dec(lg.filter((c) => c.r === "V").length, lg.length, .55), 1 - dec(e.dk + e.ds, e.n, .12), e.fo, e.n, E[k] ?? 1500]; }
  const N = Object.keys(B), O = {}; for (const n of N) O[n] = B[n].map((v, i) => { let m = 0, g = 0; for (const o of N) { const w = B[o][i]; if (w < v) m++; else if (w === v) g++; } return Math.round((m + g / 2) / N.length * 100); }); return O;
}
/* Issue : ce que le vainqueur fait d'habitude, croisé avec ce que le perdant subit, ramené vers la moyenne quand il y a peu de combats */
const MOY = [.42, .2, .38], issue = (g, p) => { const A = [g.ko, g.so, g.dec].map((x, i) => (x + MOY[i] * 6) / (g.v + 6)), B = [p.dk, p.ds, p.dd].map((x, i) => (x + MOY[i] * 6) / (p.d + 6)), M = A.map((x, i) => x * B[i] / MOY[i]), s = M.reduce((a, b) => a + b, 0); return M.map((x) => x / s); };
export function modele(F) {
  const { P, L, E } = preparer(F), S = []; for (const x of L) { if (!x.w || !x.ufc || x.j < Date.parse("2016-01-01")) continue; const a = etat(P, x.a, x.j), b = etat(P, x.b, x.j); if (a && b) S.push({ j: x.j, x: traits(a, b, x.ea, x.eb), y: x.w === x.a ? 1 : 0, a, b, m: x.m }); }
  const fin = S[S.length - 1].j, lim = fin - 365 * J, app = S.filter((s) => s.j < lim), test = S.filter((s) => s.j >= lim), w0 = apprendre(app.map((s) => s.x), app.map((s) => s.y), .004); let ok = 0, br = 0, ll = 0, mo = 0, mn = 0; const cal = {}; for (const s of test) { const p = pt(w0, s.x); if ((p > .5) === (s.y === 1)) ok++; br += (p - s.y) ** 2; ll -= Math.log(s.y ? p : 1 - p); const q = Math.max(p, 1 - p), c = Math.min(9, Math.floor(q * 10)) * 10; (cal[c] ||= [0, 0])[0]++; if ((p > .5) === (s.y === 1)) cal[c][1]++; const I = s.y ? issue(s.a, s.b) : issue(s.b, s.a), v = { K: 0, S: 1, D: 2 }[s.m]; if (v !== undefined) { mn++; if (I.indexOf(Math.max(...I)) === v) mo++; } }
  const w = apprendre(S.map((s) => s.x), S.map((s) => s.y), .004), bilan = { n: S.length, test: test.length, ok, taux: ok / test.length, brier: br / test.length, ll: ll / test.length, issue: mo / mn, cal, w: w.map((x) => +x.toFixed(3)) };
  const predire = (na, nb, quand) => { const ka = cleNom(na), kb = cleNom(nb), a = etat(P, ka, quand), b = etat(P, kb, quand); if (!a || !b) return null; const x = traits(a, b, E[ka] ?? 1500, E[kb] ?? 1500), p = borne(pt(w, x), .08, .92), R = [["Niveau des adversaires battus", x[0] * w[0]], ["Bilan global", x[1] * w[1]], ["Bilan à l'UFC", x[2] * w[2]], ["Forme récente", x[3] * w[3] + x[4] * w[4]], ["Âge", x[5] * w[5] + x[6] * w[6]], ["Allonge", x[7] * w[7]], ["Expérience", x[8] * w[8]], ["Fraîcheur", x[9] * w[9] + x[10] * w[10]]].sort((m, n) => Math.abs(n[1]) - Math.abs(m[1])); return { p, a: issue(a, b), b: issue(b, a), pour: R.slice(0, 4).filter((r) => Math.abs(r[1]) > .03).map(([t, v]) => [t, +v.toFixed(2)]), nb: Math.min(a.n, b.n) }; };
  return { bilan, predire };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const { bilan, predire } = modele(JSON.parse(fs.readFileSync(path.join(R, "donnees/fiches.json"), "utf8")).f); console.log(JSON.stringify(bilan, null, 1)); for (const [a, b] of [["Joshua Van", "Manel Kape"], ["Carlos Prates", "Michael Morales"], ["Islam Makhachev", "Carlos Prates"]]) console.log(a, b, JSON.stringify(predire(a, b, Date.now()))); }
