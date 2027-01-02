/* Paris en gants gagnés en jouant : ni achat, ni retrait, ni valeur en argent.
   Les cotes et les résultats viennent de /paris.json, fabriqué à la construction du site : le navigateur ne décide de rien. */
import { Refus, identifiant } from "./jeu-compte.js";
export const PARIS = { min: 10, max: 200, parGala: 6, gainMax: 2000, rendu: 12 };
const J = 864e5, entier = (x) => Number.isSafeInteger(x);
async function galas(env, request) { const r = await env.ASSETS.fetch(new Request(new URL("/paris.json", request.url))); if (!r.ok) throw new Refus(503, "Les cotes sont indisponibles pour le moment."); return r.json(); }
export const gainDe = (mise, cote) => Math.min(PARIS.gainMax, Math.floor(mise * cote / 100));
/* Décide d'un pari : gagne, perdu, rendu, ou rien encore */
export function juger(p, d, t) {
  const G = d.galas.find((g) => g.id === p.gala), c = G && G.combats.find((x) => x.k === p.combat), vieux = t > p.ferme + PARIS.rendu * J;
  if (c && c.r) { if (c.r.w === "x") return "rendu"; if (c.r.w !== p.choix) return "perdu"; if (!p.issue) return "gagne"; if (c.r.m) return c.r.m === p.issue ? "gagne" : "perdu"; return vieux ? "rendu" : ""; }
  if (!c && G && t > p.ferme) return "rendu"; return vieux ? "rendu" : "";
}
async function solder(env, j, d) {
  const t = Date.now(), L = (await env.JEU_DB.prepare("SELECT * FROM paris WHERE joueur=? AND etat='ouvert' AND ferme<?").bind(j.id, t).all()).results, l = [];
  for (const p of L) { const e = juger(p, d, t); if (!e) continue; const g = e === "gagne" ? gainDe(p.mise, p.cote) : e === "rendu" ? p.mise : 0;
    /* Le crédit ne part que si cette demande vient de clore le pari : deux demandes au même instant ne paient pas deux fois. */
    l.push(env.JEU_DB.prepare("UPDATE paris SET etat=?,gain=?,solde=? WHERE id=? AND etat='ouvert'").bind(e, g, t, p.id)); l.push(env.JEU_DB.prepare("UPDATE joueurs SET g=g+? WHERE id=? AND changes()=1").bind(g, j.id)); }
  if (l.length) await env.JEU_DB.batch(l);
}
export async function liste(env, j, request) {
  const d = await galas(env, request); await solder(env, j, d); const [a, b, c] = await env.JEU_DB.batch([env.JEU_DB.prepare("SELECT g FROM joueurs WHERE id=?").bind(j.id), env.JEU_DB.prepare("SELECT id,gala,combat,a,b,choix,issue,mise,cote,ferme,quand,etat,gain FROM paris WHERE joueur=? AND etat<>'retire' ORDER BY quand DESC LIMIT 60").bind(j.id), env.JEU_DB.prepare("SELECT COUNT(*) n,SUM(etat='gagne') ok,SUM(CASE WHEN etat IN('gagne','perdu') THEN gain-mise ELSE 0 END) net,SUM(etat IN('gagne','perdu')) juges FROM paris WHERE joueur=? AND etat<>'retire'").bind(j.id)]);
  return { g: a.results[0].g, paris: b.results, bilan: c.results[0], regles: PARIS };
}
export async function parier(env, j, o, request) {
  const { gala, combat, choix, mise, cote } = o, issue = o.issue || ""; if (typeof gala !== "string" || typeof combat !== "string" || !["a", "b"].includes(choix) || !["", "K", "S", "D"].includes(issue) || !entier(cote)) throw new Refus(400, "Pari illisible.");
  if (!entier(mise) || mise < PARIS.min || mise > PARIS.max) throw new Refus(400, `La mise va de ${PARIS.min} à ${PARIS.max} gants.`);
  const d = await galas(env, request), G = d.galas.find((g) => g.id === gala), c = G && G.combats.find((x) => x.k === combat); if (!c || !c.cote) throw new Refus(404, "Ce combat n'est pas ouvert aux paris."); const t = Date.now(); if (t >= G.ferme || c.r) throw new Refus(409, "Les paris sont fermés pour ce gala.");
  const vraie = c.cote[choix + issue]; if (!entier(vraie)) throw new Refus(404, "Cette issue n'est pas proposée."); if (vraie !== cote) throw new Refus(409, "La cote vient de changer. Regarde la nouvelle avant de valider.");
  const id = identifiant(); let r;
  try { r = await env.JEU_DB.batch([
    env.JEU_DB.prepare("INSERT INTO paris(id,joueur,gala,combat,a,b,choix,issue,mise,cote,ferme,quand) SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12 WHERE (SELECT g FROM joueurs WHERE id=?2)>=?9 AND (SELECT COUNT(*) FROM paris WHERE joueur=?2 AND gala=?3 AND etat<>'retire')<?13").bind(id, j.id, gala, combat, c.a, c.b, choix, issue, mise, vraie, G.ferme, t, PARIS.parGala),
    env.JEU_DB.prepare("UPDATE joueurs SET g=g-? WHERE id=? AND changes()=1").bind(mise, j.id)]); }
  catch (e) { if (/UNIQUE/i.test(String(e.message) + String(e.cause?.message))) throw new Refus(409, "Tu as déjà un pari sur ce combat."); throw e; }
  if (r[0].meta.changes !== 1) { const n = (await env.JEU_DB.prepare("SELECT COUNT(*) n FROM paris WHERE joueur=? AND gala=? AND etat<>'retire'").bind(j.id, gala).first()).n; throw new Refus(409, n >= PARIS.parGala ? `${PARIS.parGala} paris par gala, pas plus.` : "Tu n'as pas assez de gants."); }
  return liste(env, j, request);
}
export async function retirer(env, j, o, request) {
  const p = typeof o.id === "string" && await env.JEU_DB.prepare("SELECT * FROM paris WHERE id=? AND joueur=? AND etat='ouvert'").bind(o.id, j.id).first(); if (!p) throw new Refus(404, "Pari introuvable."); if (Date.now() >= p.ferme) throw new Refus(409, "Le gala a commencé, ton pari ne peut plus être retiré.");
  await env.JEU_DB.batch([env.JEU_DB.prepare("UPDATE paris SET etat='retire',gain=mise WHERE id=? AND etat='ouvert'").bind(p.id), env.JEU_DB.prepare("UPDATE joueurs SET g=g+? WHERE id=? AND changes()=1").bind(p.mise, j.id)]); return liste(env, j, request);
}
