# Réactualiser le contenu d'OCTOGONE

Mode d'emploi de la mise à jour automatique du contenu. La routine planifiée
lit ce fichier et l'applique. Manu peut le modifier : c'est lui
qui pilote le comportement de l'agent, pas le prompt de la routine.

OCTOGONE suit l'UFC en français. Cloudflare Pages construit et met en ligne le
site tout seul à chaque push sur `main` (https://octogone-tracker.pages.dev).

## Chaque passage, dans cet ordre

1. **Résultats** de tout gala terminé, vérifiés sur deux sources (pronos et paris en dépendent).
2. **Combats annulés ou remplacés** sur les galas à venir.
3. **Actus** importantes depuis le dernier passage. Rien de neuf : ne rien écrire.
4. **Classements**, s'ils ont changé.
5. **Calendrier** sur deux mois.
6. Vérificateur, construction, puis push. Si rien n'a changé, ne rien pousser.

Un passage sans nouveauté est un passage réussi : ne jamais remplir pour remplir.

**Tu travailles sans relecture. La qualité tient à ce que tu vérifies, pas à ce
que tu supposes.** Mieux vaut laisser une donnée absente qu'en inventer une.

---

## Où sont les données

Tout est codé en dur dans `index.html`, en constantes JavaScript :

| Constante | Contenu |
|---|---|
| `EVENTS` | Le calendrier. Un combat = `["Combattant A","Combattant B","Catégorie",titre]`, où `titre` vaut `1` pour un championnat, `0` sinon. |
| `RESULTS` | Les vainqueurs : `{ idEvenement: { "Combattant A\|Combattant B": "Nom du vainqueur" } }`. C'est ce qui fait tourner le jeu de pronostics. |
| `RANKINGS` | Les classements officiels UFC. `c` = champion (`null` si la ceinture est vacante), `f` = les 15 challengers dans l'ordre. |
| `NEWS` | Le fil d'actus, le plus récent en premier. |
| `VIDEOS` | Le fil vidéo (identifiants YouTube). |

---

## Ce que tu fais, dans l'ordre

### 1. Les résultats des galas passés — la priorité absolue

Tant qu'un résultat manque, le prono du joueur reste bloqué sur « en attente »
et ne rapporte **aucun point**. C'est le cœur de l'app ; ne saute jamais cette
étape.

Pour chaque gala déjà disputé sans entrée dans `RESULTS` : va chercher la carte
complète, prélims comprises. Sources : la page Wikipédia de l'événement, recoupée
avec un média sportif reconnu. En cas de désaccord, ne saisis rien et signale-le.

**La clé doit reprendre EXACTEMENT les deux noms du tableau `EVENTS`, dans le
même ordre, accents compris.** Une clé qui ne correspond à rien ne déclenche
aucune erreur visible : le prono n'est simplement jamais jugé. C'est le piège
principal de cette tâche.

### 2. Les combats annulés

Un combat annulé, ou dont l'adversaire a changé, **ne se juge pas** : ni point
gagné, ni point perdu. C'est le traitement correct d'un pronostic.

Ne mets rien dans `RESULTS`, et déclare-le sur l'événement :

```js
nonJuges:["Renato Moicano|Brian Ortega"],
```

Sans cette déclaration, le vérificateur considérera que tu as oublié un
résultat et refusera le déploiement — c'est voulu.

Explique l'annulation dans le champ `notes` de l'événement : le joueur doit
comprendre pourquoi son prono n'a rien rapporté.

### 3. Le calendrier

Couvre environ deux mois à venir. Ajoute les galas annoncés, complète les cartes
qui se sont remplies, corrige les combats annulés ou remplacés.

Conventions horaires en vigueur (`est:true` tant que l'UFC n'a pas confirmé) :

| Type | Prélims (Paris) | Carte principale (Paris) |
|---|---|---|
| Numéroté, continent américain (depuis l'UFC 336) | minuit, nuit de samedi à dimanche | 2 h |
| Autre gala | l'horaire annoncé | l'horaire annoncé |

Ces heures sont données à Paris ; `mainUTC` et `prelimsUTC` restent en UTC. Paris
a une heure d'avance sur l'UTC en hiver, deux en été. Pendant les quelques semaines
de mars et d'automne où l'Europe et les États-Unis ne changent pas d'heure en même
temps, vérifie l'horaire annoncé au lieu de le déduire.
Le champ `date` porte la date **américaine** du gala (le samedi), pas la date UTC.

Passe `est:false` une fois le gala disputé.

### 4. Les classements

Prends les rangs sur la page Wikipédia des classements UFC et recoupe avec l'actualité
récente. Ne lis pas `ufc.com` automatiquement : ses conditions l'interdisent.
**Un titre par intérim ne rend pas la ceinture vacante** : le champion reste champion.
Si un champion abandonne son titre, mets `c:null` et explique-le dans
une actu — n'invente pas un champion.

### 5. Les actus

Ajoute en tête de `NEWS` ce qui s'est passé depuis la dernière mise à jour :
résultats marquants, annonces de combats, changements de ceinture. Format :

```js
{t:"Débrief · 20 septembre 2026",h:"Titre de l'actu",
 p:"Deux à quatre phrases, concrètes, en français.",
 l:"https://source",ls:"Nom de la source",img:{f:"Nom d'un combattant"}},
```

Le public est francophone : mets en avant les combattants français (Gane,
Imavov, Saint Denis, Fiorot, Parnasse, Charrière, Cornolle, Sola…) quand
l'actualité s'y prête.

### 6. Les vidéos

**Ne touche à `VIDEOS` que si tu as vérifié que l'identifiant YouTube existe
vraiment.** Un identifiant inventé donne un lecteur cassé dans l'app. Dans le
doute, laisse le fil tel quel : c'est sans conséquence.

---

## Avant de pousser — obligatoire

1. **Bumpe le cache du service worker** dans `sw.js` (`octogone-vNN` → `NN+1`).
   Sans ça, les utilisateurs gardent l'ancienne version en mémoire et ne voient
   jamais ta mise à jour.

2. **Lance le vérificateur, puis la construction** :
   ```bash
   node tools/verifier-donnees.mjs
   node tools/construire-cloudflare.mjs
   ```
   Il attrape les erreurs qui ne se voient pas : clé de `RESULTS` sans combat
   correspondant, vainqueur absent du combat, calendrier dans le désordre,
   résultat oublié, classement en double. **S'il sort en erreur, corrige — ne
   pousse pas.**

3. **`git pull --rebase` avant le push.** Une autre session peut avoir committé
   sur `main` entre-temps. En conflit sur `sw.js`, garde le numéro de version le
   plus élevé et ajoute 1.

4. Commit en français, qui dit ce qui a changé et pourquoi, terminé par :
   ```
   Co-Authored-By: Claude <noreply@anthropic.com>
   ```

---

## Ce que tu ne fais pas

- **Rien sur les réseaux sociaux.** Aucun post TikTok, X ou Discord : c'est Manu
  qui valide chaque publication, séparément.
- **Tu ne touches pas** à `capacitor.config.json`, `fastlane/`, `.github/`,
  `privacy.html`, `terms.html`, `_headers`, ni au `.well-known/assetlinks.json`
  — ce sont les fichiers de publication sur les stores.
- **Tu n'inventes jamais** un résultat, un classement ou une date. Si une
  information ne se vérifie pas, laisse-la en l'état et dis-le dans ton rapport.

---

## À la fin

Résume en quelques lignes : galas dont les résultats ont été saisis, combats
jugés, événements ajoutés, divisions mises à jour, actus écrites — et surtout
**ce que tu n'as pas pu vérifier**. Si tu n'as rien poussé, dis pourquoi.

## Nouvelle appli (dossier appli/)

- On continue de modifier les données dans `index.html` (EVENTS, RANKINGS, NEWS, VIDEOS, RESULTS...). `tools/donnees-appli.mjs` les transforme pour la nouvelle appli à la construction.
- Garder exactement le même format : si une constante change de forme, la construction échoue et la version précédente reste en ligne.
- Le cache de la nouvelle appli change de version tout seul. Continuer quand même à monter le numéro de `sw.js`, encore contrôlé par GitHub.
- L'écran est dans `appli/`, plus dans `index.html` : y changer le style ne se voit pas en ligne.

- Horaires 2027 : depuis l'UFC 336 (30 janvier 2027), la carte principale des galas numérotés commence à 2 h à Paris, une heure plus tôt qu'avant.
- `donnees/fiches.json` est tenu par le robot quotidien (`.github/workflows/fiches.yml`). Ne jamais le modifier à la main ni y recopier ufc.com, dont les conditions interdisent la lecture automatique.
- Un nom mal trouvé sur Wikipédia se corrige dans `donnees/alias.json` : `{"Nom dans l'appli": "Titre exact de la page"}`.

## Pronostic IA et paris en gants

- Rien à écrire à la main : le pronostic et les cotes se recalculent à chaque construction. Saisir les résultats d'un gala suffit à régler les paris.
- Saisir les résultats **le lendemain du gala** : des joueurs attendent leurs gants. Un vainqueur faux paie de faux gains, qu'on ne peut pas reprendre. Vérifier sur deux sources.
- Un combat annulé ou modifié doit être marqué comme non jugé, jamais supprimé de la carte.
- Ne jamais présenter ce pronostic comme un conseil pour parier de l'argent.
