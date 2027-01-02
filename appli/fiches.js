/* Combattants : rang, galas et fiche. Le bilan affiché vient des galas suivis ici, rien d'autre. */
import { cle, tous, passe } from "./pronos.js";
const sl = (n) => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const slug = sl;
export function annuaire(D) {
  const M = new Map();
  for (const r of D.R) { if (r.p4p) continue; if (r.c) M.set(r.c, { n: r.c, d: r.k, r: "C", fem: r.fem }); r.f.forEach((n, i) => M.has(n) || M.set(n, { n, d: r.k, r: i + 1, fem: r.fem })); }
  for (const [n, d] of D.FRX) M.has(n) || M.set(n, { n, d, r: 0 });
  const CH = new Map(); for (const r of D.R) if (!r.p4p && r.c) CH.set(r.c, r.k); for (const [n, d] of CH) Object.assign(M.get(n), { d, r: "C" });
  for (const G of D.G) for (const f of tous(G)) for (const n of [f[0], f[1]]) M.has(n) || M.set(n, { n, d: /^Poids (?!convenu)/.test(f[2]) ? f[2].slice(6).replace(/^./, (x) => x.toUpperCase()) : "", r: 0 });
  for (const n of D.FR) M.has(n) && (M.get(n).fr = 1);
  return M;
}
export const parcours = (D, n) => { const P = [], A = []; for (const G of D.G) for (const f of tous(G)) if (f[0] === n || f[1] === n) { const r = G.r[cle(f)]; (r || passe(G) ? P : A).push({ G, f, adv: f[0] === n ? f[1] : f[0], r: r ? (r === n ? 1 : 0) : null }); } return { passes: P.reverse(), avenir: A }; };
