/* Parties, packs et championnat. Le téléphone du joueur ne reçoit jamais une bonne
   réponse avant d'avoir répondu : le temps, les points et les tirages sont tenus ici.
   Chaque écriture est liée au numéro de version de la partie, donc deux requêtes
   simultanées ne peuvent pas payer deux fois. */
import { PALIERS, GAINS, PACKS, ROUE, TEMPS, niveau, garanti, gantsPour, melange, tirer, choisirQuestions, hasard, jourDe, lundi } from "./jeu-regles.js";
import { Refus, identifiant } from "./jeu-compte.js";

const GRACE = 2500;            // latence du réseau
const DUREE_MAX = 3600 * 1000; // une partie ne peut pas s'étaler sur la journée
const MAX_JOUR = 300;

const debutSaison = (env) => env.JEU_DEBUT || "2027-01-01";
const question = async (env, id) => JSON.parse((await env.JEU_DB.prepare("SELECT contenu FROM questions WHERE id=?").bind(id).first()).contenu);
async function infos(env, ids) {
  if (!ids.length) return [];
  const { results } = await env.JEU_DB.prepare(`SELECT id,r,info FROM cartes WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all();
  const par = Object.fromEntries(results.map((c) => [c.id, { id: c.id, r: c.r, ...JSON.parse(c.info) }]));
  return ids.map((i) => par[i]);
}
const libres = async (env, joueur) => (await env.JEU_DB.prepare(
  "SELECT id,r FROM cartes WHERE actif=1 AND id NOT IN (SELECT carte FROM possessions WHERE joueur=?)").bind(joueur).all()).results;

/* ---------- Gains ---------- */
/* Le 7e, 14e... jour gagnant donne un bonus, une seule fois dans la journée. */
function sqlGains(env, joueur, jour, gants, partie, tour) {
  return env.JEU_DB.prepare(
    `UPDATE joueurs SET g=g+?2+CASE WHEN jg IS NOT ?3 AND (jn+1)%${GAINS.jours}=0 THEN ${GAINS.serie} ELSE 0 END,
     jn=jn+(jg IS NOT ?3), jg=?3 WHERE id=?1 AND EXISTS(SELECT 1 FROM parties WHERE id=?4 AND tour=?5)`).bind(joueur, gants, jour, partie, tour);
}
const bonusPrevu = (j, jour, gants) => (gants > 0 && j.jg !== jour && (j.jn + 1) % GAINS.jours === 0 ? GAINS.serie : 0);
function sqlScore(env, j, p) {
  return [
    env.JEU_DB.prepare(
      `INSERT INTO scores(joueur,semaine,total) SELECT ?1,?2,COALESCE(SUM(points),0) FROM
       (SELECT points FROM parties WHERE joueur=?1 AND semaine=?2 AND type='quiz' AND compte=1 ORDER BY points DESC LIMIT 3)
       WHERE true ON CONFLICT(joueur,semaine) DO UPDATE SET total=excluded.total`).bind(j.id, p.semaine),
    env.JEU_DB.prepare("UPDATE joueurs SET pts=(SELECT COALESCE(SUM(total),0) FROM scores WHERE joueur=?1 AND semaine>=?2) WHERE id=?1")
      .bind(j.id, lundi(debutSaison(env))),
  ];
}
function ecrire(env, p, etat, points, fini, tour) {
  return env.JEU_DB.prepare("UPDATE parties SET etat=?,points=?,fini=?,ver=ver+1,tour=? WHERE id=? AND ver=? AND fini=0")
    .bind(JSON.stringify(etat), points, fini ? 1 : 0, tour, p.id, p.ver);
}
async function lot(env, liste) {
  const r = await env.JEU_DB.batch(liste);
  if (!r[0].meta.changes) throw new Refus(409, "Cette action a déjà été prise en compte.");
}

async function finir(env, j, p, etat, points, cause) {
  const tour = identifiant(), gants = p.compte ? (p.type === "quiz" ? gantsPour(points) : points) : 0;
  const l = [ecrire(env, p, etat, p.type === "quiz" ? points : 0, true, tour)], sortie = { fini: true, cause, points, gants, bonus: 0, carte: null };
  if (p.compte && p.type === "quiz") l.push(...sqlScore(env, j, p));
  if (gants) { sortie.bonus = bonusPrevu(j, p.jour, gants); l.push(sqlGains(env, j.id, p.jour, gants, p.id, tour)); }
  let prix = null;
  if (p.compte && p.type === "quiz" && points === 1000000) {
    const reste = await libres(env, j.id);
    for (const r of ["G", "S"]) { const c = reste.filter((x) => x.r === r); if (c.length) { prix = c[Math.floor(hasard() * c.length)]; break; } }
    if (prix) l.push(env.JEU_DB.prepare("INSERT OR IGNORE INTO possessions SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM parties WHERE id=? AND tour=?)")
      .bind(j.id, prix.id, Date.now(), p.id, tour));
  }
  await lot(env, l);
  if (prix) [sortie.carte] = await infos(env, [prix.id]);
  return sortie;
}

async function laPartie(env, j, id, type) {
  const p = await env.JEU_DB.prepare("SELECT * FROM parties WHERE id=? AND joueur=? AND type=?").bind(String(id || ""), j.id, type).first();
  if (!p) throw new Refus(404, "Partie introuvable.");
  p.e = JSON.parse(p.etat);
  return p;
}
function enJeu(p) { if (p.fini) throw new Refus(409, "Cette partie est terminée."); }
async function plafond(env, j, jour) {
  const { n } = await env.JEU_DB.prepare("SELECT COUNT(*) n FROM parties WHERE joueur=? AND jour=?").bind(j.id, jour).first();
  if (n >= MAX_JOUR) throw new Refus(429, "Tu as déjà beaucoup joué aujourd'hui. Reviens demain.");
}
async function creer(env, j, type, compte, jour, etat, avec = []) {
  const id = identifiant();
  const l = [env.JEU_DB.prepare("INSERT INTO parties(id,joueur,type,compte,jour,semaine,debut,etat) VALUES(?,?,?,?,?,?,?,?)")
    .bind(id, j.id, type, compte ? 1 : 0, jour, lundi(jour), Date.now(), JSON.stringify(etat)), ...avec];
  if (!compte) l.push(env.JEU_DB.prepare("DELETE FROM parties WHERE joueur=? AND compte=0 AND jour<?").bind(j.id, jour));
  try { await env.JEU_DB.batch(l); } catch (e) {
    if (/UNIQUE/i.test(String(e.message) + String(e.cause?.message))) return null;
    throw e;
  }
  return laPartie(env, j, id, type);
}

/* ---------- La roue ---------- */
/* Le tirage se fait ici. La base refuse un second tour le même jour, même lancé au même instant ou depuis un autre appareil. */
export async function tournerRoue(env, j) {
  const jour = jourDe(Date.now()), id = identifiant(), tour = identifiant(), part = Math.floor(hasard() * ROUE.length), gants = ROUE[part];
  const l = [env.JEU_DB.prepare("INSERT INTO parties(id,joueur,type,compte,jour,semaine,points,fini,debut,etat,tour) VALUES(?,?,'roue',1,?,?,0,1,?,?,?)")
    .bind(id, j.id, jour, lundi(jour), Date.now(), JSON.stringify({ part }), tour)];
  if (gants) l.push(sqlGains(env, j.id, jour, gants, id, tour));
  try { await env.JEU_DB.batch(l); } catch (e) {
    if (/UNIQUE/i.test(String(e.message) + String(e.cause?.message))) throw new Refus(409, "Tu as déjà tourné la roue aujourd'hui. Reviens demain.");
    throw e;
  }
  return { part, gants, bonus: bonusPrevu(j, jour, gants) };
}

/* ---------- Le Grand Quiz ---------- */
async function poser(env, e) {
  const q = await question(env, e.ids[e.i]);
  Object.assign(e, { phase: "q", choix: melange([q.b, ...q.f]), caches: [], fin: Date.now() + (TEMPS[niveau(e.i) - 1] + (q.duree || 0)) * 1000 }); // un clip ou un son a droit à sa propre durée
  return q;
}
function vue(p, q) {
  const e = p.e;
  return { partie: p.id, classee: !!p.compte, etape: e.i, enjeu: PALIERS[e.i], acquis: e.i ? PALIERS[e.i - 1] : 0, q: q.q, sujet: q.s, photo: !!q.img, video: !!q.video, son: !!q.son, yt: q.yt || null, indices: q.indices || null, choix: e.choix, caches: e.caches,
    restant: Math.max(0, Math.round((e.fin - Date.now()) / 1000)), jokers: e.jk };
}
const expiree = (p) => Date.now() > p.debut + DUREE_MAX || (p.e.phase === "q" && Date.now() > p.e.fin + GRACE);

/* Partie classée laissée en plan : elle garde son dernier palier garanti. */
export async function partieOuverte(env, j, jour) {
  const p = await env.JEU_DB.prepare("SELECT * FROM parties WHERE joueur=? AND type='quiz' AND compte=1 AND fini=0 ORDER BY jour DESC LIMIT 1").bind(j.id).first();
  if (!p) return null;
  p.e = JSON.parse(p.etat);
  if (!expiree(p)) return p;
  try { await finir(env, j, p, p.e, garanti(p.e.i), "temps"); } catch (x) { if (!(x instanceof Refus)) throw x; }
  return p.jour === jour ? null : partieOuverte(env, j, jour);
}
export async function commencerQuiz(env, j, classee) {
  const jour = jourDe(Date.now());
  if (classee) {
    const p = await partieOuverte(env, j, jour);
    if (p) return p.e.phase === "q" ? vue(p, await question(env, p.e.ids[p.e.i])) : { partie: p.id, classee: true, attente: true, etape: p.e.i };
  }
  await plafond(env, j, jour);
  const vues = JSON.parse(j.vues), { results } = await env.JEU_DB.prepare("SELECT id,niveau,sujet,libre FROM questions WHERE actif=1").all();
  /* L'entraînement ne montre que des questions réservées, ou déjà vues en partie classée. */
  const banque = classee ? results.filter((q) => !q.libre) : results.filter((q) => q.libre || vues.includes(q.id));
  const { ids, secours } = choisirQuestions(banque, classee ? vues : []);
  const e = { ids, secours, i: 0, jk: { coin: 1, temps: 1, change: 1 } }, q = await poser(env, e);
  const p = await creer(env, j, "quiz", classee, jour, e, classee ? [env.JEU_DB.prepare("UPDATE joueurs SET q=?,vues=? WHERE id=?")
    .bind(jour, JSON.stringify([...vues, ids[0]].slice(-130)), j.id)] : []);
  if (!p) throw new Refus(409, "Tu as déjà joué ta partie classée aujourd'hui.");
  return vue(p, q);
}
export async function repondreQuiz(env, j, id, etape, choix) {
  const p = await laPartie(env, j, id, "quiz"); enJeu(p);
  const e = p.e;
  if (e.phase !== "q" || e.i !== etape) throw new Refus(409, "Cette question est déjà passée.");
  const q = await question(env, e.ids[e.i]), tard = expiree(p), donne = Number.isInteger(choix) ? e.choix[choix] : undefined;
  const juste = !tard && donne !== undefined && !e.caches.includes(donne) && donne === q.b;
  const s = { juste, bonne: q.b, source: q.src, suite: !!q.video, apres: q.apres || null, tard: tard || donne === undefined };
  if (!juste) return { ...s, ...(await finir(env, j, p, e, garanti(e.i), s.tard ? "temps" : "erreur")) };
  e.i++; e.phase = "r";
  if (e.i === 15) return { ...s, ...(await finir(env, j, p, e, 1000000, "sans-faute")) };
  const pts = garanti(e.i), l = [ecrire(env, p, e, pts, false, null)];
  if (p.compte && pts !== p.points) l.push(...sqlScore(env, j, p)); // palier atteint : déjà acquis pour le championnat
  await lot(env, l);
  return { ...s, fini: false, etape: e.i };
}
export async function suiteQuiz(env, j, id) {
  const p = await laPartie(env, j, id, "quiz"); enJeu(p);
  if (p.e.phase === "q") return vue(p, await question(env, p.e.ids[p.e.i]));
  if (expiree(p)) return finir(env, j, p, p.e, garanti(p.e.i), "temps");
  const q = await poser(env, p.e), l = [ecrire(env, p, p.e, p.points, false, null)];
  if (p.compte) l.push(env.JEU_DB.prepare("UPDATE joueurs SET vues=? WHERE id=?").bind(JSON.stringify([...JSON.parse(j.vues), p.e.ids[p.e.i]].slice(-130)), j.id));
  await lot(env, l);
  return vue(p, q);
}
export async function jokerQuiz(env, j, id, etape, nom) {
  const p = await laPartie(env, j, id, "quiz"); enJeu(p);
  const e = p.e;
  if (e.phase !== "q" || e.i !== etape || expiree(p)) throw new Refus(409, "Trop tard pour ce joker.");
  if (!["coin", "temps", "change"].includes(nom) || !e.jk[nom]) throw new Refus(409, "Joker déjà utilisé.");
  e.jk[nom] = 0;
  let q;
  if (nom === "change") { e.ids[e.i] = e.secours[niveau(e.i) - 1]; q = await poser(env, e); } else {
    q = await question(env, e.ids[e.i]);
    if (nom === "temps") e.fin += 30000; else e.caches = melange(q.f).slice(0, 2);
  }
  await lot(env, [ecrire(env, p, e, p.points, false, null)]);
  return vue(p, q);
}
export async function arreterQuiz(env, j, id) {
  const p = await laPartie(env, j, id, "quiz"); enJeu(p);
  if (expiree(p)) return finir(env, j, p, p.e, garanti(p.e.i), "temps");
  return finir(env, j, p, p.e, p.e.i ? PALIERS[p.e.i - 1] : 0, "arret");
}

/* ---------- Reconnais le combattant ---------- */
const vuePhoto = (p) => ({ partie: p.id, payee: !!p.compte, essai: p.e.e, noms: p.e.noms, faux: p.e.faux });
export async function commencerPhoto(env, j) {
  const jour = jourDe(Date.now());
  const ouverte = await env.JEU_DB.prepare("SELECT id FROM parties WHERE joueur=? AND type='photo' AND compte=1 AND jour=? AND fini=0").bind(j.id, jour).first();
  if (ouverte) return vuePhoto(await laPartie(env, j, ouverte.id, "photo"));
  await plafond(env, j, jour);
  const { results } = await env.JEU_DB.prepare("SELECT id,contenu FROM questions WHERE actif=1 AND sujet='Photo'").all();
  const L = results.map((x) => { const c = JSON.parse(x.contenu); return { id: x.id, b: c.b, g: c.g, p: c.p || [] }; });
  /* Une photo vue dans les 25 dernières manches ne revient pas tout de suite. */
  const vues = new Set((await env.JEU_DB.prepare("SELECT etat FROM parties WHERE joueur=? AND type='photo' ORDER BY debut DESC LIMIT 25").bind(j.id).all()).results.map((x) => JSON.parse(x.etat).q));
  const neuves = L.filter((x) => !vues.has(x.id)), T = neuves.length ? neuves : L, q = T[Math.floor(hasard() * T.length)];
  /* Faux noms : d'abord ceux qui lui ressemblent, complétés au besoin par le même genre. */
  const autres = [...new Set([...melange(q.p), ...melange(L.filter((x) => x.g === q.g).map((x) => x.b))])].filter((n) => n !== q.b).slice(0, 9);
  const e = { q: q.id, noms: melange([q.b, ...autres]), e: 0, faux: [] };
  const payante = j.rj !== jour;
  let p = await creer(env, j, "photo", payante, jour, e, payante ? [env.JEU_DB.prepare("UPDATE joueurs SET rj=? WHERE id=?").bind(jour, j.id)] : []);
  if (!p) p = await creer(env, j, "photo", false, jour, e);
  return vuePhoto(p);
}
export async function repondrePhoto(env, j, id, essai, choix) {
  const p = await laPartie(env, j, id, "photo"); enJeu(p);
  const e = p.e, nom = Number.isInteger(choix) ? e.noms[choix] : undefined;
  if (e.e !== essai || nom === undefined || e.faux.includes(choix)) throw new Refus(409, "Cet essai est déjà passé.");
  const q = await question(env, e.q);
  if (nom === q.b) { e.e = 3; return { juste: true, bonne: q.b, ...(await finir(env, j, p, e, GAINS.photo[essai] ?? 0, "trouve")) }; }
  e.faux.push(choix); e.e++;
  if (e.e >= GAINS.photo.length) { e.e = 3; return { juste: false, bonne: q.b, ...(await finir(env, j, p, e, 0, "rate")) }; }
  await lot(env, [ecrire(env, p, e, 0, false, null)]);
  return { juste: false, fini: false, essai: e.e };
}

/* La fin d'un clip : seulement quand la question a reçu sa réponse. */
export async function suiteClip(env, j, id) {
  const p = await env.JEU_DB.prepare("SELECT etat,fini FROM parties WHERE id=? AND joueur=? AND type='quiz'").bind(id, j.id).first(), e = p && JSON.parse(p.etat);
  const q = e && (e.phase === "r" ? e.i > 0 : p.fini) ? await question(env, e.ids[e.phase === "r" ? e.i - 1 : e.i]) : null;
  if (!q?.video) throw new Refus(404, "Clip introuvable.");
  return `video:${q.video}-suite`;
}

/* Image, clip ou son d'une question ou d'une manche : seulement celle que le joueur a sous les yeux. */
export async function image(env, j, id, rang) {
  const p = await env.JEU_DB.prepare("SELECT type,etat FROM parties WHERE id=? AND joueur=?").bind(id, j.id).first();
  if (!p) throw new Refus(404, "Image introuvable.");
  const e = JSON.parse(p.etat);
  if (p.type === "photo") {
    if (!(rang >= 0 && rang <= Math.min(3, e.e))) throw new Refus(404, "Image introuvable.");
    return `zoom:${(await question(env, e.q)).img}:${rang}`;
  }
  const q = rang === e.i && e.phase === "q" ? await question(env, e.ids[e.i]) : null;
  if (q?.video) return `video:${q.video}`;
  if (q?.son) return `son:${q.son}`;
  if (!q?.img) throw new Refus(404, "Image introuvable.");
  return `photo:${q.img}`;
}

/* ---------- Packs et album ---------- */
export async function ouvrirPack(env, j, nom) {
  const pack = Object.hasOwn(PACKS, nom) ? PACKS[nom] : null;
  if (!pack) throw new Refus(400, "Pack inconnu.");
  for (let essai = 0; essai < 3; essai++) {
    let reste = (await libres(env, j.id)).filter((c) => c.r !== "G");
    if (!reste.length) throw new Refus(409, "Ton album est complet !");
    const pris = [];
    for (const d of pack.d) { const c = tirer(reste, d); if (!c) break; pris.push(c.id); reste = reste.filter((x) => x.id !== c.id); }
    try {
      /* Tout ou rien : sans assez de gants, ou si une carte vient d'être obtenue ailleurs, la base annule le lot entier. */
      await env.JEU_DB.batch([
        env.JEU_DB.prepare("UPDATE joueurs SET g=g-? WHERE id=?").bind(pack.prix, j.id),
        ...pris.map((c) => env.JEU_DB.prepare("INSERT INTO possessions VALUES(?,?,?)").bind(j.id, c, Date.now())),
      ]);
    } catch (e) {
      const m = String(e.message) + String(e.cause?.message);
      if (/CHECK/i.test(m)) throw new Refus(409, "Il te manque des gants pour ce pack.");
      if (/UNIQUE|PRIMARY/i.test(m)) continue;
      throw e;
    }
    const { g } = await env.JEU_DB.prepare("SELECT g FROM joueurs WHERE id=?").bind(j.id).first();
    return { pack: pack.n, g, cartes: await infos(env, pris) };
  }
  throw new Refus(409, "Un autre pack est en cours d'ouverture. Réessaie.");
}
export async function album(env, j) {
  const [a, t] = await env.JEU_DB.batch([
    env.JEU_DB.prepare("SELECT c.id,c.r,c.info,p.quand FROM possessions p JOIN cartes c ON c.id=p.carte WHERE p.joueur=? ORDER BY p.quand DESC").bind(j.id),
    env.JEU_DB.prepare("SELECT r,COUNT(*) n FROM cartes WHERE actif=1 GROUP BY r"),
  ]);
  return { cartes: a.results.map((c) => ({ id: c.id, r: c.r, quand: c.quand, ...JSON.parse(c.info) })), total: Object.fromEntries(t.results.map((x) => [x.r, x.n])) };
}

/* ---------- Championnat ---------- */
/* Verse les primes des semaines terminées. La ligne insérée dans « semaines » garantit un seul versement. */
export async function solderSemaines(env, jour) {
  const passee = lundi(jour, 1), fait = await env.JEU_DB.prepare("SELECT MAX(lundi) m FROM semaines").first();
  if (fait.m && fait.m >= passee) return;
  const { results } = await env.JEU_DB.prepare("SELECT DISTINCT semaine FROM scores WHERE semaine<=?1 AND semaine>?2 ORDER BY semaine").bind(passee, fait.m || "").all();
  const S = results.map((x) => x.semaine);
  if (!S.includes(passee)) S.push(passee);
  const [un, deux, trois] = GAINS.semaine, t = Math.floor(Date.now() / 1000);
  await env.JEU_DB.batch([env.JEU_DB.prepare("DELETE FROM essais WHERE fin<?").bind(t), env.JEU_DB.prepare("DELETE FROM sessions WHERE fin<?").bind(t)]);
  for (const s of S) {
    try {
      await env.JEU_DB.batch([
        env.JEU_DB.prepare("INSERT INTO semaines VALUES(?,?)").bind(s, Date.now()),
        env.JEU_DB.prepare(
          `INSERT INTO primes SELECT joueur,?1,place,total,CASE WHEN n<${GAINS.mini} THEN ${trois} WHEN place<=MAX(1,n/20) THEN ${un}
           WHEN place<=MAX(3,n*3/10) THEN ${deux} ELSE ${trois} END FROM
           (SELECT joueur,total,RANK() OVER (ORDER BY total DESC) place,COUNT(*) OVER () n FROM scores WHERE semaine=?1 AND total>=1000)`).bind(s),
        env.JEU_DB.prepare("UPDATE joueurs SET g=g+(SELECT gants FROM primes WHERE joueur=joueurs.id AND semaine=?1) WHERE id IN (SELECT joueur FROM primes WHERE semaine=?1)").bind(s),
      ]);
    } catch (e) { if (!/UNIQUE|PRIMARY/i.test(String(e.message) + String(e.cause?.message))) throw e; }
  }
}
export async function classement(env, j, type) {
  const jour = jourDe(Date.now()), s = lundi(jour), sem = type === "semaine";
  const [haut, moi] = await env.JEU_DB.batch(sem ? [
    env.JEU_DB.prepare("SELECT j.id,j.pseudo,s.total x FROM scores s JOIN joueurs j ON j.id=s.joueur WHERE s.semaine=? AND s.total>0 AND j.bloque=0 ORDER BY s.total DESC LIMIT 50").bind(s),
    env.JEU_DB.prepare("SELECT total x,(SELECT COUNT(*) FROM scores b WHERE b.semaine=?1 AND b.total>a.total) av FROM scores a WHERE a.semaine=?1 AND a.joueur=?2").bind(s, j.id),
  ] : [
    env.JEU_DB.prepare("SELECT id,pseudo,pts x FROM joueurs WHERE pts>0 AND bloque=0 ORDER BY pts DESC LIMIT 50"),
    env.JEU_DB.prepare("SELECT pts x,(SELECT COUNT(*) FROM joueurs b WHERE b.pts>a.pts) av FROM joueurs a WHERE a.id=?").bind(j.id),
  ]);
  const L = haut.results.map((l) => ({ pseudo: l.pseudo, points: l.x, moi: l.id === j.id }));
  L.forEach((l, i) => { l.place = i && L[i - 1].points === l.points ? L[i - 1].place : i + 1; });
  const m = moi.results[0];
  return { type: sem ? "semaine" : "saison", semaine: s, liste: L, moi: m && m.x > 0 ? { points: m.x, place: m.av + 1 } : null };
}
