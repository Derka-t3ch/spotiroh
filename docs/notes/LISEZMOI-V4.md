# Spotiroh V4

La V4 garde l'ADN de Spotiroh (mêmes couleurs, même app, mêmes comptes) et ajoute :
un moteur audio pro (crossfade, gapless, volume homogène), Spotiroh IA, le Flux Continu,
le Blind Test, un Top refait et un comptage d'écoutes protégé côté serveur.

---

## Mise en ligne, dans l'ordre

### 1. Le site
Glisse le contenu de ce dossier sur Netlify, comme pour la V3. Ne touche pas à `config.js`
(même URL, même clé publique `anon`). Le service worker passe en `spotiroh-v4-1` : les
téléphones qui avaient la V3 basculent tout seuls au prochain chargement.

L'app V4 fonctionne **avant même** la mise à jour du serveur : elle détecte ce qui manque et
se rabat proprement (le Top 24 h / 30 j affiche un message, le champ « genre » reste masqué,
les écoutes sont comptées par l'ancienne méthode, avec les règles anti-abus du navigateur).

### 2. Le serveur (une fois) : `supabase/v4_migration.sql`
**Déjà fait le 4 décembre 2026** sur le projet de production. Pour un autre projet :
Supabase → **SQL Editor** → colle tout le fichier → **Run**.

- Il ne supprime **aucune donnée** et peut être relancé sans risque.
- Il ajoute :
  - les sessions d'écoute validées par le serveur (`start_listen`, `validate_listen`) ;
  - une garde sur l'ancien enregistrement direct, pour que les clients V3 encore en cache ne
    puissent plus gonfler les compteurs ;
  - les classements par période avec tendance (`charts`) ;
  - le rapport admin (`listen_report`) ;
  - les colonnes `tracks.features` (analyse audio) et `tracks.genre`.
- À la fin, il demande à l'API de recharger son schéma : les nouvelles fonctions sont actives
  tout de suite.

### 3. Plus tard (optionnel) : `supabase/v4_lockdown.sql`
Attends 1 à 2 semaines, le temps que plus aucun appareil ne tourne en V3. Lance ensuite ce
fichier : une écoute ne pourra plus être comptée **que** par le serveur, après un vrai temps
d'écoute mesuré par son horloge. Le retour arrière est écrit en commentaire dans le fichier.

### 4. Après la migration
1. **Admin → Analyse audio et genres → « Analyser »**. L'analyse tourne dans ton navigateur,
   un son après l'autre, et enregistre pour chaque son :
   - le volume perçu (LUFS) ;
   - le tempo ;
   - l'énergie ;
   - l'emplacement du refrain.

   Ça sert :
   - au volume homogène ;
   - à l'IA (énergie, ambiances) ;
   - au Flux Continu ;
   - au Blind Test (extrait « Refrain »).

   Sans analyse, tout marche quand même : le volume s'ajuste pendant la lecture et le refrain
   est estimé.
2. Dans le même onglet, renseigne le **genre** de chaque son. Il alimente :
   - les filtres du Top ;
   - les sources du Blind Test ;
   - les mixes de l'IA.
3. Le haut de cet onglet affiche la **Qualité des écoutes** sur 7 jours :
   - les écoutes validées ;
   - le nombre d'auditeurs distincts ;
   - les tentatives filtrées et leur raison.

---

## Points techniques à connaître

- **CORS des fichiers audio.** Le crossfade, la normalisation et l'analyse passent par
  Web Audio, qui exige que les fichiers soient servis avec un en-tête CORS. C'est vérifié :
  - Supabase Storage (bucket public) répond `Access-Control-Allow-Origin: *` ;
  - les sons de démo sont sur le même domaine que le site.

  Si un jour tu héberges des sons ailleurs, il faut que cet hébergeur envoie cet en-tête.
  Sinon, ces sons-là seront sautés.
- **IP des auditeurs non connectés.** Pour l'anti-abus, le serveur reconnaît un auditeur non
  connecté grâce à un hash salé de son IP. L'IP n'est jamais stockée en clair. Il la lit dans
  les en-têtes `cf-connecting-ip`, puis `x-real-ip`, puis `x-forwarded-for`. Sur Supabase
  hébergé, ces en-têtes sont fournis. Pour vérifier après quelques jours, lance dans le SQL
  Editor :

  ```sql
  select left(fp, 3), count(*) from listen_sessions group by 1;
  ```

  Si tu vois surtout `ano` au lieu de `ip:`, les en-têtes ne passent pas. Dans ce cas, les
  invités sont limités globalement (40 écoutes par son et par heure) au lieu de l'être un par un.
- **iPhone / iPad.** Safari bloque le volume des lecteurs audio et coupe Web Audio écran
  verrouillé. Sur iOS, la V4 lit donc en mode direct :
  - pas de crossfade ni de normalisation ;
  - mais l'enchaînement est préchargé et la lecture continue en arrière-plan.

  L'écran Réglages le signale.

---

## Nouveautés

### Lecture et audio
- **Moteur à deux platines** : le son suivant est préchargé, donc l'enchaînement est
  instantané, sans fuite mémoire (une seule paire de lecteurs pour toute la session).
- **Crossfade Pro** : préréglages Coupé / Court 3 s / Doux 6 s / Long 10 s, ou curseur de 0 à
  12 s. Il n'est jamais actif pendant la radio ni le Blind Test.
- **Gapless** : quand le crossfade est coupé, le son suivant démarre pile à la fin. Un album
  lu dans l'ordre s'enchaîne toujours sans fondu, comme sur le disque.
- **Volume homogène** : normalisation LUFS (Doux −16 / Normal −14 / Fort −11) sans écraser la
  dynamique, plus un découpage optionnel des silences.
- **Fondus anti-clic** sur pause, saut et déplacement dans le son.
- **Raccourcis clavier** (la touche `?` affiche la liste) :

  | Touche | Action |
  |---|---|
  | Espace ou K | Lecture / pause |
  | ← → | Reculer / avancer de 5 s |
  | ↑ ↓ | Volume |
  | Maj + ← → | Son précédent / suivant |
  | N / P | Son suivant / précédent |
  | M | Couper le son |
  | L | J'aime |
  | S | Aléatoire |
  | Q | File d'attente |
  | F | Mode Focus |
  | R | Radio |
  | / | Rechercher |

  Les raccourcis sont ignorés quand tu écris dans un champ.
- **Media Session complète** : titre, pochette, lecture/pause, suivant/précédent et position,
  sur l'écran verrouillé, le casque et la montre.
- **Reprise instantanée** : au retour, le dernier son est prêt, à la bonne seconde.
- **File d'attente** :
  - glisser-déposer pour réordonner, retrait d'un son en un geste, annulation possible ;
  - onglet **Historique** : écouté en entier / passé, avec un badge « Comptée » ou
    « Non comptée » et la raison ;
  - effacement de l'historique, avec confirmation.
- **Mode Focus** (touche F) : pochette, spectre animé et commandes en plein écran.
  **Mini-lecteur** flottant (Picture-in-Picture) sur Chrome et Edge.
- **Partage** : lien direct vers un son, copie, ou partage natif sur mobile. « Écouter à
  partir de m:ss » sur la page d'un son.

### Accueil vivant
- Bonjour / Bonsoir avec une ambiance du moment, et une carte « Reprendre où tu t'étais arrêté ».
- Accès rapide au Flux Continu, à Spotiroh IA, au Blind Test (avec ton record) et à la radio
  en direct.
- Propositions de l'IA, mixes du jour, « Ça monte » (sons en hausse).
- Squelettes de chargement : la page ne saute plus.

### Spotiroh IA
- Elle apprend de vrais signaux : écoutes terminées, skips rapides, likes, réécoutes,
  « Pas pour moi ». Tout est calculé **sur l'appareil** : rien ne part sur un serveur.
- Chaque proposition dit **pourquoi**, en une ligne. Exemples :
  - « Dans tes coups de cœur » ;
  - « Ceux qui aiment X l'ont liké aussi » ;
  - « En pleine montée : +40 % cette semaine » ;
  - « Pas écouté depuis 20 jours ».
- **J'adore / Pas pour moi** prennent effet immédiatement et s'annulent d'un geste. « Moins de
  cet artiste » est disponible dans le menu d'un son.
- Réglages : **Découverte** (valeurs sûres ↔ aventure) et **Énergie** (calme ↔ intense, ou auto).
- Mixes générés chaque jour : Mix du moment, Radar Découverte, Valeurs sûres, Retour de flamme.
- Ton « ADN musical » : artistes, ambiances et habitudes d'écoute.

### Flux Continu
- Radio sans fin taillée sur tes réactions :
  - un **skip rapide** fait pivoter ;
  - une **écoute complète** ou un **like** garde la veine ;
  - une découverte est dosée tous les 4 sons.
- Indicateur visible « ∞ Flux » dans le lecteur, avec son état : Pivot, Dans la veine,
  Cap ajusté.
- Commandes pour l'orienter : Plus calme, Plus d'énergie, Plus de découvertes, Valeurs sûres,
  Remise à zéro, Pause / Reprise.
- Le lancer depuis le son en cours ne coupe pas la musique : seule la suite change.

### Blind Test
- Sources : tout Spotiroh, tes likes, tes goûts (IA) ou un genre. Une petite source est
  complétée par le catalogue pour qu'il y ait toujours 4 choix.
- Ce qu'il faut trouver : le titre, l'artiste ou les deux. Réponse en 4 choix (touches 1 à 4)
  ou écrite. L'écriture tolère les fautes et les accents, et donne des points partiels.
- Extrait au début, au refrain ou au hasard. Chrono de 10, 15 ou 20 s, qui ne tourne que
  pendant que le son joue. Partie de 5, 10 ou 15 manches.
- Score (bonus vitesse), série, récap de fin, record, « Rejouer » et « Défier mes amis ».
- Le titre ne fuite nulle part pendant une manche : ni le lecteur, ni l'onglet du navigateur,
  ni l'écran verrouillé, ni le panneau latéral.

### Top refait
- Sons / Artistes / Albums, sur 24 h, 7 jours, 30 jours ou depuis toujours. Vues Classement,
  En hausse et Nouveautés, avec un filtre par genre.
- Pour chaque son :
  - position et mouvement (↑ ↓ = Nouv.) ;
  - % d'évolution et mini-courbe ;
  - badges N°1, En feu, Nouveau, Entrée ;
  - lecture instantanée, ajout à la file, like et menu.
- En mode démo (sans Supabase), le Top se calcule sur les écoutes de l'appareil.

### Écoutes protégées (anti-abus)
- **Seuil** : 30 s pour un son long. Pour un son court, entre 50 % et 75 % de sa durée.
  - un son de 20 s compte à 15 s ;
  - un son de 40 s compte à 20 s.
- **Règles**, appliquées à la fois dans le navigateur et sur le serveur :
  - 10 s minimum entre deux écoutes comptées ;
  - un même son : 3 fois par heure et 8 fois par jour au maximum ;
  - 300 écoutes par jour au maximum.
- **Règles en plus, sur le serveur seulement** :
  - les écoutes en parallèle sont refusées ;
  - 20 lancements par minute au maximum ;
  - pour les invités, un plafond de 40 écoutes par son et par heure (protection contre les
    changements d'IP).
- Le serveur mesure lui-même le temps écoulé : un script qui « valide » trop vite est refusé.
- Les écoutes validées sont stockées à part des lectures et des skips : le Top ne compte
  que les vraies écoutes.

---

## Corrections de bugs de la V3

- **Désynchronisations de lecture.**
  - Barre de progression qui restait coincée après un glisser.
  - Double-clic sur J'aime qui désynchronisait le cœur.
  - Ctrl+L (barre d'adresse) qui likait le son en cours.
- **Fuites.**
  - Écouteurs de notifications qui s'empilaient à chaque ouverture.
  - Affichages de pages abandonnées qui s'appliquaient quand même.
- **Navigation.**
  - Chaque mise à jour d'une page remontait tout en haut.
- **Sécurité.**
  - Liens de notifications et messages du service worker limités au site lui-même
    (plus de redirection vers une adresse extérieure).

---

## Pour les développeurs

- `app.js` est l'app (même architecture que la V3). Les modules V4 sont dans `js/v4/` :
  - `audio-engine.js` : moteur audio ;
  - `audio-analysis.js` : analyse LUFS, tempo et refrain ;
  - `listen-guard.js` : règles d'écoute ;
  - `taste.js` : IA et Flux ;
  - `blindtest-core.js` : Blind Test.
- Tests des parcours critiques (Node 18 ou plus) : `node --test` lancé dans ce dossier (24 tests).
