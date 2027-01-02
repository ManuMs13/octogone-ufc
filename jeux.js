import { son } from "/appli/sons.js"; import { pronostic, PARC } from "/appli/pronostic.js"; import { dos, prepare, ouvrirPack, passer, charge, pluie } from "/appli/ouverture.js";
/* Page des jeux. Elle n'affiche que ce que le serveur lui donne : aucune réponse,
   aucun tirage et aucune carte secrète ne se trouvent ici. */
const RN = { C: "Commune", R: "Rare", E: "Épique", L: "Légendaire", S: "Signature", G: "GOAT, hors packs" }, RO = ["G", "S", "L", "E", "R", "C"];
const TX = {
  pesee: ["3 cartes, dont une rare ou mieux", "Cartes 1 et 2 : communes à 85 % et 80 %, sinon rares, épique à 0,5 % et 1 %", "Carte 3 : rare 90 %, épique 9,5 %, légendaire 0,5 %"],
  main: ["4 cartes, dont une épique ou mieux", "Carte 1 : commune 60 %, rare 40 %. Cartes 2 et 3 : rares, épique à 10 % et 30 %", "Carte 4 : épique 95,5 %, légendaire 4 %, Signature 0,5 %"],
  legende: ["4 cartes, dont une légendaire ou mieux", "Une rare, une épique, puis une épique (légendaire à 10 %)", "Carte 4 : légendaire 90 %, Signature 10 %"],
};
const OC = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M31 6H69L94 31V69L69 94H31L6 69V31Z"/><path d="M39 26H61L74 39V61L61 74H39L26 61V39Z"/></svg>';
const $ = (q) => document.querySelector(q), $$ = (q) => document.querySelectorAll(q);
const nb = (x) => x.toLocaleString("fr-FR"), esc = (s) => String(s).replace(/[&<>"']/g, (m) => "&#" + m.charCodeAt(0) + ";");
/* Même barre que le reste de l'appli */
$("nav").innerHTML = [["/#accueil", "Accueil", "M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z"], ["/#galas", "Galas", "M8.300 3h7.400L21 8.300v7.400L15.700 21H8.300L3 15.700V8.300z"], ["/#videos", "Vidéos", "M7 3.500h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM10 8.800v6.400l5-3.200z"], ["/#top15", "Top 15", "M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H4c0 3 1 5 3.500 5M17 5.500h3c0 3-1 5-3.500 5M12 14v3.500M8.500 20h7"], ["/jeux", "Jeux", "M4 7h16v4a1.800 1.800 0 0 0 0 3.500V18H4v-3.500A1.800 1.800 0 0 0 4 11zM14 7v11"]].map(([u, n, d]) => '<a href="' + u + '"' + (u === "/jeux" ? ' aria-current="page"' : "") + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>' + n + "</a>").join("");
const calme = matchMedia("(prefers-reduced-motion:reduce)").matches, att = (ms) => new Promise((ok) => setTimeout(ok, calme ? Math.min(ms, 40) : ms)), CROIX = '<button class="fx2" id="x" aria-label="Fermer"><svg viewBox="0 0 24 24" class="t"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
/* Éclats d'or, pour un vrai gain seulement */
function or() { if (calme || !$("#ov").classList.contains("on")) return; const c = document.createElement("canvas"), d = Math.min(2, devicePixelRatio), x = c.getContext("2d"); c.width = innerWidth * d; c.height = innerHeight * d; $("#ov").append(c); const N = Array.from({ length: 90 }, () => { const a = Math.random() * 6.28, v = (3 + Math.random() * 9) * d; return { x: c.width / 2, y: c.height * .42, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5 * d, r: (1.2 + Math.random() * 3.6) * d, w: Math.random() * 6, s: .1 + Math.random() * .25 }; }); let n = 0; (function f() { x.clearRect(0, 0, c.width, c.height); n++; for (const p of N) { p.x += p.vx; p.y += p.vy; p.vx *= .972; p.vy = p.vy * .972 + .13 * d; p.w += p.s; const k = Math.abs(Math.cos(p.w)); x.globalAlpha = Math.max(0, 1 - n / 130); x.fillStyle = k > .7 ? "#fff3cf" : "#f0b34a"; x.beginPath(); x.ellipse(p.x, p.y, p.r, p.r * (.25 + k * .75), p.w, 0, 7); x.fill(); } n < 130 && c.isConnected ? requestAnimationFrame(f) : c.remove(); })(); }
let moi = null, onglet = "jeux", tout = false, fam = "", type = "semaine", chrono = 0, enPartie = false, occupe = false, AL = null, retour = null;

async function api(route, o) {
  let r, d;
  try { r = await fetch("/api/jeu/" + route, o === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }); d = await r.json(); }
  catch { throw Object.assign(new Error("Pas de connexion. Vérifie ton réseau et réessaie."), { s: 0 }); }
  if (!r.ok) throw Object.assign(new Error(d.erreur || "Un souci est survenu."), { s: r.status });
  return d;
}
/* Un seul envoi à la fois : un double appui ne lance rien deux fois. */
async function faire(f) {
  if (occupe) return; occupe = true; document.body.classList.add("charge");
  try { return await f(); } catch (e) { if (e.s === 401) { moi = null; enPartie = false; accueil(); } else note(e.message); } finally { occupe = false; document.body.classList.remove("charge"); }
}
let tn = 0; function note(t) { $("#note").textContent = t; $("#note").classList.add("on"); clearTimeout(tn); tn = setTimeout(() => $("#note").classList.remove("on"), 5000); }
async function rafraichir() { moi = await api("moi"); entete(); }
function entete() { $("#nom").textContent = moi ? moi.pseudo : "Profil"; $("#sol").textContent = nb(moi ? moi.g : 0); $("header").hidden = !moi; }

const vis = (c, lazy) => '<span class="v ' + (c.h ? "h" : "") + '"><img src="/api/jeu/carte/' + encodeURIComponent(c.id) + '" alt="' + esc(c.n + ", " + c.d) + '"' + (lazy ? ' loading="lazy"' : "") + "></span>";
const ov = (h) => { retour = retour || document.activeElement; $("#ov").className = ""; $("#ov").innerHTML = '<div class="ou" role="dialog" aria-modal="true">' + h + "</div>"; $("#ov").classList.add("on"); const b = $("#ov input,#ov button"); b && b.focus(); };
const ferme = () => { $("#ov").className = ""; $("#ov").innerHTML = ""; if (retour && retour.isConnected) retour.focus(); retour = null; };

/* ---------- Écrans ---------- */
function jeux() {
  const m = moi, G = m.regles.GANTS, A = m.regles.GAINS, p = m.prime;
  return (p ? '<p class="prime">Championnat de la semaine passée : ' + (p.place === 1 ? "1re" : p.place + "e") + " place. Tu as reçu " + nb(p.gants) + " gants.</p>" : "") +
    '<div class="ro1"><img src="/appli/m/t_roue.webp" alt=""><h1>La roue du jour</h1><p>' + (m.roueFaite ? "Tu as déjà tourné la roue aujourd'hui. Reviens après minuit." : "Un seul tour par jour. Une case sur deux est un KO.") + '</p><div class="b"><button class="cta" data-j="roue" ' + (m.roueFaite ? "disabled" : "") + ">" + (m.roueFaite ? "Déjà jouée" : "Tourner la roue") + "</button></div></div>" +
    '<div class="tu2"><article><img src="/appli/m/t_quiz.webp" alt=""><h3>Le Grand Quiz</h3><p>15 questions de plus en plus dures : clips, sons, indices, photos et pièges. 3 jokers, deux paliers garantis. Une partie classée par jour, et le temps tourne même si tu quittes la page.</p><div class="b"><button class="cta" data-j="quiz" ' + (m.quizFait ? "disabled" : "") + ">" + (m.quizEnCours ? "Reprendre ma partie" : m.quizFait ? "Déjà jouée" : "Partie classée") + '</button><button class="sec" data-j="libre">S\'entraîner</button></div></article>' +
    '<article><img src="/appli/m/t_reconnais.webp" alt=""><h3>Reconnais le combattant</h3><p>Devine qui se cache sur la photo : d\'abord son regard, puis un bout du visage. Deux essais. ' + (m.photoFaite ? "Ta manche payée du jour est jouée." : "Une manche payée par jour : " + A.photo.join(" ou ") + " gants.") + '</p><div class="b"><button class="cta" data-j="photo">' + (m.photoFaite ? "Jouer sans gains" : "Jouer ma manche") + "</button></div></article></div>" +
    '<div class="bdp"><div><h2>Les paris</h2><p>Choisis ton vainqueur, mise tes gants et compare ton avis au pronostic IA.</p></div><button class="dor" data-o="paris"><span>Parier mes gants</span></button></div><div><h2>Tes cartes</h2><p class="i">' + (m.eues ? m.eues + " carte" + (m.eues > 1 ? "s" : "") + " dans ton album. " : "Ton album est vide. ") + 'Les autres restent secrètes jusqu\'à ce que tu les trouves.</p><div class="b" style="margin-top:14px"><button class="cta" data-o="packs">Voir les packs</button><button class="sec" data-o="album">Mon album</button></div>' +
    '<details class="ga"><summary>Ce que tu peux gagner</summary><table><tr><th>Exploit</th><th>Gants</th></tr><tr><td>Grand Quiz, question 5</td><td>' + nb(G[1000]) + "</td></tr><tr><td>Grand Quiz, question 10</td><td>" + nb(G[24000]) + "</td></tr><tr><td>Grand Quiz, les 15 questions</td><td>" + nb(G[1000000]) + " et une carte GOAT</td></tr><tr><td>Reconnais le combattant, selon l'essai</td><td>" + A.photo.map(nb).join(", ") + "</td></tr><tr><td>La roue, selon la case</td><td>0 à 200</td></tr><tr><td>Chaque " + A.jours + "e journée gagnante (tu en es à " + m.serie + " sur " + A.jours + ")</td><td>" + nb(A.serie) + "</td></tr><tr><td>Championnat de la semaine, selon ta place</td><td>" + A.semaine.slice().reverse().map(nb).join(", ") + "</td></tr></table></details></div>";
}
function packs() {
  const m = moi;
  return '<h1>La boutique</h1><p class="i">Les packs se paient uniquement avec les gants gagnés en jouant. Aucun achat en argent réel, et jamais deux fois la même carte.</p><div class="ps">' + Object.entries(m.regles.PACKS).map(([k, p]) => {
    const ok = m.g >= p.prix && m.reste;
    return '<article><img src="/appli/m/pack_' + k + '.webp" alt=""><div><h3>' + p.n.replace("Pack ", "") + "</h3><ul>" + TX[k].map((x) => "<li>" + x + "</li>").join("") + '</ul><button class="cta" data-p="' + k + '" ' + (ok ? "" : "disabled") + ">" + (!m.reste ? "Album complet" : ok ? "Ouvrir pour " + nb(p.prix) + " gants" : "Il te manque " + nb(p.prix - m.g) + " gants") + "</button></div></article>";
  }).join("") + '</div><p class="i">Quand tu as déjà toutes les cartes d\'une famille, le tirage passe à la famille la plus proche.</p><h2>Les cartes GOAT</h2><p class="i">Elles ne sont dans aucun pack. Il faut aller au bout du Grand Quiz classé, les 15 questions sans erreur. Une fois toutes les GOAT gagnées, un sans-faute donne une carte Signature.</p>';
}
function album() {
  const L = AL.cartes, T = AL.total, tt = Object.values(T).reduce((a, b) => a + b, 0), F = [...new Set(L.map((c) => c.f))].sort(); let vu = 0;
  let h = "<h1>L'album de " + esc(moi.pseudo) + '</h1><p class="i">' + L.length + " cartes sur " + tt + '. Chaque carte a sa propre photo, et tu ne reçois jamais deux fois la même.</p><div class="barre"><i style="width:' + L.length / tt * 100 + '%"></i></div><div class="outil"><button data-t="0" aria-pressed="' + !tout + '">Mes cartes</button><button data-t="1" aria-pressed="' + tout + '">Tout l\'album</button><select id="fam" aria-label="Famille"><option value="">Toutes les familles</option>' + F.map((f) => "<option" + (f === fam ? " selected" : "") + ">" + esc(f) + "</option>").join("") + "</select></div>";
  for (const r of RO) {
    const a = L.filter((c) => c.r === r && (!fam || c.f === fam)), n = T[r] || 0, man = tout && !fam ? n - L.filter((c) => c.r === r).length : 0;
    if (!a.length && !man) continue; vu++;
    h += "<section><h2>" + RN[r] + " <small>" + a.length + (fam ? "" : " sur " + n) + '</small></h2><div class="g">' + a.map((c) => '<button class="k ' + (c.h ? "h" : "") + '" data-z="' + esc(c.id) + '">' + vis(c, 1) + '<span class="n">' + esc(c.n) + "<small>" + esc(c.d) + "</small></span></button>").join("") + '<div class="k vide"><span class="v">'.concat(OC, '</span><span class="n">Carte secrète</span></div>').repeat(man) + "</div></section>";
  }
  return h + (vu ? "" : '<p class="rien">Aucune carte ici pour le moment. Ouvre un pack, ou joue pour gagner des gants.</p>');
}
async function rang() {
  const c = await api("classement?type=" + type);
  return '<h1>Le championnat</h1><p class="i">Tes trois meilleures parties classées de chaque semaine comptent. La semaine se termine le dimanche à minuit, heure de Paris.</p><div class="outil"><button data-c="semaine" aria-pressed="' + (type === "semaine") + '">Cette semaine</button><button data-c="saison" aria-pressed="' + (type === "saison") + '">La saison</button></div>' +
    (c.liste.length ? "<table><tr><th>Place</th><th>Joueur</th><th>Points</th></tr>" + c.liste.map((l) => "<tr" + (l.moi ? ' class="moi"' : "") + "><td>" + l.place + "</td><td>" + esc(l.pseudo) + "</td><td>" + nb(l.points) + "</td></tr>").join("") + "</table>" : '<p class="rien">Personne n\'a encore marqué de points. La première place est à prendre.</p>') +
    (c.moi && !c.liste.some((l) => l.moi) ? '<p class="i">Ta place : ' + nb(c.moi.place) + "e, avec " + nb(c.moi.points) + " points.</p>" : "");
}
async function dessine() {
  clearInterval(chrono); silence(); enPartie = false;
  if (onglet === "album") AL = await api("album");
  const h = await { jeux, paris, packs, album, rang }[onglet](); entete();
  $$(".ong button").forEach((b) => b.setAttribute("aria-selected", b.dataset.o === onglet)); $("main").innerHTML = h;
  if (onglet === "paris") apresParis(); const f = $("#fam"); if (f) f.onchange = () => { fam = f.value; $("main").innerHTML = album(); faire(dessine); };
}
function accueil() {
  clearInterval(chrono); ferme(); entete();
  $("main").innerHTML = '<div class="pro"><h1>Entre dans l\'arène</h1><p class="i">Réponds, gagne des gants et remplis ton album de cartes. Pas d\'e-mail : un pseudo suffit.</p><form id="fi"><label>Ton pseudo<input name="p" maxlength="16" required autocomplete="off"></label><button class="cta">Créer mon profil, 1 000 gants offerts</button></form><p class="i">Ton pseudo et tes points sont visibles dans le classement. N\'utilise pas ton vrai nom. <a href="/privacy">Confidentialité</a></p><h2>Déjà un profil ?</h2><form id="fc"><label>Pseudo<input name="p" maxlength="16" required autocomplete="off"></label><label>Code de récupération<input name="c" maxlength="24" required autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX"></label><button class="sec">Retrouver mon album</button></form></div>';
  $("#fi").onsubmit = (e) => { e.preventDefault(); const p = e.target.p.value; faire(async () => { const r = await api("inscription", { pseudo: p }); await rafraichir(); if (onglet !== "paris") onglet = "packs"; await dessine(); code(r.code); }); };
  $("#fc").onsubmit = (e) => { e.preventDefault(); const t = e.target; faire(async () => { await api("connexion", { pseudo: t.p.value, code: t.c.value }); await rafraichir(); if (onglet !== "paris") onglet = "jeux"; await dessine(); }); };
}
function code(c) {
  ov('<div class="pro"><h1>Garde bien ce code</h1><p class="code" id="cd">' + c + '</p><p class="i">C\'est le seul moyen de retrouver ton album sur un autre appareil. Il ne sera plus jamais affiché, et personne ne pourra te le redonner.</p><br><button class="sec" id="cp">Copier le code</button> <button class="cta" id="x">Je l\'ai noté</button></div>');
  $("#cp").onclick = async () => { try { await navigator.clipboard.writeText(c); $("#cp").textContent = "Copié"; } catch { getSelection().selectAllChildren($("#cd")); } }; $("#x").onclick = ferme;
}
function profil() {
  ov('<div class="pro"><h1>' + esc(moi.pseudo) + '</h1><p class="i">' + moi.eues + " cartes, " + nb(moi.points) + ' points cette saison.</p><br><button class="sec" id="dc">Me déconnecter</button> <button class="sec" id="x">Fermer</button><p class="i">Sans ton code de récupération, tu ne pourras pas revenir après une déconnexion.</p><h2>Supprimer mon profil</h2><p class="i">Album, gants et points sont effacés tout de suite, sans retour possible.</p><form id="fs"><label>Ton code de récupération<input name="c" required maxlength="24" autocomplete="off"></label><button class="sec">Supprimer définitivement</button></form></div>');
  $("#x").onclick = ferme; $("#dc").onclick = () => faire(async () => { await api("deconnexion", {}); moi = null; accueil(); });
  $("#fs").onsubmit = (e) => { e.preventDefault(); const c = e.target.c.value; faire(async () => { await api("supprimer", { code: c }); moi = null; accueil(); note("Ton profil est supprimé."); }); };
}
function revele(L, titre) {
  ov("<h1>" + titre + '</h1><div class="tr">' + L.map((l, i) => '<button style="--i:' + i + '" class="t ' + (l.h ? "h " : "") + (l.r === "S" ? "G" : l.r) + " d" + l.r + '" data-i="' + i + '" aria-label="Retourner la carte ' + (i + 1) + '"><span><span class="d"><img src="' + dos(l) + '" alt=""></span></span></button>').join("") + '</div><p id="dit" aria-live="polite">Touche les cartes pour les retourner.</p><br><button class="cta" id="range" style="visibility:hidden">Ranger dans l\'album</button>');
  let n = 0;
  $$(".t").forEach((b) => { b.onclick = async () => { if (b.dataset.v) return; b.dataset.v = 1; const l = L[b.dataset.i]; b.firstChild.insertAdjacentHTML("beforeend", vis(l)); const im = b.querySelector(".v img"); await Promise.all([Promise.race([im.decode().catch(() => 0), att(2500)]), charge(b, l.r)]); if (!b.isConnected) return; b.classList.add("r"); son.carte(); if ("LSG".includes(l.r)) son.gagne(); setTimeout(() => b.isConnected && pluie(b, l.r), 300); b.setAttribute("aria-label", l.n); $("#dit").textContent = l.n + ", " + l.d + ". " + RN[l.r].split(",")[0] + "."; if (++n === L.length) $("#range").style.visibility = "visible"; }; });
  $("#range").onclick = () => faire(async () => { await rafraichir(); onglet = "album"; tout = false; fam = ""; await dessine(); ferme(); scrollTo(0, 0); });
}
/* Les cartes sont déjà tirées et rangées par le serveur : fermer la page pendant l'ouverture ne fait rien perdre. */
const ouvre = (k) => faire(async () => {
  const r = await api("pack", { pack: k }); prepare(r.cartes); moi.g = r.g; entete();
  ov('<button class="op" id="dech" aria-label="Ouvrir le pack"><img class="ba1" src="/appli/m/face_' + k + '.webp" alt=""><img class="ha1" src="/appli/m/face_' + k + '.webp" alt=""></button><h1>' + r.pack.replace("Pack ", "") + "</h1><p>Touche le pack ou glisse dessus pour le déchirer.</p>"); const va = async () => { const b = $("#dech"); if (!b) return; if (b.dataset.o1) return passer(); b.dataset.o1 = 1; $("#ov .ou h1").style.opacity = 0; await ouvrirPack(k, b, r.cartes); if (b.isConnected) revele(r.cartes, r.pack); };
  /* Toucher, cliquer, ou déchirer d'un glissement : les trois ouvrent */
  const D = $("#dech"); D.onclick = va; D.onpointerdown = (e) => { const bouge = (v) => { if (Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) > 24) { fin(); va(); } }, fin = () => { removeEventListener("pointermove", bouge); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin); }; addEventListener("pointermove", bouge); addEventListener("pointerup", fin); addEventListener("pointercancel", fin); };
});
function zoom(id) {
  const c = AL && AL.cartes.find((x) => x.id === id); if (!c) return;
  ov('<div class="zo">' + vis(c) + "<div><h3>" + esc(c.n) + "</h3><p>" + esc(c.d) + "<br>" + RN[c.r].split(",")[0] + '</p><p class="i">Photo : ' + esc(c.c) + (/^https:\/\//.test(c.u) ? '. <a href="' + esc(c.u) + '" target="_blank" rel="noopener">Voir la source</a>' : "") + '</p><br><button class="sec" id="x">Fermer</button></div></div>'); $("#x").onclick = ferme;
}

/* ---------- Le Grand Quiz ---------- */
/* Clips et sons : chargés en entier puis lus depuis la mémoire (l'iPhone refuse une lecture directe sans découpage). */
let objet = "", hp = null, vueDe = "", vueA = 0;
let ytP = null, ytPret = null, ytN = 0;
function silence() { ytN++; if (ytP) { clearInterval(ytP.t); try { ytP.destroy(); } catch { /* déjà fermé */ } ytP = null; } if (hp) { hp.pause(); hp = null; } if (objet) { URL.revokeObjectURL(objet); objet = ""; } }
async function media(adresse, m, bouton) {
  silence(); hp = m;
  try {
    const r = await fetch(adresse); if (!r.ok) throw 0; const b = await r.blob(); if (hp !== m) return; m.src = objet = URL.createObjectURL(b);
    const joue = () => { m.currentTime = 0; return m.play(); };
    bouton.hidden = false; bouton.onclick = () => { m.muted = false; joue().catch(() => {}); };
    m.onended = () => { bouton.textContent = m.tagName === "VIDEO" ? "Revoir le clip" : "Réécouter"; };
    try { await joue(); } catch { if (m.tagName === "VIDEO") { m.muted = true; bouton.textContent = "Voir avec le son"; await joue().catch(() => {}); } }
  } catch { if (hp === m) { bouton.hidden = false; bouton.textContent = "Recharger"; bouton.onclick = () => media(adresse, m, bouton); } }
}
/* Extraits réels : lecteur officiel YouTube, réglé sur quelques secondes. Rien n'est copié. En cas d'échec, secours(). */
const ytApi = () => ytPret ||= new Promise((ok, non) => {
  if (window.YT && YT.Player) return ok(); window.onYouTubeIframeAPIReady = ok;
  const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = () => { ytPret = null; non(); }; document.head.append(s);
});
async function extrait([id, a, b], muet, secours) {
  silence(); const n = ytN, boite = $("#ytb"), bouton = $("#lire"), aide = $("#yth"); if (!boite) return; let fini = false;
  const rate = () => { if (n === ytN && !fini) { fini = true; silence(); secours(); } }, garde = setTimeout(rate, 9000);
  bouton.hidden = true; boite.innerHTML = '<div id="ytl"></div>'; aide.textContent = muet ? "" : "Pas de son ? Touche la vidéo.";
  try { await ytApi(); } catch { clearTimeout(garde); return rate(); }
  if (n !== ytN || !$("#ytl")) return clearTimeout(garde);
  const coupe = () => { if (n !== ytN || fini) return; fini = true; silence(); boite.innerHTML = ""; aide.textContent = ""; bouton.textContent = muet ? "Revoir l'extrait" : "Réécouter"; bouton.hidden = false; bouton.onclick = () => extrait([id, a, b], muet, secours); };
  ytP = new YT.Player("ytl", { host: "https://www.youtube-nocookie.com", videoId: id, width: "100%", height: "100%", playerVars: { start: Math.floor(a), end: Math.ceil(b) + 1, autoplay: 1, mute: muet ? 1 : 0, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, hl: "fr", origin: location.origin }, events: {
    onReady: (e) => { clearTimeout(garde); if (n !== ytN) return; e.target.playVideo(); },
    onError: () => { clearTimeout(garde); rate(); },
    onStateChange: (e) => { if (n !== ytN) return; if (e.data === 0) return coupe(); if (e.data === 1 && muet) { bouton.textContent = "Mettre le son"; bouton.hidden = false; bouton.onclick = () => { e.target.unMute(); e.target.playVideo(); bouton.hidden = true; }; } },
  } });
  ytP.t = setInterval(() => { if (n === ytN && ytP && ytP.getCurrentTime && ytP.getCurrentTime() >= b) coupe(); }, 100);
}
const quiz = (classee) => faire(async () => { let v = await api("quiz/commencer", { classee }); if (v.attente) v = await api("quiz/suite", { partie: v.partie }); if (v.fini) return bilan(v, true); enPartie = true; ecran(v); scrollTo(0, 0); });
const CLIP = '<figure class="clip"><video id="med" playsinline aria-label="Clip de la question"></video><button class="sec" id="lire" hidden>Revoir le clip</button></figure>';
const CADRE = '<figure class="clip yt"><div class="ytb" id="ytb"></div><p class="i" id="yth"></p><button class="sec" id="lire" hidden>Revoir l\'extrait</button></figure>';
function ecran(v) {
  clearInterval(chrono); silence(); const P = moi.regles.PALIERS, J = v.jokers, i = v.etape;
  $("main").innerHTML = '<div class="qz"><div class="haut"><span>Question ' + (i + 1) + " sur 15, pour <b>" + nb(v.enjeu) + ' points</b></span><span class="chr" id="chr" role="timer">' + v.restant + '</span></div><div class="ec" aria-hidden="true">' + P.map((p, k) => '<i class="' + (k < i ? "ok " : k === i ? "ici " : "") + (k === 4 || k === 9 || k === 14 ? "g" : "") + '"></i>').join("") + "</div>" + (v.photo ? '<figure><img src="/api/jeu/image/' + v.partie + "/" + i + "?" + encodeURIComponent(v.q.length + v.choix[0]) + '" alt="Combattant à reconnaître"></figure>' : v.yt ? CADRE : v.video ? CLIP : v.son ? '<figure class="son"><span class="ondes" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><audio id="med"></audio><button class="sec" id="lire" hidden>Écouter</button></figure>' : "") + '<p class="suj">' + esc(v.sujet === v.q ? "" : v.sujet || "") + "</p><h1>" + esc(v.q) + "</h1>" + (v.indices ? '<ol class="ind" aria-live="polite">' + v.indices.map((t) => "<li hidden>" + esc(t) + "</li>").join("") + "</ol>" : "") + '<div class="rp">' + v.choix.map((c, k) => '<button data-r="' + k + '"' + (v.caches.includes(c) ? ' class="ca" disabled' : "") + ">" + esc(c) + "</button>").join("") + '</div><p class="src" id="src" aria-live="polite"></p><div class="jk" id="jk"><button class="sec" data-k="coin" ' + (J.coin ? "" : "disabled") + '>L\'avis du coin (50/50)</button><button class="sec" data-k="temps" ' + (J.temps ? "" : "disabled") + '>Temps mort (+30 s)</button><button class="sec" data-k="change" ' + (J.change ? "" : "disabled") + ">Changer de question</button>" + (i ? '<button class="sec" id="stop">M\'arrêter avec ' + nb(v.acquis) + " points</button>" : "") + "</div></div>";
  const fin = Date.now() + v.restant * 1000, LI = [...$$(".ind li")], ici = v.partie + i + v.q + v.choix[0];
  if (ici !== vueDe) { vueDe = ici; vueA = Date.now(); scrollTo(0, 0); } // un joker ne relance pas les indices
  const t0 = vueA; LI.forEach((l, k) => { if (Date.now() - t0 >= k * 4000) l.hidden = false; });
  const clip = () => { const f = $(".yt"); if (v.video) { f.outerHTML = CLIP; media("/api/jeu/image/" + v.partie + "/" + i, $("#med"), $("#lire")); } else f.remove(); };
  if (v.yt) extrait(v.yt, !!(v.video || v.sujet === "Et après ?"), clip);
  else if (v.video || v.son) { const m = $("#med"), o = $(".ondes"); if (o) { m.onplay = () => o.classList.add("on"); m.onpause = () => o.classList.remove("on"); } media("/api/jeu/image/" + v.partie + "/" + i, m, $("#lire")); }
  $$("[data-r]").forEach((b) => { b.onclick = () => rep(v, Number(b.dataset.r), b); });
  $$("[data-k]").forEach((b) => { b.onclick = () => faire(async () => ecran(await api("quiz/joker", { partie: v.partie, etape: i, joker: b.dataset.k }))); });
  const st = $("#stop"); if (st) st.onclick = () => faire(async () => { clearInterval(chrono); bilan(await api("quiz/arreter", { partie: v.partie }), v.classee); });
  chrono = setInterval(() => { const e = $("#chr"); if (!e) { silence(); return clearInterval(chrono); } LI.forEach((l, k) => { if (Date.now() - t0 >= k * 4000) l.hidden = false; }); const t = Math.max(0, Math.ceil((fin - Date.now()) / 1000)); e.textContent = t; e.classList.toggle("vite", t <= 5); if (!t && !occupe) { clearInterval(chrono); rep(v, null); } }, 250);
}
const rep = (v, k, b) => faire(async () => {
  clearInterval(chrono); let r;
  try { r = await api("quiz/repondre", { partie: v.partie, etape: v.etape, choix: k }); }
  catch (e) { if (e.s) throw e; $("#jk").innerHTML = '<button class="cta" id="va">Renvoyer ma réponse</button>'; $("#va").onclick = () => rep(v, k, b); throw e; }
  $$("[data-r]").forEach((x) => { x.disabled = true; if (v.choix[x.dataset.r] === r.bonne) x.classList.add("bon"); }); if (!r.juste && b) b.classList.add("faux"); r.juste ? son.bon() : son.stop();
  $$(".ind li").forEach((l) => { l.hidden = false; }); silence();
  const fin = () => { let f = $(".clip"); if (!r.suite) { if (f) f.remove(); return; } f.outerHTML = CLIP; media("/api/jeu/clip/" + v.partie, $("#med"), $("#lire")); };
  if (r.apres) { const f = $(".clip"); if (f) { f.outerHTML = CADRE; extrait(r.apres, true, fin); } } else if (v.yt) { const f = $(".yt"); if (f) f.remove(); } else if (r.suite && $("video")) media("/api/jeu/clip/" + v.partie, $("video"), $("#lire"));
  $("#src").textContent = (r.juste ? "Bonne réponse. " : r.tard ? "Temps écoulé. " : "Raté. ") + "Source : " + r.source + ".";
  $("#jk").innerHTML = '<button class="cta" id="va">' + (r.fini ? "Voir mon résultat" : "Question suivante") + "</button>"; $("#va").focus({ preventScroll: !!(r.suite || r.apres) }); if ((r.suite || r.apres) && $(".clip")) $(".clip").scrollIntoView({ block: "center" });
  $("#va").onclick = () => faire(async () => { if (r.fini) return bilan(r, v.classee); const s = await api("quiz/suite", { partie: v.partie }); if (s.fini) bilan(s, v.classee); else ecran(s); });
});
async function bilan(r, classee) {
  enPartie = false; clearInterval(chrono); silence(); onglet = "jeux";
  $("main").innerHTML = '<div class="qz"><h1>' + (r.cause === "sans-faute" ? "Sans-faute !" : r.cause === "arret" ? "Tu t'arrêtes au bon moment." : "Fin du combat.") + '</h1><p class="chr gr">' + nb(r.points) + " points</p><p>" + (classee ? r.gants ? "Tu gagnes " + nb(r.gants) + " gants" + (r.bonus ? ", plus " + nb(r.bonus) + " pour ta 7e journée gagnante" : "") + "." : "Pas de gants cette fois. Tu rejoues demain." : "Entraînement : aucun gant, aucun point au classement.") + '</p><br><button class="cta" id="va">Continuer</button></div>';
  $("#va").focus(); $("#va").onclick = () => r.carte ? revele([r.carte], r.carte.r === "G" ? "Une carte GOAT !" : "Une carte Signature !") : faire(dessine); await rafraichir();
}

/* ---------- Paris en gants ----------
   Cotes et résultats viennent du serveur ; la page ne fait que montrer et demander. Jamais d'argent. */
let PR = null, MP = null, pg = "", vise = "";
const IS = { "": "Vainqueur", K: "par KO/TKO", S: "par soumission", D: "à la décision" }, ct = (c) => (c / 100).toFixed(2).replace(".", ","), nf = (n) => { const m = n.replace(/ (Jr\.|III|II)$/, "").split(" "); return m.length > 1 ? m.slice(1).join(" ") : n; }, dq = (u, o) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", ...o }).format(new Date(u)), gainP = (m, c) => Math.min(MP.regles.gainMax, Math.floor(m * c / 100));
async function paris() {
  const [d, m] = await Promise.all([fetch("/paris.json", { cache: "no-store" }).then((r) => { if (!r.ok) throw Object.assign(new Error("Les cotes sont indisponibles pour le moment."), { s: r.status }); return r.json(); }, () => { throw Object.assign(new Error("Pas de connexion. Vérifie ton réseau et réessaie."), { s: 0 }); }), api("paris")]);
  PR = d; MP = m; moi.g = m.g; const O = d.galas.filter((g) => g.ferme > Date.now() && g.combats.some((c) => c.cote)), G = O.find((g) => g.id === pg) || O[0]; pg = G ? G.id : "";
  const sur = (g, c) => m.paris.find((p) => p.gala === g.id && p.combat === c.k && p.etat === "ouvert"), n = G ? m.paris.filter((p) => p.gala === G.id).length : 0;
  const nomG = (id) => (d.galas.find((g) => g.id === id) || {}).n || "Gala", et = { ouvert: "En cours", gagne: "Gagné", perdu: "Perdu", rendu: "Mise rendue" }, B = m.bilan;
  const ligne = (p) => '<li class="' + p.etat + '"><span><b>' + esc(nf(p.choix === "a" ? p.a : p.b)) + (p.issue ? " " + IS[p.issue] : "") + "</b><small>" + esc(nf(p.a)) + " contre " + esc(nf(p.b)) + ", " + esc(nomG(p.gala)) + "</small><small>" + nb(p.mise) + " gants à " + ct(p.cote) + "</small></span><em>" + et[p.etat] + "<b>" + (p.etat === "ouvert" ? nb(gainP(p.mise, p.cote)) + " à gagner" : p.etat === "gagne" ? "+" + nb(p.gain) : p.etat === "rendu" ? nb(p.gain) : "−" + nb(p.mise)) + "</b></em>" + (p.etat === "ouvert" && p.ferme > Date.now() ? '<button class="sec" data-ret="' + p.id + '">Retirer</button>' : "") + "</li>";
  return '<h1>Les paris</h1><p class="i">Tu mises les gants gagnés en jouant. Ils ne s\'achètent pas, ne se revendent pas et n\'ont aucune valeur en argent.</p>' +
    (O.length ? '<div class="pgl" role="group" aria-label="Galas">' + O.map((g) => '<button data-pg="' + g.id + '" aria-pressed="' + (g === G) + '"><b>' + esc(g.n) + "</b>" + dq(g.u, { day: "numeric", month: "short" }) + "</button>").join("") + '</div><p class="i">Fermeture ' + dq(G.ferme, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).replace(/\b0?(\d+):/, "$1 h ") + ". " + (n >= m.regles.parGala ? "Tu as placé tes " + n + " paris pour ce gala." : "Encore " + (m.regles.parGala - n) + " pari" + (m.regles.parGala - n > 1 ? "s" : "") + " possible" + (m.regles.parGala - n > 1 ? "s" : "") + " pour ce gala.") + '</p><div class="pcs">' +
      G.combats.filter((c) => c.cote && !c.r).map((c) => { const p = sur(G, c), b = (s, x) => '<button data-par="' + s + '" data-k="' + esc(c.k) + '"' + (p ? " disabled" : "") + (p && p.choix === s ? ' class="mien"' : "") + "><b>" + esc(nf(x)) + "</b><i>" + ct(c.cote[s]) + "</i></button>"; return '<article id="' + "c" + G.combats.indexOf(c) + '" data-c="' + esc(c.k) + '"><div class="pc2">' + b("a", c.a) + b("b", c.b) + "</div>" + (p ? '<p class="pok">Ton pari : ' + esc(nf(p.choix === "a" ? p.a : p.b)) + (p.issue ? " " + IS[p.issue] : "") + ", " + nb(p.mise) + " gants</p>" : "") + (c.v ? pronostic([c.a, c.b], c.v, d.PB) : "") + "</article>"; }).join("") + "</div>" : '<p class="rien">Aucun combat ouvert aux paris pour le moment. Les cotes arrivent dès qu\'une affiche est annoncée.</p>') +
    "<h2>Mes paris</h2>" + (m.paris.length ? (B.juges ? '<div class="bl3"><div><b>' + B.juges + "</b>jugé" + (B.juges > 1 ? "s" : "") + "</div><div><b>" + Math.round(B.ok / B.juges * 100) + " %</b>gagnés</div><div><b>" + (B.net > 0 ? "+" : B.net < 0 ? "−" : "") + nb(Math.abs(B.net)) + "</b>gants</div></div>" : "") + '<ul class="mpa">' + m.paris.map(ligne).join("") + "</ul>" : '<p class="i">Tu n\'as pas encore parié.</p>') +
    '<details class="ga"><summary>Les règles</summary><ul class="rgl"><li>De ' + m.regles.min + " à " + m.regles.max + " gants par pari, " + m.regles.parGala + " paris par gala, un seul par combat.</li><li>La cote affichée est bloquée au moment où tu paries. Le gain comprend ta mise et s'arrête à " + nb(m.regles.gainMax) + " gants.</li><li>Tu peux retirer un pari tant que le gala n'a pas commencé.</li><li>Combat annulé, nul ou sans décision : ta mise est rendue. Si la façon de gagner reste inconnue " + m.regles.rendu + " jours, aussi.</li><li>Les résultats sont enregistrés dans les jours qui suivent le gala.</li></ul></details>";
}
function apresParis() {
  let vus = []; try { vus = JSON.parse(localStorage.octogone_paris_vus || "[]"); } catch { vus = []; } const J = MP.paris.filter((p) => p.etat === "gagne" && !vus.includes(p.id)); try { localStorage.octogone_paris_vus = JSON.stringify(MP.paris.filter((p) => p.etat !== "ouvert").map((p) => p.id)); } catch { /* stockage plein */ }
  if (J.length) { ov('<div class="res gagn"><p class="nb1">+' + nb(J.reduce((a, p) => a + p.gain, 0)) + "</p><h1>" + (J.length > 1 ? J.length + " paris gagnés" : "Pari gagné") + "</h1><p>" + J.map((p) => esc(nf(p.choix === "a" ? p.a : p.b))).join(", ") + '</p><button class="cta" id="x">Continuer</button></div>'); $("#ov").classList.add("gagn"); son.gagne(); or(); $("#x").onclick = ferme; }
  if (vise) { const k = vise; vise = ""; const e = [...$$("[data-c]")].find((x) => x.dataset.c === k); if (e) requestAnimationFrame(() => { scrollTo({ top: e.getBoundingClientRect().top + scrollY - 150, behavior: "instant" }); e.classList.add("vis"); }); }
}
function ticket(k, s) {
  const G = PR.galas.find((g) => g.id === pg), c = G.combats.find((x) => x.k === k), n = s === "a" ? c.a : c.b, max = Math.min(MP.regles.max, moi.g), L = [...new Set([10, 25, 50, 100, 200].filter((x) => x <= max))]; if (!L.length) return note("Il te faut au moins " + MP.regles.min + " gants. Le quiz et la roue t'en font gagner."); let is = "", m = L.includes(50) ? 50 : L[L.length - 1];
  ov(CROIX + '<div class="tk"><p class="tks">' + esc(nf(c.a)) + " contre " + esc(nf(c.b)) + "</p><h1>" + esc(n) + '</h1><p class="tkl">Façon de gagner</p><div class="tki" role="group">' + ["", "K", "S", "D"].map((i) => '<button data-is="' + i + '" aria-pressed="' + !i + '">' + (i ? IS[i].replace(/^./, (z) => z.toUpperCase()) : "Peu importe") + "<b>" + ct(c.cote[s + i]) + "</b></button>").join("") + '</div><p class="tkl">Ta mise</p><div class="tkm" role="group">' + L.map((x) => '<button data-mi="' + x + '">' + x + "</button>").join("") + '</div><div class="tkg"><span>Gain possible</span><b id="tg"></b></div><button class="dor" id="va"><span id="tv"></span></button><p class="i">Il te reste ' + nb(moi.g) + " gants.</p></div>"); $("#x").onclick = ferme;
  const maj = () => { $$("[data-is]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.is === is)); $$("[data-mi]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.mi === m)); $("#tg").textContent = nb(gainP(m, c.cote[s + is])) + " gants"; $("#tv").textContent = "Parier " + m + " gants"; }; maj();
  $$("[data-is]").forEach((b) => { b.onclick = () => { is = b.dataset.is; maj(); }; }); $$("[data-mi]").forEach((b) => { b.onclick = () => { m = +b.dataset.mi; maj(); son.tic(); }; });
  $("#va").onclick = () => faire(async () => { const r = await api("paris/placer", { gala: pg, combat: k, choix: s, issue: is, mise: m, cote: c.cote[s + is] }); moi.g = r.g; son.bon(); ferme(); vise = k; await dessine(); note("Pari placé : " + nf(n) + (is ? " " + IS[is] : "") + ", " + m + " gants."); });
}

/* ---------- La roue : le serveur tire, une fois par jour ---------- */
const roue = () => {
  ov(CROIX + '<div class="rw"><img class="dq" src="/appli/m/roue_disque.webp" alt="Roue de huit cases : quatre KO, deux fois 50, 100 et 200 gants"><img src="/appli/m/roue_cadre.webp" alt=""><img src="/appli/m/roue_moyeu.webp" alt=""></div><div class="res"><h1>Un tour, pas deux</h1><p>Le prochain sera demain.</p><button class="cta" id="va">Tourner</button></div>');
  $("#x").onclick = ferme; $("#va").focus();
  $("#va").onclick = () => faire(async () => {
    const v = await api("roue", {}), d = $(".dq"); if (!d) return rafraichir(); $("#va").remove(); $("#x").remove();
    const fin = 2160 - v.part * 45 + (Math.random() - .5) * 30, an = d.animate([{ transform: "rotate(0)" }, { transform: "rotate(" + fin + "deg)" }], { duration: calme ? 10 : 6200, easing: "cubic-bezier(.12,.62,.08,1)", fill: "forwards" }); let p = 0;
    (function f() { if (an.playState !== "running" || !d.isConnected) return; const m = new DOMMatrix(getComputedStyle(d).transform), k = Math.floor((Math.atan2(m.b, m.a) * 57.2958 + 382.5) / 45); if (k !== p) { p = k; son.tic(); } requestAnimationFrame(f); })();
    await Promise.race([an.finished.catch(() => 0), new Promise((ok) => setTimeout(ok, 7500))]); if (an.playState !== "finished") an.finish(); await att(350); const o = $("#ov"), e = $(".res"); if (!e) return rafraichir(); o.classList.add(v.gants ? "gagn" : "perd");
    e.innerHTML = '<p class="nb1" role="status">' + (v.gants ? "+" + nb(v.gants) : "KO") + "</p><p>" + (v.gants ? "gants ajoutés à ton solde." + (v.bonus ? " Et " + nb(v.bonus) + " de bonus pour ta série." : "") : "Aucun gant aujourd'hui.") + ' Prochain tour demain.</p><button class="cta" id="va">Continuer</button>';
    if (v.gants) { son.gagne(); or(); } else son.perdu(); $("#va").focus(); $("#va").onclick = () => { ferme(); faire(dessine); }; await rafraichir();
  });
};

/* ---------- Reconnais le combattant ---------- */
const photo = () => faire(async () => {
  const v = await api("photo/commencer", {}), A = ["Premier essai", "Dernier essai", "Dernier essai"], im = (n) => "/api/jeu/image/" + v.partie + "/" + n; let e = v.essai;
  const mise = (n) => A[n] + (v.payee ? ", " + (moi.regles.GAINS.photo[n] || 0) + " gants si tu trouves" : "") + ".";
  $("main").innerHTML = '<div class="qz"><h1 style="min-height:0">Qui est-ce ?</h1><div class="loupe"><img id="lp" alt="Gros plan d\'un combattant" src="' + im(e) + '"></div><p class="src" id="src" aria-live="polite">' + mise(e) + '</p><div class="rp huit">' + v.noms.map((n, i) => '<button data-r="' + i + '"' + (v.faux.includes(i) ? ' class="faux" disabled' : "") + ">" + esc(n) + "</button>").join("") + '</div><div class="jk" id="jk"></div></div>'; scrollTo(0, 0);
  $$("[data-r]").forEach((b) => { b.onclick = () => faire(async () => {
    const r = await api("photo/repondre", { partie: v.partie, essai: e, choix: Number(b.dataset.r) });
    if (!r.juste) { b.classList.add("faux"); b.disabled = true; } r.juste ? son.bon() : son.stop();
    if (!r.fini) { e = r.essai; $("#lp").src = im(e); $("#src").textContent = "Non. " + mise(e); return; }
    $$("[data-r]").forEach((x) => { x.disabled = true; if (v.noms[x.dataset.r] === r.bonne) x.classList.add("bon"); }); $("#lp").src = im(3);
    $("#src").textContent = r.juste ? "Bien vu, c'est " + r.bonne + "." + (r.gants ? " Tu gagnes " + r.gants + " gants" + (r.bonus ? ", plus " + r.bonus + " pour ta 7e journée gagnante" : "") + "." : "") : "C'était " + r.bonne + ". Aucun gain cette fois.";
    $("#jk").innerHTML = '<button class="cta" id="va">Autre photo, sans gains</button><button class="sec" id="re">Retour aux jeux</button>'; $("#va").focus(); await rafraichir(); $("#va").onclick = photo; $("#re").onclick = () => faire(dessine);
  }); });
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.pg) { pg = d.pg; const y = $(".pgl").scrollLeft; faire(async () => { await dessine(); $(".pgl").scrollLeft = y; }); } else if (d.par) ticket(d.k, d.par); else if (d.ret) faire(async () => { const r = await api("paris/retirer", { id: d.ret }); moi.g = r.g; await dessine(); note("Pari retiré, ta mise est revenue."); });
  else if (d.o) { if (enPartie) note("Ta partie continue : le temps tourne toujours."); onglet = d.o; faire(async () => { await rafraichir(); await dessine(); scrollTo(0, 0); }); }
  else if (d.p) ouvre(d.p); else if (d.z) zoom(d.z); else if (d.t) { tout = d.t === "1"; faire(dessine); } else if (d.c) { type = d.c; faire(dessine); }
  else if (d.j === "photo") photo(); else if (d.j === "roue") roue(); else if (d.j) quiz(d.j === "quiz"); else if (b.id === "pf") profil();
});
addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#ov").classList.contains("on") && $("#x") && !$("#cd")) ferme(); });
const lireH = () => { const h = /^#paris(?:\/([\w-]+)(?:\/(.+))?)?$/.exec(location.hash); if (!h) return false; onglet = "paris"; if (h[1]) pg = h[1]; if (h[2]) { try { vise = decodeURIComponent(h[2]); } catch { vise = ""; } } return true; };
addEventListener("hashchange", () => lireH() && moi && !enPartie && faire(dessine)); lireH();
(async () => {
  try { await rafraichir(); await dessine(); } catch (e) {
    if (e.s === 401) return accueil();
    $("header").hidden = true; if (e.s === 503) $("main").innerHTML = '<div class="ro1"><img src="/appli/m/t_roue.webp" alt=""><h1>Les jeux arrivent</h1><p>La roue du jour, le Grand Quiz, les paris en gants et des cartes à collectionner. L\'ouverture sera annoncée sur le Discord.</p><div class="b"><a class="cta" target="_blank" rel="noopener" href="https://discord.gg/VJzfvgeSyz">Être prévenu sur Discord</a><a class="sec" href="/#galas">Faire mes pronos</a></div></div>'; else { $("main").innerHTML = '<div class="pro"><h1>On n\'arrive pas à charger les jeux</h1><p class="i">' + esc(e.message) + '</p><br><button class="cta" id="va">Réessayer</button></div>'; $("#va").onclick = () => location.reload(); }
  }
})();
