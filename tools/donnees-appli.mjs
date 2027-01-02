/* Transforme les constantes d'index.html (tenues à jour par la routine) en données pour la nouvelle appli.
   index.html reste la seule source : la routine et le vérificateur ne changent pas. */
import fs from "node:fs";
import vm from "node:vm";

const DIV = [["Light Heavyweight", "mi-lourds"], ["Strawweight", "pailles"], ["Flyweight", "mouches"], ["Bantamweight", "coqs"], ["Featherweight", "plumes"], ["Lightweight", "légers"], ["Welterweight", "welters"], ["Middleweight", "moyens"], ["Heavyweight", "lourds"]];
/* « Titre Flyweight (F) — ceinture vacante » devient « Titre des mouches femmes, ceinture vacante » */
export function division(t) {
  const lb = t.match(/^Catchweight (\d+) lb$/); if (lb) return "Poids convenu, " + Math.round(lb[1] * .4536) + " kg";
  const d = DIV.find((x) => t.includes(x[0])); if (!d) return t;
  const nom = d[1] + (t.includes("(F)") ? " femmes" : ""), fin = (t.split("—")[1] || "").trim();
  if (t.includes("BMF")) return "Titre BMF, poids " + nom;
  if (!t.startsWith("Titre")) return "Poids " + nom;
  return "Titre des " + nom + (/intérim/i.test(t) ? " par intérim" : fin && fin !== d[0] ? ", " + fin : "");
}
const propre = (s) => String(s || "").replace(/[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, "").replace(/\s+/g, " ").trim();
/* Thèmes du coin vidéo, d'après l'étiquette posée par la routine */
function themes(tag, titre) {
  const t = tag || "", r = [];
  if (/KO|Finitions|Highlights|Combat complet|Archives/.test(t) || /\bKO\b|knockout|submission|soumission/i.test(titre)) r.push("ko");
  if (/Combattant|Short$/.test(t) && !r.includes("ko")) r.push("tech");
  if (t.includes("🇫🇷")) r.push("fr");
  if (/News|Podcast|Interview|Media day|Débat|Réactions|Récap|Preview|Picks|Pronos|Analyse|Embedded|Countdown|Coulisses|Face|Trailer|UFC/.test(t)) r.push("actu");
  return r.length ? r : ["actu"];
}
export function donnees(html, { choisies = [], photos = {}, archives = [], fiches = {} } = {}) {
  html = html.replace(/\r/g, "");
  const a = html.indexOf("/* ============ DONNÉES"), b = html.indexOf("/* ============ ÉTAT / STOCKAGE");
  if (a < 0 || b < a) throw new Error("index.html : bloc de données introuvable");
  const c = vm.createContext({}); vm.runInContext(html.slice(a, b).replace(/^const /gm, "var "), c, { timeout: 3000 });
  for (const k of ["EVENTS", "RANKINGS", "NEWS", "VIDEOS", "RESULTS", "DIFFUSION_FR", "FR_SET", "FR_EXTRA"]) if (!c[k]) throw new Error("index.html : " + k + " introuvable");
  /* « Natália Silva » et « Natalia Silva » sont la même personne : l'orthographe du classement gagne partout. */
  const sans = (n) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, ""), OFF = {}; for (const r of c.RANKINGS) for (const n of [r.c, ...r.f]) if (n) OFF[sans(n)] = OFF[sans(n)] || n; const un = (n) => typeof n === "string" && OFF[sans(n)] || n;
  const RES = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.split("|").map(un).join("|"), un(v)]));
  const combat = (f) => [un(f[0]), un(f[1]), division(f[2]), f[3] ? 1 : 0];
  const G = c.EVENTS.map((e, i) => {
    const l = e.loc.split(",").map(propre), n = e.name.split(" : ")[0].replace("UFC Fight Night", "Fight Night");
    return { id: e.id, n: propre(n), u: e.mainUTC, pu: e.prelimsUTC, est: e.est ? 1 : 0, ppv: e.type === "ppv" ? 1 : 0, fr: e.fr ? 1 : 0, s: l[0], l: (l[1] || "").replace(" Olympic Park", ""), no: propre(e.notes), m: e.main.map(combat), q: e.prelims.map(combat), r: RES(c.RESULTS[e.id] || {}), nj: e.nonJuges || [], ia: (c.AI_ANALYSIS || {})[e.id] || {}, p: archives.length ? i % archives.length : 0 };
  });
  const NOM = { "Pailles (F)": "Pailles femmes", "Mouches (F)": "Mouches femmes", "Coqs (F)": "Coqs femmes", "P4P Hommes": "Toutes catégories", "P4P Femmes": "Toutes catégories femmes" };
  const R = c.RANKINGS.map((d) => ({ k: NOM[d.n] || propre(d.n).replace("Poids ", ""), lb: d.lb ? parseInt(d.lb) : 0, c: d.c || "", f: d.f, p4p: /^P4P/.test(d.n) ? 1 : 0, fem: /\(F\)|Femmes/.test(d.n) ? 1 : 0 }));
  R.sort((x, y) => x.p4p - y.p4p);
  const N = c.NEWS.map((n) => { const i = n.t.indexOf(" · "); return { c: propre(i < 0 ? "Actu" : n.t.slice(0, i)), d: propre(i < 0 ? n.t : n.t.slice(i + 3)), h: propre(n.h), p: propre(n.p), l: n.l, ls: propre(n.ls), f: (n.img && n.img.f) || "", y: (n.img && n.img.y) || "" }; });
  const ids = new Set(c.VIDEOS.map((v) => v.y)), deja = new Set(), V = [];
  for (const [y, t, ch, th] of choisies) if (ids.has(y)) { deja.add(y); V.push({ y, t, a: ch, c: [th], v: 1 }); }
  const reste = c.VIDEOS.filter((v) => !deja.has(v.y) && deja.add(v.y)).map((v) => ({ y: v.y, t: propre(v.t), a: propre(v.ch), c: themes(v.tag, v.t), v: /short/i.test(v.tag + v.t) ? 1 : 0, s: /Podcast|News|Débat|Récap|Trailer|Preview/.test(v.tag || "") ? 1 : 0 }));
  V.push(...reste.filter((v) => !v.s), ...reste.filter((v) => v.s));
  const S = { G, R, N, V, FR: [...c.FR_SET, ...c.FR_EXTRA.map((x) => x[0])].map(un), FRX: c.FR_EXTRA.map(([n, d]) => [n, propre(d).replace("Poids ", "")]), TV: c.DIFFUSION_FR.links.map((l) => ({ t: propre(l.t), u: l.u })), PH: photos, AR: archives, B: Object.fromEntries(Object.entries(fiches).map(([n, f]) => [n, f.b])) };
  for (const n of N) if (n.l && !/^https:\/\//.test(n.l)) n.l = "";
  for (const l of S.TV) if (!/^https:\/\//.test(l.u)) throw new Error("lien de diffusion non sécurisé");
  return S;
}
if (process.argv[1] && process.argv[1].endsWith("donnees-appli.mjs")) {
  const D = donnees(fs.readFileSync("index.html", "utf8"), { choisies: JSON.parse(fs.readFileSync("appli/videos-choisies.json")), photos: JSON.parse(fs.readFileSync("appli/photos.json")), archives: JSON.parse(fs.readFileSync("appli/archives.json")) });
  console.log(D.G.length, D.R.length, D.N.length, D.V.length, JSON.stringify(D).length); console.log([...new Set(D.G.flatMap((g) => [...g.m, ...g.q].map((f) => f[2])))].join(" | ")); console.log(D.R.map((r) => r.k).join(", ")); console.log(D.G.map((g) => g.n + "/" + g.s + "/" + g.l).join("; ")); const t = {}; D.V.forEach((v) => v.c.forEach((x) => t[x] = (t[x] || 0) + 1)); console.log(t, JSON.stringify(D.N[2]).slice(0, 200));
}
