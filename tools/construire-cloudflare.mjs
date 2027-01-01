/* Prépare le dossier dist/ pour Cloudflare Pages.

   Les sources restent compatibles Netlify : la routine de contenu continue de
   modifier index.html et sw.js comme avant. Chaque remplacement doit tomber un
   nombre exact de fois, sinon la construction échoue au lieu de publier une
   version à moitié adaptée. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
for (const f of ["privacy.html", "terms.html", "contact.html", ".well-known/assetlinks.json"]) {
  ecrire(f, lire(f).replaceAll(ANCIENNE, ADRESSE));
}

let html = lire("index.html");
if (!html.includes(ANCIENNE)) throw new Error("index.html : ancienne adresse introuvable");
html = html.replaceAll(ANCIENNE, ADRESSE);
/* Notifications pas encore portées sur Cloudflare : on masque la cloche plutôt
   que de laisser croire à un abonnement. pushSupported() reste intact, les
   alarmes locales s'en servent. */
html = remplacer(html, "if(!pushSupported()){ bell.style.display", "if(true){ bell.style.display", "cloche");
ecrire("index.html", html);

/* Cloudflare redirige /index.html vers /. Un service worker n'a pas le droit de
   répondre à une navigation avec une réponse redirigée : l'app installée
   afficherait une erreur. On ne met donc que "/" en cache. */
let sw = lire("sw.js");
sw = remplacer(sw, '"./", "./index.html", ', '"./", ', "sw SHELL");
sw = remplacer(sw, "  if (url.origin === location.origin) {\n",
  "  if (e.request.method !== \"GET\" || (url.origin === location.origin && url.pathname.startsWith(\"/api/\"))) return;\n" +
  "  if (url.origin === location.origin) {\n", "sw api");
sw = remplacer(sw, "const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res;\n    })));",
  "if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res;\n    })));", "sw cache");
ecrire("sw.js", sw);

ecrire("manifest.webmanifest",
  remplacer(lire("manifest.webmanifest"), '"start_url": "./index.html"', '"start_url": "./"', "manifest"));

/* Cloudflare cumule les règles qui visent la même page : sans le retrait ("!"),
   sw.js recevrait les deux CSP et la plus stricte bloquerait les photos. */
ecrire("_headers", remplacer(lire("_headers"), "/sw.js\n  Content-Security-Policy:",
  "/sw.js\n  ! Content-Security-Policy\n  Content-Security-Policy:", "_headers"));

/* Sans 404.html, Cloudflare renvoie l'accueil pour n'importe quelle adresse. */
ecrire("404.html", `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page introuvable · OCTOGONE</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#07070a;color:#f2f2f5;font:16px/1.5 system-ui,sans-serif;padding:24px}a{color:#c9a227}</style>
</head><body><h1>Page introuvable</h1><p>Cette page n'existe pas.</p><p><a href="/">Revenir à OCTOGONE</a></p></body></html>
`);

console.log(`dist/ prêt pour https://${ADRESSE}`);
