/* Prépare le dossier dist/ pour Cloudflare Pages.

   Les sources restent compatibles Netlify : la routine de contenu continue de
   modifier index.html et sw.js comme avant. Chaque remplacement doit tomber un
   nombre exact de fois, sinon la construction échoue au lieu de publier une
   version à moitié adaptée. */
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { donnees } from "./donnees-appli.mjs";
import { modele, profils } from "./modele.mjs";
import { fabriquer } from "./paris.mjs";

const slug = (n) => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ADRESSE = process.env.ADRESSE_PUBLIQUE || "octogone-tracker.pages.dev";
const ANCIENNE = "octogone-ufc.netlify.app";

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(racine, "dist");
const lire = (f) => fs.readFileSync(path.join(racine, f), "utf8").replace(/\r\n/g, "\n");
const ecrire = (f, t) => {
  const p = path.join(dist, f);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, t);
};
function remplacer(texte, avant, apres, nom) {
  const n = texte.split(avant).length - 1;
  if (n !== 1) throw new Error(`${nom} : trouvé ${n} fois au lieu de 1`);
  return texte.replace(avant, () => apres);
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);

/* Liste fermée : rien d'autre du dépôt ne part en ligne. */
for (const f of ["icon-192.png", "icon-512.png", "apple-touch-icon.png"]) {
  fs.copyFileSync(path.join(racine, f), path.join(dist, f));
}
for (const f of ["privacy.html", "terms.html", "contact.html", "mentions.html", ".well-known/assetlinks.json"]) {
  ecrire(f, f.endsWith(".html") ? habiller(lire(f).replaceAll(ANCIENNE, ADRESSE)) : lire(f).replaceAll(ANCIENNE, ADRESSE));
}
/* Pages d'information : le texte vient du fichier, l'habillage est commun. */
function habiller(h) {
  const m = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(h), t = /<title>([^<]*)/i.exec(h); if (!m || !t) throw new Error("page d'information illisible");
  const sansEmoji = (s) => s.replace(/(<h[12][^>]*>)\s*(?:[\u{1F000}-\u{1FAFF}\u2190-\u27BF©®\uFE0F\u200D]+\s*)+/gu, "$1"), corps = sansEmoji(m[1].replace(/<footer>[\s\S]*?<\/footer>/i, "").replace(/<h1>\s*OCTO<span>GONE<\/span>[^<]*<\/h1>/i, "<h1>" + t[1].split(/\s[|·—]\s/)[0] + "</h1>"));
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${t[1].split(/\s[|·—]\s/)[0]} | OCTOGONE</title><meta name="theme-color" content="#4f0511"><link rel="icon" href="/icon-192.png"><link rel="stylesheet" href="/appli/pages.css"></head><body>
<header class="haut"><a href="/" aria-label="OCTOGONE, accueil">OCTO<i>GONE</i></a><a href="/">Retour à l'appli</a></header>${corps}<footer><a href="/mentions">Mentions légales</a><a href="/privacy">Confidentialité</a><a href="/terms">Conditions</a><a href="/contact">Contact</a><br>OCTOGONE, appli gratuite et indépendante, sans lien avec l'UFC.</footer>
</body></html>
`;
}

ecrire("jeux.html", lire("jeux.html")); ecrire("jeux.js", lire("jeux.js"));

/* La nouvelle appli vit dans appli/. index.html, tenu par la routine, ne sert plus que de source de données. */
const json = (f) => JSON.parse(lire(f));
const FI = fs.existsSync(path.join(racine, "donnees/fiches.json")) ? json("donnees/fiches.json").f : {};
const D = donnees(lire("index.html"), { choisies: json("appli/videos-choisies.json"), photos: json("appli/photos.json"), archives: json("appli/archives.json"), fiches: FI });
/* Moyennes de taille et d'allonge des classés de chaque catégorie, et profil en huit axes */
const PX = profils(FI), MC = {}; for (const r of D.R) if (!r.p4p) { const L = [r.c, ...r.f].filter((n) => FI[n]), moy = (k) => { const V = L.map((n) => FI[n][k]).filter(Boolean); return V.length > 4 ? Math.round(V.reduce((a, b) => a + b, 0) / V.length) : 0; }, m = { h: moy("h"), al: moy("al") }; for (const n of L) MC[n] = m; }
{ const vus = new Set(); for (const [n, f0] of Object.entries(FI)) { const f = { ...f0, ...(PX[n] ? { x: PX[n], xn: Object.keys(PX).length } : {}), ...(MC[n] ? { mc: MC[n] } : {}) }, k = slug(n); if (vus.has(k)) throw new Error("deux fiches pour " + k); vus.add(k); ecrire("fiches/" + k + ".json", JSON.stringify(f)); } }
/* Pronostic calculé et cotes des paris en gants */
if (Object.keys(FI).length) { const M = modele(FI), X = fabriquer(D, FI, M); D.P = X.pro; D.PB = { ok: M.bilan.ok, test: M.bilan.test, n: M.bilan.n }; if (M.bilan.taux < .52) D.P = {}; ecrire("paris.json", JSON.stringify(X.paris)); } else { D.P = {}; D.PB = null; ecrire("paris.json", '{"galas":[]}'); }
ecrire("donnees.js", "export default " + JSON.stringify(D).replace(/</g, "\\u003c") + ";\n");
ecrire("index.html", lire("appli/index.html"));
const INTERNES = new Set(["index.html", "sw.js", "photos.json", "archives.json", "videos-choisies.json"]), fichiers = [];
(function copier(d) { for (const f of fs.readdirSync(path.join(racine, d), { withFileTypes: true })) { const p = d + "/" + f.name; if (f.isDirectory()) copier(p); else if (!INTERNES.has(f.name)) { fs.mkdirSync(path.join(dist, d), { recursive: true }); fs.copyFileSync(path.join(racine, p), path.join(dist, p)); fichiers.push(p); } } })("appli");

/* Service worker : la version change dès qu'un fichier publié change, il n'y a plus rien à augmenter à la main. */
const empreinte = crypto.createHash("sha256"); for (const f of ["index.html", "donnees.js", "jeux.html", "jeux.js", ...fichiers.sort()]) empreinte.update(f).update(fs.readFileSync(path.join(dist, f)));
empreinte.update(lire("sw.js"));
const coque = ["/", "/donnees.js", "/manifest.webmanifest", "/icon-192.png", "/jeux", "/jeux.js", ...fichiers.filter((f) => /\.(js|css|woff2)$/.test(f)).map((f) => "/" + f)];
let sw = remplacer(lire("appli/sw.js"), '"octogone-VERSION"', JSON.stringify("octogone-" + empreinte.digest("hex").slice(0, 10)), "sw version");
sw = remplacer(sw, "COQUE = []", "COQUE = " + JSON.stringify(coque), "sw coque");
ecrire("sw.js", sw);

const man = json("manifest.webmanifest"); man.start_url = "/"; man.scope = "/"; man.background_color = "#4f0511"; man.theme_color = "#4f0511"; man.description = "Galas, pronos, classements, vidéos, actus et jeux : tout le MMA en français";
ecrire("manifest.webmanifest", JSON.stringify(man, null, 2) + "\n");

/* En-têtes : plus aucun script écrit dans les pages, donc plus de 'unsafe-inline' pour les scripts.
   Cloudflare cumule les règles qui visent la même page : sans le retrait ("!"), sw.js recevrait les deux CSP. */
let tetes = remplacer(lire("_headers"), "script-src 'self' 'unsafe-inline' https://www.youtube.com", "script-src 'self' https://www.youtube.com", "CSP scripts");
tetes = remplacer(tetes, "connect-src 'self' https://api.octagon-api.com", "connect-src 'self'", "CSP connexions");
tetes = remplacer(tetes, "/sw.js\n  Content-Security-Policy:", "/sw.js\n  ! Content-Security-Policy\n  Content-Security-Policy:", "_headers");
ecrire("_headers", tetes);

/* Sans 404.html, Cloudflare renvoie l'accueil pour n'importe quelle adresse. */
ecrire("404.html", `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page introuvable · OCTOGONE</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#4f0511;color:#fff;font:17px/1.5 system-ui,sans-serif;padding:24px}a{color:#f5c063}</style>
</head><body><h1>Page introuvable</h1><p>Cette page n'existe pas.</p><p><a href="/">Revenir à OCTOGONE</a></p></body></html>
`);

/* Aucun script écrit dans une page : la CSP le bloquerait en ligne. */
for (const f of fs.readdirSync(dist).filter((x) => x.endsWith(".html"))) if (/<script(?![^>]*\ssrc=)|\son(click|load|error)=/i.test(fs.readFileSync(path.join(dist, f), "utf8"))) throw new Error(f + " : script écrit dans la page");

console.log(`dist/ prêt pour https://${ADRESSE}`);
