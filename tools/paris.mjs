/* Cotes et résultats des paris, à partir du pronostic calculé et des résultats de l'appli. */
import { cleNom } from "./modele.mjs";
const J = 864e5, rond = (x, a, b) => Math.round(Math.max(a, Math.min(b, x)) * 20) * 5;
export function fabriquer(D, FI, M) {
  const t = Date.now(), pro = {}, galas = [];
  const res = (G, f) => { const k = f[0] + "|" + f[1], w = G.r[k]; if (!w) return G.nj.includes(k) ? { w: "x" } : null; const g = w === f[0] ? "a" : w === f[1] ? "b" : ""; if (!g) return null; const fi = FI[w], adv = cleNom(w === f[0] ? f[1] : f[0]), c = fi && (fi.c || []).find((x) => x.q && x.r === "V" && cleNom(x.a) === adv && Math.abs(Date.parse(x.q) - Date.parse(G.u)) < 4 * J); return { w: g, m: c && "KSD".includes(c.m) ? c.m : "" }; };
  for (const G of D.G) { const u = Date.parse(G.u), ferme = Math.min(Date.parse(G.pu) || u, u), passe = ferme < t; if (passe && t - u > 75 * J) continue; const combats = [];
    for (const f of [...G.m, ...G.q]) { const k = f[0] + "|" + f[1], p = M.predire(f[0], f[1], u), c = { k, a: f[0], b: f[1] }, r = res(G, f); if (r) c.r = r; if (p) { const q = { a: p.p, b: 1 - p.p }; c.cote = {}; for (const s of ["a", "b"]) { c.cote[s] = rond(.93 / q[s], 1.05, 12); ["K", "S", "D"].forEach((m, i) => { c.cote[s + m] = rond(.88 / (q[s] * p[s][i]), 1.3, 25); }); } if (!passe) c.v = { p: +p.p.toFixed(3), a: p.a.map((x) => +x.toFixed(2)), b: p.b.map((x) => +x.toFixed(2)), pour: p.pour }; if (!passe) pro[G.id + "|" + k] = { p: +p.p.toFixed(3), a: p.a.map((x) => +x.toFixed(2)), b: p.b.map((x) => +x.toFixed(2)), pour: p.pour, n: p.nb }; } if (c.cote || c.r) combats.push(c); }
    galas.push({ id: G.id, n: G.n, l: G.l, u: G.u, ferme, combats }); }
  return { paris: { PB: { ok: M.bilan.ok, test: M.bilan.test, n: M.bilan.n }, galas }, pro };
}
