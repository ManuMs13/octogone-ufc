# Serveur des jeux

- `functions/api/jeu/` et `functions/_lib/jeu-*.js` : le serveur (Cloudflare Pages Functions).
- `schema.sql` : la base D1. `jeux.html` et `jeux.js` : la page.
- Liaisons attendues : `JEU_DB` (D1), `JEU_IMAGES` (KV), `JEU_SEL` (secret), `JEU_OUVERT` (`1` pour ouvrir), `JEU_DEBUT` (premier jour de la saison).

Ce dépôt est **public** : les questions, les réponses, la liste des cartes et leurs images n'y sont jamais.
Elles sont chargées directement dans la base et le stockage d'images.

Essais, sans rien installer :

    node tools/construire-cloudflare.mjs
    node --no-warnings tools/jeu/essai-comptes.mjs
    node --no-warnings tools/jeu/essai-parties.mjs
    node --no-warnings tools/jeu/essai-gains.mjs
    node --no-warnings tools/jeu/essai-variete.mjs
    node --no-warnings tools/jeu/essai-roue.mjs
    node --no-warnings tools/jeu/essai-paris.mjs
    node --no-warnings tools/jeu/essai-page.mjs

## Paris en gants

- Pronostic : `tools/modele.mjs`, entraîné à chaque construction sur `donnees/fiches.json`. Son taux de réussite sur les 12 derniers mois est affiché dans l'appli. Sous 52 %, il n'est plus montré.
- Cotes et résultats : `tools/paris.mjs` écrit `/paris.json`. Le serveur relit ce fichier pour chaque pari, le navigateur ne décide de rien.
- Un combat est jugé dès que `RESULTS` contient le vainqueur. La façon de gagner vient de la fiche Wikipédia du vainqueur ; inconnue après 12 jours, la mise est rendue.
- Combat annulé : l'ajouter à la liste des combats non jugés du gala, sinon la mise est rendue 12 jours après la fermeture.
- Jamais d'achat de gants, jamais de gain en argent : sinon ce serait un jeu d'argent réglementé.
