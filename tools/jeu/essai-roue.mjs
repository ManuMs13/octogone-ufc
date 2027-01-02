import { banc, ok, bilan, heure, avance } from "./banc.mjs";
import { ROUE } from "../../functions/_lib/jeu-regles.js";
heure("2027-01-04T10:00:00Z"); const B = banc(), g = (p) => B.un("SELECT g FROM joueurs WHERE pseudo=?", p).g;
// Dix demandes au même instant : une seule passe
const a = await B.joueur("Roue"); ok((await a.get("moi")).j.roueFaite === false, "roue disponible"); const r = await Promise.all(Array.from({ length: 10 }, () => a.post("roue"))), bon = r.filter((x) => x.s === 200);
ok(bon.length === 1 && r.filter((x) => x.s === 409).length === 9, "un seul tour sur dix demandes simultanées"); ok(bon[0].j.gants === ROUE[bon[0].j.part] && g("Roue") === 1000 + bon[0].j.gants, "gain exact"); ok((await a.get("moi")).j.roueFaite === true, "roue marquée faite");
// Autre joueur libre, autre jour libre, minuit de Paris
const b = await B.joueur("Autre"); ok((await b.post("roue")).s === 200, "un autre joueur garde son tour"); heure("2027-01-04T22:59:30Z"); ok((await a.post("roue")).s === 409, "encore lundi à 23 h 59 à Paris"); heure("2027-01-04T23:00:30Z"); ok((await a.post("roue")).s === 200, "mardi à minuit à Paris");
// Le quiz et la photo restent jouables le même jour
ok((await a.post("quiz/commencer", { classee: true })).s === 200 && (await a.post("photo/commencer")).j.payee, "les autres jeux ne sont pas bloqués");
// Hasard : huit parts équilibrées, bonus tous les 7 jours gagnants
const n = Array(8).fill(0), c = await B.joueur("Long"); let att = 1000, jn = 0; heure("2027-02-01T10:00:00Z"); for (let i = 0; i < 800; i++) { const q = await c.post("roue"); if (q.s === 401) break; n[q.j.part]++; if (q.j.gants) { jn++; att += q.j.gants + (jn % 7 ? 0 : 500); ok(q.j.bonus === (jn % 7 ? 0 : 500), "bonus annoncé"); } B.db.prepare("UPDATE sessions SET fin=fin+86400000").run(); avance(864e5); }
ok(n.every((x) => x > 60 && x < 145), "parts équilibrées : " + n); ok(g("Long") === att, "solde exact sur 800 jours");
bilan("La roue");
