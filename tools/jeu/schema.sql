-- Base D1 des jeux OCTOGONE. Aucune donnée de jeu ici : questions et cartes sont
-- chargées à part, le dépôt étant public.
CREATE TABLE IF NOT EXISTS joueurs(
  id TEXT PRIMARY KEY, pseudo TEXT NOT NULL, cle TEXT NOT NULL UNIQUE, code TEXT NOT NULL,
  g INTEGER NOT NULL DEFAULT 1000 CHECK(g>=0),
  jg TEXT, jn INTEGER NOT NULL DEFAULT 0,
  q TEXT, rj TEXT, vues TEXT NOT NULL DEFAULT '[]',
  pts INTEGER NOT NULL DEFAULT 0, bloque INTEGER NOT NULL DEFAULT 0, cree TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS joueurs_pts ON joueurs(pts DESC);
CREATE TABLE IF NOT EXISTS sessions(
  jeton TEXT PRIMARY KEY, joueur TEXT NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE, fin INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_joueur ON sessions(joueur);
CREATE TABLE IF NOT EXISTS cartes(id TEXT PRIMARY KEY, r TEXT NOT NULL, info TEXT NOT NULL, actif INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS possessions(
  joueur TEXT NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE, carte TEXT NOT NULL REFERENCES cartes(id),
  quand INTEGER NOT NULL, PRIMARY KEY(joueur,carte)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS questions(
  id TEXT PRIMARY KEY, niveau INTEGER NOT NULL, sujet TEXT NOT NULL, libre INTEGER NOT NULL,
  contenu TEXT NOT NULL, actif INTEGER NOT NULL DEFAULT 1);
-- type : quiz ou photo ; compte : 1 = partie classée ou manche payée
CREATE TABLE IF NOT EXISTS parties(
  id TEXT PRIMARY KEY, joueur TEXT NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
  type TEXT NOT NULL, compte INTEGER NOT NULL, jour TEXT NOT NULL, semaine TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0, fini INTEGER NOT NULL DEFAULT 0, debut INTEGER NOT NULL,
  etat TEXT NOT NULL, ver INTEGER NOT NULL DEFAULT 0, tour TEXT);
-- Une seule partie classée et une seule manche payée par jour, garanti par la base
CREATE UNIQUE INDEX IF NOT EXISTS parties_du_jour ON parties(joueur,type,jour) WHERE compte=1;
CREATE INDEX IF NOT EXISTS parties_semaine ON parties(joueur,semaine) WHERE compte=1 AND type='quiz';
CREATE INDEX IF NOT EXISTS parties_jour ON parties(joueur,jour);
CREATE TABLE IF NOT EXISTS scores(
  joueur TEXT NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE, semaine TEXT NOT NULL,
  total INTEGER NOT NULL, PRIMARY KEY(joueur,semaine)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS scores_semaine ON scores(semaine,total DESC);
CREATE TABLE IF NOT EXISTS semaines(lundi TEXT PRIMARY KEY, quand INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS primes(
  joueur TEXT NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE, semaine TEXT NOT NULL,
  place INTEGER NOT NULL, points INTEGER NOT NULL, gants INTEGER NOT NULL, PRIMARY KEY(joueur,semaine)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS essais(cle TEXT PRIMARY KEY, n INTEGER NOT NULL, fin INTEGER NOT NULL);
-- Paris en gants (jamais d'argent). etat : ouvert, gagne, perdu, rendu. Un seul pari par combat, garanti par la base.
CREATE TABLE IF NOT EXISTS paris(
  id TEXT PRIMARY KEY, joueur TEXT NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
  gala TEXT NOT NULL, combat TEXT NOT NULL, a TEXT NOT NULL, b TEXT NOT NULL,
  choix TEXT NOT NULL, issue TEXT NOT NULL DEFAULT '', mise INTEGER NOT NULL CHECK(mise>0), cote INTEGER NOT NULL,
  ferme INTEGER NOT NULL, quand INTEGER NOT NULL, etat TEXT NOT NULL DEFAULT 'ouvert', gain INTEGER NOT NULL DEFAULT 0, solde INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS paris_un ON paris(joueur,gala,combat) WHERE etat<>'retire';
CREATE INDEX IF NOT EXISTS paris_joueur ON paris(joueur,quand DESC);
