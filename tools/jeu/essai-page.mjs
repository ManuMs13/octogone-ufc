/* La page et le serveur parlent-ils la même langue ? Et rien de secret ne traîne-t-il dans ce qui est publié ? */
import fs from "node:fs"; import { execFileSync } from "node:child_process"; import { ok, bilan } from "./banc.mjs"; import { PACKS } from "../../functions/_lib/jeu-regles.js";
const page = fs.readFileSync("jeux.js", "utf8"), srv = fs.readFileSync("functions/api/jeu/[[route]].js", "utf8");
const routes = new Set([...srv.matchAll(/"((?:GET|POST) [a-z/]+)":/g)].map((m) => m[1])), vues = new Set();
for (const m of page.matchAll(/api\("([a-z/]+)[^"]*"([^)]*)/g)) { const r = (/,\s*\{/.test(m[2]) ? "POST " : "GET ") + m[1]; vues.add(r); ok(routes.has(r), "la page appelle une adresse inexistante : " + r); }
for (const r of routes) ok(vues.has(r), "adresse jamais utilisée par la page : " + r);
/* Chances affichées = chances réelles */
const txt = page.slice(page.indexOf("const TX"), page.indexOf("const OC"));
for (const [k, p] of Object.entries(PACKS)) { const bloc = txt.slice(txt.indexOf(k + ":")), t = bloc.slice(0, bloc.indexOf("],")); ok(t.startsWith(`${k}: ["${p.d.length} cartes`), "nombre de cartes affiché " + k); for (const d of p.d) for (const [r, x] of Object.entries(d)) if (x < 1 && r !== "R" && !(r === "E" && x === .9)) /* le reste se déduit */ ok(t.includes(String(+(x * 100).toFixed(1)).replace(".", ",") + " %") || t.includes(String(+(x * 100).toFixed(1)).replace(".", ",")), `chance absente ${k} ${r} ${x}`); }
const suivis = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { encoding: "utf8" }).split("\n").filter((f) => /jeu/.test(f)); let tout = ""; for (const f of [...suivis, "dist/jeux.html", "dist/jeux.js"]) if (fs.existsSync(f)) tout += fs.readFileSync(f, "utf8");
const prive = process.argv[2]; if (prive) { const Q = JSON.parse(fs.readFileSync(prive + "/q.json")), C = JSON.parse(fs.readFileSync(prive + "/c.json")); for (const q of Q) ok(!q.q.length || q.s === "Photo" || (q.q === q.s && q.indices && !q.indices.some((t) => tout.includes(t))) || !tout.includes(q.q), "question publiée : " + q.q); for (const c of C) ok(!tout.includes(c.id) && !tout.includes(c.n), "carte secrète publiée : " + c.n); }
bilan("Page et secrets");
