/* Serveur des jeux. Liaisons : JEU_DB (D1), JEU_IMAGES (KV), JEU_SEL (secret).
   Tant que JEU_OUVERT ne vaut pas "1", rien ne répond : le code peut être en ligne sans ouvrir les jeux. */
import { GAINS, GANTS, PACKS, PALIERS, jourDe, lundi } from "../../_lib/jeu-regles.js";
import { Refus, rep, empreinte, identifiant, nouveauCode, codePropre, pseudoValide, limiter, ouvrirSession, joueurConnecte, fermerSession } from "../../_lib/jeu-compte.js";
import * as P from "../../_lib/jeu-parties.js";
import * as Q from "../../_lib/jeu-paris.js";

async function corps(request) {
  if (!/^application\/json\b/i.test(request.headers.get("content-type") || "")) throw new Refus(415, "Requête refusée.");
  if (request.headers.get("origin") !== new URL(request.url).origin) throw new Refus(403, "Requête refusée.");
  const t = await request.text();
  if (t.length > 2048) throw new Refus(413, "Requête trop longue.");
  let o; try { o = JSON.parse(t); } catch { o = null; }
  if (!o || typeof o !== "object" || Array.isArray(o)) throw new Refus(400, "Requête illisible.");
  return o;
}
async function fiche(env, j) {
  const jour = jourDe(Date.now());
  await P.solderSemaines(env, jour);
  const ouverte = await P.partieOuverte(env, j, jour);
  const [a, b, c] = await env.JEU_DB.batch([
    env.JEU_DB.prepare("SELECT *,EXISTS(SELECT 1 FROM parties WHERE joueur=?1 AND type='roue' AND jour=?2 AND compte=1) roue FROM joueurs WHERE id=?1").bind(j.id, jour),
    env.JEU_DB.prepare("SELECT (SELECT COUNT(*) FROM possessions WHERE joueur=?1) eues,(SELECT COUNT(*) FROM cartes WHERE actif=1) total,(SELECT COUNT(*) FROM cartes WHERE actif=1 AND r<>'G' AND id NOT IN (SELECT carte FROM possessions WHERE joueur=?1)) reste").bind(j.id),
    env.JEU_DB.prepare("SELECT semaine,place,points,gants FROM primes WHERE joueur=? ORDER BY semaine DESC LIMIT 1").bind(j.id),
  ]);
  const x = a.results[0], prime = c.results[0];
  return { pseudo: x.pseudo, g: x.g, points: x.pts, serie: x.jn % GAINS.jours, quizFait: x.q === jour && !ouverte, quizEnCours: !!ouverte, photoFaite: x.rj === jour, roueFaite: x.roue === 1,
    ...b.results[0], prime: prime && prime.semaine === lundi(jour, 1) ? prime : null, regles: { PALIERS, GANTS, GAINS, PACKS } };
}
const ROUTES = {
  "GET moi": async ({ env, j }) => rep(await fiche(env, j)),
  "GET album": async ({ env, j }) => rep(await P.album(env, j)),
  "GET classement": async ({ env, j, url }) => rep(await P.classement(env, j, url.searchParams.get("type"))),
  "POST roue": async ({ env, j }) => rep(await P.tournerRoue(env, j)),
  "POST pack": async ({ env, j, o }) => rep(await P.ouvrirPack(env, j, String(o.pack))),
  "GET paris": async ({ env, j, request }) => rep(await Q.liste(env, j, request)),
  "POST paris/placer": async ({ env, j, o, request }) => rep(await Q.parier(env, j, o, request)),
  "POST paris/retirer": async ({ env, j, o, request }) => rep(await Q.retirer(env, j, o, request)),
  "POST quiz/commencer": async ({ env, j, o }) => rep(await P.commencerQuiz(env, j, o.classee === true)),
  "POST quiz/repondre": async ({ env, j, o }) => rep(await P.repondreQuiz(env, j, o.partie, o.etape, o.choix)),
  "POST quiz/suite": async ({ env, j, o }) => rep(await P.suiteQuiz(env, j, o.partie)),
  "POST quiz/joker": async ({ env, j, o }) => rep(await P.jokerQuiz(env, j, o.partie, o.etape, o.joker)),
  "POST quiz/arreter": async ({ env, j, o }) => rep(await P.arreterQuiz(env, j, o.partie)),
  "POST photo/commencer": async ({ env, j }) => rep(await P.commencerPhoto(env, j)),
  "POST photo/repondre": async ({ env, j, o }) => rep(await P.repondrePhoto(env, j, o.partie, o.essai, o.choix)),
  "POST supprimer": async ({ env, j, o }) => {
    if ((await empreinte(codePropre(o.code))) !== j.code) throw new Refus(403, "Ce code n'est pas le bon.");
    await env.JEU_DB.prepare("DELETE FROM joueurs WHERE id=?").bind(j.id).run();
    return rep({ ok: true }, 200, await fermerSession(env, new Request("https://x/")));
  },
};
const OUVERTES = {
  "POST inscription": async ({ env, request, o }) => {
    const { pseudo, cle } = pseudoValide(o.pseudo);
    await limiter(env, request, "inscription", 60, 86400); // en 4G, beaucoup de téléphones partagent la même adresse
    const id = identifiant(), code = nouveauCode();
    try {
      await env.JEU_DB.prepare("INSERT INTO joueurs(id,pseudo,cle,code,g,cree) VALUES(?,?,?,?,?,?)")
        .bind(id, pseudo, cle, await empreinte(codePropre(code)), GAINS.depart, jourDe(Date.now())).run();
    } catch (e) {
      if (/UNIQUE/i.test(String(e.message) + String(e.cause?.message))) throw new Refus(409, "Ce pseudo est déjà pris.");
      throw e;
    }
    return rep({ pseudo, code }, 201, await ouvrirSession(env, id));
  },
  "POST connexion": async ({ env, request, o }) => {
    await limiter(env, request, "connexion", 20, 900);
    let cle = ""; try { ({ cle } = pseudoValide(o.pseudo)); } catch { /* même réponse que pour un mauvais code */ }
    const j = await env.JEU_DB.prepare("SELECT id,bloque FROM joueurs WHERE cle=? AND code=?").bind(cle, await empreinte(codePropre(o.code))).first();
    if (!j) throw new Refus(401, "Pseudo ou code incorrect.");
    if (j.bloque) throw new Refus(403, "Ce compte est suspendu.");
    return rep({ ok: true }, 200, await ouvrirSession(env, j.id));
  },
  "POST deconnexion": async ({ env, request }) => rep({ ok: true }, 200, await fermerSession(env, request)),
};
async function servir(env, cle, age) {
  const b = await env.JEU_IMAGES.get(cle, { type: "stream", cacheTtl: 86400 });
  if (!b) throw new Refus(404, "Image introuvable.");
  return new Response(b, { headers: { "content-type": cle.startsWith("video:") ? "video/mp4" : cle.startsWith("son:") ? "audio/mp4" : "image/webp", "cache-control": age ? `private, max-age=${age}` : "no-store" } });
}

export async function onRequest({ request, env, params }) {
  if (env.JEU_OUVERT !== "1" || !env.JEU_DB || !env.JEU_IMAGES || !env.JEU_SEL) return rep({ erreur: "Les jeux ne sont pas encore ouverts." }, 503);
  const route = params.route || [], url = new URL(request.url), nom = `${request.method} ${route.join("/")}`;
  try {
    if (Object.hasOwn(OUVERTES, nom)) return await OUVERTES[nom]({ env, request, o: await corps(request) });
    const estImage = request.method === "GET" && ((route[0] === "carte" && route.length === 2) || (route[0] === "image" && route.length === 3) || (route[0] === "clip" && route.length === 2));
    if (!estImage && !Object.hasOwn(ROUTES, nom)) throw new Refus(404, "Adresse inconnue.");
    const o = request.method === "POST" ? await corps(request) : null, j = await joueurConnecte(env, request);
    if (!estImage) return await ROUTES[nom]({ env, request, url, o, j });
    if (route[0] === "image") return await servir(env, await P.image(env, j, route[1], Number(route[2])), 0);
    if (route[0] === "clip") return await servir(env, await P.suiteClip(env, j, route[1]), 0);
    const a = await env.JEU_DB.prepare("SELECT 1 FROM possessions WHERE joueur=? AND carte=?").bind(j.id, route[1]).first();
    if (!a) throw new Refus(404, "Image introuvable.");
    return await servir(env, `carte:${route[1]}`, 604800);
  } catch (e) {
    if (e instanceof Refus) return rep({ erreur: e.message }, e.statut);
    console.error("jeu", nom, e.message);
    return rep({ erreur: "Un souci de notre côté. Réessaie dans un instant." }, 500);
  }
}
