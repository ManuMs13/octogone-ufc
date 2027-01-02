/* Comptes des jeux : un pseudo et un code de récupération, sans e-mail.
   La base ne garde que l'empreinte du code et celle de la session. */
const enc = new TextEncoder();
const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
const SESSION = 180 * 86400;

export class Refus extends Error { constructor(statut, message) { super(message); this.statut = statut; } }
export const rep = (o, status = 200, plus = {}) => new Response(JSON.stringify(o), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...plus },
});
export async function empreinte(t) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(t)));
  return Array.from(h, (x) => x.toString(16).padStart(2, "0")).join("");
}
export const identifiant = () => crypto.randomUUID();
export function nouveauCode() {
  let c = "";
  while (c.length < 16) for (const x of crypto.getRandomValues(new Uint8Array(32))) if (x < 240 && c.length < 16) c += ALPHABET[x % 30];
  return c.match(/.{4}/g).join("-");
}
export const codePropre = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/* Deux pseudos qui se ressemblent trop (casse, accents, espaces) sont le même. */
export const clePseudo = (p) => p.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b" };
const INTERDITS = ["hitler", "nazi", "negre", "nigger", "nigga", "bougnoul", "youpin", "pedophil", "pedofil", "encule", "connard", "connasse",
  "salope", "putain", "batard", "tapette", "faggot", "tarlouze", "fdp", "ntm", "niquetamere", "viol", "suicid", "daesh", "bitch", "fuck", "cunt", "rapist"];
const PERMIS = ["violet", "violon"];
const RESERVES = ["admin", "administrateur", "moderateur", "octogone", "support", "danawhite", "ufc"];
export function pseudoValide(p) {
  p = String(p || "").normalize("NFC").trim().replace(/\s+/g, " ");
  if (!/^[\p{Script=Latin}0-9 _.-]{3,16}$/u.test(p)) throw new Refus(400, "Ton pseudo doit faire 3 à 16 caractères : lettres, chiffres, espace, tiret ou point.");
  const cle = clePseudo(p);
  if (cle.length < 3) throw new Refus(400, "Il faut au moins 3 lettres ou chiffres dans ton pseudo.");
  let t = cle.replace(/[0134578]/g, (x) => LEET[x]);
  if (RESERVES.includes(t) || RESERVES.includes(cle)) throw new Refus(400, "Ce pseudo est réservé. Choisis-en un autre.");
  for (const x of PERMIS) t = t.replaceAll(x, "");
  if (INTERDITS.some((m) => t.includes(m))) throw new Refus(400, "Ce pseudo n'est pas accepté. Choisis-en un autre.");
  return { pseudo: p, cle };
}

/* Limite par adresse IP. Seule une empreinte salée est gardée, et elle expire. */
export async function limiter(env, request, action, max, duree) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const cle = await empreinte(`${env.JEU_SEL}|${action}|${ip}`), t = Math.floor(Date.now() / 1000);
  const l = await env.JEU_DB.prepare(
    `INSERT INTO essais(cle,n,fin) VALUES(?1,1,?2) ON CONFLICT(cle) DO UPDATE SET
     n=CASE WHEN fin<?3 THEN 1 ELSE n+1 END, fin=CASE WHEN fin<?3 THEN ?2 ELSE fin END RETURNING n`).bind(cle, t + duree, t).first();
  if (l.n > max) throw new Refus(429, "Trop d'essais. Réessaie un peu plus tard.");
}

const cookie = (v, age) => `jeu=${v}; Path=/api/jeu; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
export async function ouvrirSession(env, joueur) {
  const v = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, "0")).join(""), t = Math.floor(Date.now() / 1000);
  await env.JEU_DB.batch([
    env.JEU_DB.prepare("DELETE FROM sessions WHERE joueur=? AND fin<?").bind(joueur, t),
    env.JEU_DB.prepare("INSERT INTO sessions VALUES(?,?,?)").bind(await empreinte(v), joueur, t + SESSION),
  ]);
  return { "set-cookie": cookie(v, SESSION) };
}
const lireCookie = (request) => (/(?:^|;\s*)jeu=([0-9a-f]{64})/.exec(request.headers.get("cookie") || "") || [])[1];
export async function joueurConnecte(env, request) {
  const v = lireCookie(request);
  if (!v) throw new Refus(401, "Connecte-toi pour jouer.");
  const j = await env.JEU_DB.prepare("SELECT j.* FROM sessions s JOIN joueurs j ON j.id=s.joueur WHERE s.jeton=? AND s.fin>?")
    .bind(await empreinte(v), Math.floor(Date.now() / 1000)).first();
  if (!j) throw new Refus(401, "Connecte-toi pour jouer.");
  if (j.bloque) throw new Refus(403, "Ce compte est suspendu.");
  return j;
}
export async function fermerSession(env, request) {
  const v = lireCookie(request);
  if (v) await env.JEU_DB.prepare("DELETE FROM sessions WHERE jeton=?").bind(await empreinte(v)).run();
  return { "set-cookie": cookie("", 0) };
}
