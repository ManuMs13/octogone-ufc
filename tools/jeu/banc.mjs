/* Banc d'essai : le vrai code du serveur sur une vraie base SQLite en mémoire, avec une horloge réglable.
   Questions et cartes y sont fictives (les vraies ne sont pas dans ce dépôt). */
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import { onRequest } from "../../functions/api/jeu/[[route]].js";
const O = "https://jeu.test";
export function banc() {
  const db = new DatabaseSync(":memory:"); db.exec("PRAGMA foreign_keys=ON"); db.exec(fs.readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const faire = (s, a) => { const q = db.prepare(s); if (/^\s*(SELECT|WITH)|RETURNING/i.test(s)) return { results: q.all(...a).map((r) => ({ ...r })), meta: { changes: 0 } }; const r = q.run(...a); return { results: [], meta: { changes: Number(r.changes) } }; };
  const prep = (s, a = []) => ({ s, a, bind: (...b) => prep(s, b), all: async () => faire(s, a), run: async () => faire(s, a), first: async () => faire(s, a).results[0] ?? null });
  const JEU_DB = { prepare: (s) => prep(s), batch: async (l) => { db.exec("BEGIN"); try { const r = l.map((x) => faire(x.s, x.a)); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
  const env = { JEU_OUVERT: "1", JEU_SEL: "sel", JEU_DB, JEU_IMAGES: { get: async (k) => new Blob([k]).stream() }, JEU_DEBUT: "2027-01-01", PARIS: { galas: [] }, ASSETS: { fetch: async () => Response.json(env.PARIS) } };
  const qi = db.prepare("INSERT INTO questions(id,niveau,sujet,libre,contenu) VALUES(?,?,?,?,?)");
  for (const n of [1, 2, 3]) for (let i = 0; i < 60; i++) { const ph = i % 6 === 0, id = `n${n}-${i}`; qi.run(id, n, ph ? "Photo" : "S" + (i % 9), i % 4 === 3 ? 1 : 0, JSON.stringify({ q: "Q " + id, b: "bon " + id, f: ["f1", "f2", "f3"].map((x) => x + id), src: "src", ...(ph ? { img: "im" + id } : {}) })); }
  const ci = db.prepare("INSERT INTO cartes(id,r,info) VALUES(?,?,?)");
  for (const [r, n] of Object.entries({ C: 70, R: 52, E: 35, L: 13, S: 10, G: 5 })) for (let i = 0; i < n; i++) ci.run(r + i, r, JSON.stringify({ n: r + i }));
  let ip = 0;
  const appel = async (m, route, o, cookie, h = {}) => {
    const r = await onRequest({ env, params: { route: route.split("?")[0].split("/") }, request: new Request(`${O}/api/jeu/${route}`, { method: m, headers: { ...(m === "POST" ? { "content-type": "application/json", origin: O } : {}), ...(cookie ? { cookie } : {}), "cf-connecting-ip": "1.1.1." + ip, ...h }, body: m === "POST" ? JSON.stringify(o ?? {}) : undefined }) });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
    return { s: r.status, j, h: r.headers };
  };
  const joueur = async (pseudo) => { ip++; const r = await appel("POST", "inscription", { pseudo }); if (r.s !== 201) throw Error(pseudo + " " + JSON.stringify(r.j)); const c = r.h.get("set-cookie").split(";")[0]; return { c, code: r.j.code, pseudo, get: (x) => appel("GET", x, null, c), post: (x, o) => appel("POST", x, o, c) }; };
  const bonne = (p) => { const e = JSON.parse(db.prepare("SELECT etat FROM parties WHERE id=?").get(p).etat), id = e.ids ? e.ids[e.i] : e.q, b = JSON.parse(db.prepare("SELECT contenu FROM questions WHERE id=?").get(id).contenu).b; return (e.choix || e.noms).indexOf(b); };
  /* Joue jusqu'à n bonnes réponses, puis se trompe (ou s'arrête). */
  const quiz = async (j, n, classee = true, arret = false) => { let v = (await j.post("quiz/commencer", { classee })).j, r; for (let i = 0; ; i++) { const b = bonne(v.partie); if (i === n) return (arret ? await j.post("quiz/arreter", { partie: v.partie }) : await j.post("quiz/repondre", { partie: v.partie, etape: i, choix: (b + 1) % 4 })).j; r = (await j.post("quiz/repondre", { partie: v.partie, etape: i, choix: b })).j; if (r.fini) return r; v = (await j.post("quiz/suite", { partie: v.partie })).j; } };
  return { db, env, appel, joueur, bonne, quiz, un: (s, ...a) => db.prepare(s).get(...a) };
}
const vrai = Date.now; let decal = 0; Date.now = () => vrai() + decal;
export const heure = (iso) => { decal = new Date(iso).getTime() - vrai(); };
export const avance = (ms) => { decal += ms; };
let n = 0; export const ok = (x, m) => { if (!x) { console.error("ÉCHEC :", m); process.exit(1); } n++; };
export const bilan = (nom) => console.log(nom, ":", n, "contrôles réussis");
