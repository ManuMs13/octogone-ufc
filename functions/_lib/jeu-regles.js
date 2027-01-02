/* Règles du jeu, sans accès à la base : « Exigeant mais juste », validées le 02/01/2027.
   Un échec ne rapporte rien. Les cartes GOAT (G) ne sont dans aucun pack. */
export const PALIERS = [100, 200, 300, 500, 1000, 2000, 4000, 8000, 12000, 24000, 36000, 72000, 150000, 300000, 1000000];
export const GANTS = { 0: 0, 1000: 300, 24000: 900, 1000000: 3000 };
export const GAINS = { depart: 1000, photo: [150, 60], serie: 500, jours: 7, semaine: [2000, 800, 300], mini: 4 };
/* La roue : huit parts égales, donc huit chances égales. Un tour par joueur et par jour. */
export const ROUE = [0, 50, 0, 100, 0, 50, 0, 200];
export const TEMPS = [30, 25, 20];
export const ORDRE = ["C", "R", "E", "L", "S"];
export const PACKS = {
  pesee: { n: "Pack Pesée", prix: 1000, d: [{ C: .85, R: .145, E: .005 }, { C: .8, R: .19, E: .01 }, { R: .9, E: .095, L: .005 }] },
  main: { n: "Pack Main Event", prix: 3500, d: [{ C: .6, R: .4 }, { R: .9, E: .1 }, { R: .7, E: .3 }, { E: .955, L: .04, S: .005 }] },
  legende: { n: "Pack Légende", prix: 12000, d: [{ R: 1 }, { E: 1 }, { E: .9, L: .1 }, { L: .9, S: .1 }] },
};
export const niveau = (i) => (i < 5 ? 1 : i < 10 ? 2 : 3);
export const garanti = (n) => (n >= 15 ? 1000000 : n >= 10 ? 24000 : n >= 5 ? 1000 : 0);
export const gantsPour = (points) => GANTS[points >= 1000000 ? 1000000 : points >= 24000 ? 24000 : points >= 1000 ? 1000 : 0];

const tampon = new Uint32Array(1);
export const hasard = () => crypto.getRandomValues(tampon)[0] / 4294967296;
export function melange(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* Tire une carte parmi celles que le joueur n'a pas. Famille épuisée : la plus
   proche, d'abord au-dessus, puis en dessous. */
export function tirer(libres, chances) {
  let x = hasard(), k;
  for (k in chances) if ((x -= chances[k]) < 0) break;
  const i = ORDRE.indexOf(k);
  for (const r of [...ORDRE.slice(i), ...ORDRE.slice(0, i).reverse()]) {
    const l = libres.filter((c) => c.r === r);
    if (l.length) return l[Math.floor(hasard() * l.length)];
  }
  return null;
}

/* Épreuves qui cassent le rythme : chaque partie en contient, tant que la banque le permet. */
export const SPECIALES = ["Et après ?", "À l'oreille", "Qui suis-je ?", "L'intrus", "Musique d'entrée"];
const PLAFOND = { "Galas 2026": 2, Photo: 2 }; // les autres sujets : 3 au plus

/* 15 questions et 3 de secours (une par niveau). Chaque épreuve spéciale vient une fois, à un niveau
   tiré au sort, deux au plus par niveau ; le reste est complété sans dépasser le plafond des sujets. */
export function choisirQuestions(banque, vues) {
  const deja = new Set(vues), sujets = {}, pris = new Set(), par = { 1: [], 2: [], 3: [] };
  const prendre = (n, l) => { const q = l[Math.floor(hasard() * l.length)]; pris.add(q.id); sujets[q.sujet] = (sujets[q.sujet] || 0) + 1; par[n].push(q); };
  for (const s of melange(SPECIALES)) for (const n of melange([1, 2, 3])) {
    const l = banque.filter((q) => q.sujet === s && q.niveau === n && !deja.has(q.id));
    if (l.length && par[n].length < 2) { prendre(n, l); break; }
  }
  for (const n of [1, 2, 3]) while (par[n].length < 6) {
    const dispo = banque.filter((q) => q.niveau === n && !pris.has(q.id));
    const tri = [dispo.filter((q) => !SPECIALES.includes(q.sujet) && !deja.has(q.id) && (sujets[q.sujet] || 0) < (PLAFOND[q.sujet] || 3)), dispo.filter((q) => !deja.has(q.id)), dispo];
    const l = tri.find((t) => t.length);
    if (!l) throw new Error("banque de questions trop petite");
    prendre(n, l);
  }
  /* La question de secours est ordinaire quand c'est possible. */
  const secours = [1, 2, 3].map((n) => { const k = par[n].findIndex((q) => !SPECIALES.includes(q.sujet)); return par[n].splice(Math.max(0, k), 1)[0].id; });
  /* On garde le mélange où le moins de sujets identiques se suivent. */
  let ids = [], mieux = 99;
  for (let e = 0; e < 400 && mieux; e++) {
    const l = [1, 2, 3].flatMap((n) => melange(par[n])), suite = l.filter((q, k) => k && q.sujet === l[k - 1].sujet).length;
    if (suite < mieux) { mieux = suite; ids = l.map((q) => q.id); }
  }
  return { ids, secours };
}

/* Le jour de jeu est celui de Paris, quel que soit le pays du joueur ou du serveur. */
const paris = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
export const jourDe = (ms) => paris.format(new Date(ms));
export function lundi(jour, recul = 0) {
  const d = new Date(jour + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) - 7 * recul);
  return d.toISOString().slice(0, 10);
}
