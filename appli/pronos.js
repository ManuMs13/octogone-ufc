/* Pronos, score, rangs et badges. Mêmes clés et mêmes règles que l'ancienne appli : personne ne perd ses pronos. */
export const memo = { get(k, d) { try { return JSON.parse(localStorage["octogone_" + k]) ?? d; } catch { return d; } }, set(k, v) { try { localStorage["octogone_" + k] = JSON.stringify(v); return true; } catch { return false; } } };
export const cle = (f) => f[0] + "|" + f[1], tous = (G) => [...G.m, ...G.q], t = (x) => new Date(x).getTime();
export const fin = (G) => t(G.u) + (G.ppv ? 4 : 3) * 36e5, passe = (G) => Date.now() > fin(G), direct = (G) => Date.now() >= t(G.pu) && !passe(G), ferme = (G) => Date.now() >= t(G.pu);
export const choix = (G, f) => (memo.get("picks", {})[G.id] || {})[cle(f)] || "";
export function poser(G, f, nom) { if (ferme(G) || G.r[cle(f)] || (nom !== f[0] && nom !== f[1])) return false; const P = memo.get("picks", {}), e = P[G.id] = P[G.id] || {}; e[cle(f)] === nom ? delete e[cle(f)] : e[cle(f)] = nom; return memo.set("picks", P); }
export const RANGS = [[0, "Amateur"], [30, "Prospect"], [80, "Contender"], [160, "Champion"], [300, "GOAT"]];
export function bilan(GS) {
  const P = memo.get("picks", {}); let pts = 0, juges = 0, bons = 0, attente = 0, faits = 0, serie = 0, mieux = 0, pleine = false, prophete = false;
  for (const G of GS) { const e = P[G.id] || {}, L = tous(G); let j = 0, b = 0, n = 0; for (const f of L) { const c = e[cle(f)], r = G.r[cle(f)]; if (!c) continue; n++; if (r) { j++; if (r === c) { b++; pts += f[3] ? 20 : 10; serie++; mieux = Math.max(mieux, serie); } else serie = 0; } else if (!G.nj.includes(cle(f))) attente++; } faits += n; juges += j; bons += b; if (L.length > 1 && n === L.length) pleine = true; if (j >= 4 && b === j) prophete = true; }
  let i = 0; RANGS.forEach((r, k) => { if (pts >= r[0]) i = k; });
  return { pts, juges, bons, attente, faits, serie, mieux, rang: RANGS[i][1], suite: RANGS[i + 1] || null, part: RANGS[i + 1] ? (pts - RANGS[i][0]) / (RANGS[i + 1][0] - RANGS[i][0]) : 1,
    badges: [["Premier sang", "Faire ton premier prono", faits > 0], ["Carte pleine", "Pronostiquer tous les combats d'un gala", pleine], ["Première victoire", "Un bon prono", bons > 0], ["En feu", "Trois bons pronos d'affilée", mieux >= 3], ["Prophète", "Quatre bons pronos ou plus sur un gala, sans erreur", prophete], ["Légende", "Atteindre 300 points", pts >= 300]] };
}
/* Moments d'alarme, calculés comme avant */
export const QUAND = [["24h", "24 h avant"], ["3h", "3 h avant"], ["1h", "1 h avant"], ["prelims", "Début des préliminaires"], ["main", "Début de la carte principale"]];
export const moment = (G, q) => q === "24h" ? t(G.u) - 864e5 : q === "3h" ? t(G.u) - 108e5 : q === "1h" ? t(G.u) - 36e5 : q === "prelims" ? t(G.pu) : t(G.u);
