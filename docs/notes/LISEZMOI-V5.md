# Spotiroh V5 — salons de jeu, Jams, karaoké, paroles automatiques, menu Communauté

## Ce qui change

### Jeux & salons (`#/jeux`)
- **Créer un salon** donne un code de 5 caractères (sans I, O, 0 ni 1 pour éviter les confusions) et un lien `…/#/salon/CODE`.
- **Rejoindre** : taper le code, ou ouvrir le lien. Le bouton « Inviter » ouvre le partage du téléphone (ou copie le lien sur PC).
- Jusqu'à **12 joueurs**. Pas besoin de compte : un invité choisit un pseudo.
- Le **Blind Test solo** reste dans la même page (en bas).

### Blind Test multijoueur
- L'hôte (celui qui a créé le salon) règle la source, ce qu'il faut trouver (titre ou artiste), l'extrait, le chrono et le nombre de manches.
- Chaque manche : tout le monde charge l'extrait, puis il démarre **au même moment** chez tous les joueurs (horloge commune recalée en continu).
- 4 choix, une seule réponse par manche. Points = vitesse + série + **bonus de 25 pts pour le premier qui trouve**.
- La manche se termine dès que tout le monde a répondu (ou à la fin du chrono). À la révélation, on voit qui a choisi quoi.
- Réactions en direct (🔥 😂 😱 👏 💀 🎯) qui s'envolent chez tout le monde.
- Podium et liste des sons de la partie à la fin. L'hôte peut relancer une partie avec les mêmes joueurs.
- **Si l'hôte part**, le joueur arrivé juste après reprend la main et la partie continue.
- On peut naviguer ailleurs dans l'app : une pastille « Salon CODE · Revenir » reste affichée.
- Le son en cours est mis de côté pendant la partie et revient en pause à la fin (comme au Blind Test solo).
- Les extraits joués en salon **ne comptent pas** comme des écoutes dans le Top.

### Jams : écouter ensemble en direct (étape 2)
- **Lancer une Jam** depuis « Jams & jeux » : celui qui la lance est le **DJ**. Il écoute ce qu'il veut, n'importe où dans l'app (Top, playlists, Flux Continu…), et tout le monde l'entend en même temps.
- Les invités rejoignent avec le code ou le lien, puis touchent **« Écouter avec eux »** (le navigateur exige un geste pour lancer le son). Leur son d'avant est mis de côté et revient en pause quand ils quittent la Jam.
- Synchronisation : même son, même seconde. L'écart est vérifié toutes les 2 secondes et recalé au-delà de 0,6 s. Bouton « Resynchroniser » au besoin.
- **Proposer un son** : recherche dans la Jam, ou clic sur n'importe quel son de l'app. Il s'ajoute à la suite du DJ avec « proposé par … ». Si rien ne joue, il démarre tout de suite.
- **Commandes** : par défaut seul le DJ change de son ; un invité peut faire « Pause chez moi ». Le DJ peut cocher « Tout le monde peut changer de son » : lecture, pause et suivant passent alors pour tout le monde.
- **Discussion** en direct (messages de 200 caractères au plus) et réactions emoji. Les arrivées et les ajouts de sons s'affichent dans la discussion.
- Si le DJ part, la personne arrivée juste après devient DJ et reprend la file sans couper la musique.
- Les écoutes des invités comptent normalement dans le Top (source « jam »), avec le même anti-abus que le reste.
- Le code dit le type : une Jam commence par N à Z ou 6 à 9, un salon de jeu par A à M ou 2 à 5. Un seul champ « code » suffit pour rejoindre les deux.

### Nouveaux jeux de salon (étape 3)
L'hôte choisit le jeu dans le salon (ou directement depuis sa carte dans « Jams & jeux »). Même fonctionnement que le Blind Test : manches synchronisées, 4 choix (2 pour « Plus ou moins »), points selon la vitesse, série et bonus du premier, réactions, podium.
- **Complète les paroles** : l'extrait s'arrête net juste avant une phrase ; on voit la phrase d'avant et il faut choisir la suite parmi 4. À la révélation, la phrase est jouée. Utilise les **paroles synchronisées** (voir plus bas) : un son sans paroles synchronisées n'est jamais tiré.
- **Pochette floue** : la pochette est très floue puis se dévoile au fil du chrono. Une pochette d'album partagée par plusieurs sons ne sert qu'une fois par partie, et jamais comme leurre du même son. Pas d'extrait : la musique de chacun continue.
- **Plus ou moins** : deux sons face à face, lequel a le plus d'écoutes sur Spotiroh ? Les écoutes s'affichent à la révélation. Pas d'extrait.
- **Qui écoute ça ?** : un son tiré des écoutes d'un joueur passe, les autres devinent à qui il appartient. Le joueur concerné ne répond pas pendant sa manche (« C'est ton son ! »). Il faut **au moins 2 joueurs qui partagent**.
  - Partage **jamais activé par défaut** : chaque joueur coche « Partager mes sons les plus écoutés » dans le salon. Le choix est retenu sur l'appareil, et le partage s'arrête dès que le salon passe à un autre jeu.
  - Ce qui est partagé : les 20 sons les plus écoutés sur cet appareil (écoutes complètes et likes), seulement avec les joueurs du salon, le temps de la partie. Rien n'est enregistré.
- Chrono par jeu : 20 à 30 s pour les paroles, 8 à 15 s pour « Plus ou moins », 10 à 20 s sinon. La source (tout, genre, likes, playlist) s'applique à tous les jeux sauf « Qui écoute ça ? ».

### Paroles automatiques (étape 3)
- **Sur un son** (Paroles → Modifier, admins) : bouton **« Générer avec l'IA »**. Le son est envoyé au service de transcription (Whisper large via Groq, ou OpenAI) ; au bout de 10 à 60 s, les paroles arrivent **avec leurs temps** dans le champ. Rien n'est enregistré avant que tu cliques sur « Enregistrer sans synchro » (le bouton garde les temps : elles restent synchronisées). « Synchroniser avec le son » reste possible pour recaler à la main.
- **En lot** (Admin → Audio → « Paroles automatiques ») : génère et enregistre directement les paroles de tous les sons qui n'en ont pas, un par un (pause automatique si la limite du service est atteinte). Chaque son traité apparaît avec un lien pour le relire.
- La transcription est **souvent bonne mais pas parfaite**, surtout sur du rap rapide, les mots d'argot ou les passages avec beaucoup d'effets : relis avant de compter dessus. Les phrases typiques inventées par Whisper sur la musique sans voix (« Sous-titres réalisés par… », boucles répétées) sont retirées automatiquement, et une pause instrumentale de plus de 6 s laisse une ligne vide.
- Sécurité : la fonction serveur `lyrics-ai` n'accepte que les **admins connectés**, ne lit que les fichiers audio de Spotiroh (stockage du projet ou site), et **n'écrit rien** en base. C'est l'app, avec tes droits d'admin, qui enregistre les paroles.

#### Mettre la clé du service (une seule fois, à faire toi-même)
Sans clé, le bouton répond « Il manque la clé du service de transcription ».
1. Crée un compte sur **console.groq.com** (gratuit pour démarrer), puis **API Keys → Create API Key**. Copie la clé (elle commence par `gsk_`). Elle ne s'affiche qu'une fois.
   - Avec OpenAI à la place : platform.openai.com → API keys (clé en `sk-…`, payant à la minute).
2. Dans **Supabase** → ton projet Spotiroh → **Edge Functions** → **Secrets** (ou Project Settings → Edge Functions), ajoute :
   - Nom : `TRANSCRIBE_API_KEY`
   - Valeur : la clé copiée
3. Enregistre. Pas besoin de redéployer : la fonction lit la clé à chaque appel.
4. (Facultatif) `TRANSCRIBE_PROVIDER` = `groq` ou `openai` si tu veux forcer le service ; sinon il est deviné d'après la clé.

Ne mets jamais cette clé dans `config.js` ni ailleurs dans le site : elle doit rester dans les secrets Supabase.

### Menu rangé : Communauté (PC et mobile)
- **PC**, barre de gauche :
  - **Écouter** : Spotiroh IA, Flux Continu, Top
  - **Communauté** : Jams & jeux, Amis
  - **Moi** : Mon espace, Proposer, Mes stats, Rewind, Admin, Réglages
- **Mobile**, barre du bas : Accueil · Flux · **Communauté** · Top · Moi. L'onglet Communauté porte la pastille des demandes d'amis.
- La page **Jams & jeux** a été refaite :
  - en haut, les deux grandes actions (Lancer une Jam, Créer un salon de jeu) et le champ « Un ami t'a donné un code ? » ;
  - puis les 5 jeux, chacun avec sa couleur : un clic ouvre le salon directement sur ce jeu ;
  - en bas, Blind Test solo (avec ton record) et Amis.
  - Sur mobile, tout passe en une colonne et les jeux deviennent des lignes compactes.

### La radio est remplacée par le Flux Continu
- L'entrée Radio a disparu des menus, de l'accueil, de l'admin (onglet Diffusion) et des raccourcis clavier (R).
- Un ancien lien `#/radio` ouvre maintenant le **Flux Continu**.
- Le modèle de notification « radio » devient « 🎧 Jam ce soir », qui pointe vers Jams & jeux.

### Spotiroh IA sur mobile
- La boule animée est maintenant centrée et plus grande, avec un cœur lumineux qui pulse.
- Le texte est centré et les boutons prennent toute la largeur, l'un sous l'autre.

### Lecteur plein écran : finition
- Plus de bande noire en haut : la pochette floue remplit tout l'écran, jusque sous l'encoche.
- La barre du téléphone (thème) prend la couleur de la pochette quand le lecteur est ouvert.
- L'en-tête « En lecture » reste transparent, et ne devient givré qu'au moment où on fait défiler le lecteur (paroles, file d'attente).
- Paroles : la ligne en cours n'a plus de halo blanc flou (il dessinait une lueur en rectangle). Elle est simplement en blanc net, et les autres lignes sont plus pâles.

### Karaoké (`#/karaoke`)
Dans Communauté, une nouvelle carte **Karaoké**, aussi dans le menu PC. On chante sur n'importe quel son de Spotiroh : la voix du chanteur est retirée, il ne reste que la musique, et les paroles défilent en grand. La ligne en cours se colore au fil du chant, et un décompte annonce la reprise après un passage instrumental.

**Comment la voix est retirée**
- **Sur tous les sons, tout de suite et gratuitement** : la voix est effacée en direct dans le navigateur. Elle est au centre du mix, donc on soustrait la gauche et la droite, puis on remet les basses et la grosse caisse d'origine. La qualité est correcte, mais il peut rester un peu d'écho de voix, surtout sur les chœurs ou les effets stéréo.
- Un réglage **« Voix guide »** (0 à 100 %) laisse revenir un peu la vraie voix, pour s'aider.
- **Instrumentaux de qualité, gratuits (admins)** : l'outil **`spotiroh-karaoke-pc`** crée sur ton PC une vraie version sans voix avec Demucs (logiciel libre). Ensuite, sur le site, l'onglet « À la maison » du Karaoké a une carte « Instrumentaux » : « Importer des instrumentaux » envoie les fichiers. La version est enregistrée une fois pour toutes et utilisée par tout le monde ; le son porte alors l'étiquette « IA ».

**À la maison** (soirée sur un seul écran, ambiance libre)
- Ajoute des sons à la file, avec le nom de qui chante si tu veux. Tu peux ensuite réordonner ou retirer des sons.
- « Lancer la soirée » démarre le premier son. À la fin d'un son, le suivant part tout seul au bout de 10 s, ou tout de suite avec le bouton.
- Le bouton **Plein écran** affiche les paroles en très grand, idéal sur une télé. « Applaudir » fait pleuvoir des 👏.

**En ligne** (chacun chez soi, à tour de rôle)
- « Créer un karaoké en ligne » donne un code (il commence par L ou M) et un lien `…/#/karaoke/CODE`. Le champ « Un ami t'a donné un code ? » marche pour les Jams, les salons et les karaokés.
- Chacun s'inscrit sur un ou plusieurs sons, 3 au plus en attente. La file passe **à tour de rôle** : un son par personne et par tour.
- Quand c'est ton tour, autorise le micro. Ta voix et la musique sont mélangées puis envoyées en direct aux autres, par une connexion directe entre navigateurs (WebRTC). Chez tous les autres, les paroles défilent calées sur toi.
- **Mets un casque ou des écouteurs** pour chanter : sinon le micro reprend aussi la musique.
- **Votes (réglable par l'hôte)** :
  - si les votes sont activés, les autres notent chaque prestation de 1 à 5 étoiles en 20 s. Chaque étoile de moyenne vaut 20 points, et un classement de la soirée se fait ;
  - si les votes sont désactivés, c'est l'ambiance libre : chacun chante, on applaudit, sans points.
- L'hôte peut passer un chanteur. Si le son du chanteur n'arrive pas chez un joueur (réseau d'entreprise, certains réseaux mobiles), ce joueur peut écouter la musique seule, calée sur le chanteur.

#### Créer les instrumentaux sur ton PC (gratuit)
1. Ouvre le dossier `spotiroh-karaoke-pc` et double-clique sur **« Créer les instrumentaux.bat »**. La première fois, il installe Demucs (plusieurs minutes, environ 3 Go avec une carte graphique NVIDIA).
2. Choisis les sons par leur numéro, ou tape `tout`. Avec ta carte graphique, compte quelques secondes à une minute par son ; sans carte graphique, quelques minutes.
3. Le dossier `instrumentaux` s'ouvre à la fin. Sur le site, connecté en admin : *Karaoké → À la maison → Importer des instrumentaux*, puis sélectionne les fichiers `.mp3` (leur nom est l'identifiant du son : ne les renomme pas).

L'ancienne piste payante (Replicate, fonction `karaoke-ai`) reste installée côté serveur mais le bouton n'est plus affiché.

### Télécharger un son en MP3 (17 décembre 2026)
- Sur la page d'un son : bouton **MP3** à côté de « Flux depuis ce son ». Aussi dans le menu « … » de chaque son : **Télécharger le MP3**.
- Réservé aux comptes connectés : sans compte, le bouton ouvre la connexion. Tous les sons publiés sont téléchargeables.
- Le fichier s'appelle « Artiste - Titre.mp3 » et contient le titre, l'artiste, l'album « Spotiroh », l'année et la pochette.
- Les sons déjà en MP3 partent tout de suite. Les M4A et WAV sont convertis en MP3 192 kbit/s dans le navigateur (environ 15 s pour un son de 3 min 30 sur PC, plus sur un téléphone), avec une barre d'avancement.
- Sur iPhone et iPad, un bouton « Enregistrer » ouvre la feuille de partage (Enregistrer dans Fichiers).
- Un son gardé hors ligne se télécharge en MP3 même sans réseau.
- Limite : c'est un contrôle de l'application. Les fichiers restent dans le stockage public, comme pour la lecture ; quelqu'un de technique peut toujours récupérer un son qu'il écoute.

## Côté serveur
**Sécurité (6 décembre 2026)** : la migration `supabase/v5_securite.sql` est appliquée. Une écoute ne peut plus être comptée que par le serveur (`validate_listen`), c'est l'ancien `v4_lockdown.sql`, appliqué puisque plus aucun client V3 ne tourne depuis le 4 décembre. Les fonctions de déclencheur ne sont plus appelables depuis l'API, et les fonctions admin, Rewind et statistiques d'artiste sont réservées aux comptes connectés (elles vérifiaient déjà les droits). Le retour arrière est en bas du fichier.

Rien à installer pour les salons : ils passent par **Supabase Realtime** (diffusion et présence), sans table ni écriture en base. Vérifié sur le projet le 5 décembre 2026 : deux connexions anonymes se voient et s'échangent des messages.

Karaoké : la fonction serveur **`karaoke-ai`** est déployée (5 décembre 2026 ; un appel sans connexion est refusé). Elle est réservée aux admins et ne fait rien tant que `REPLICATE_API_TOKEN` n'est pas ajouté. Elle enregistre la version sans voix dans le stockage (`music/karaoke/<id>.mp3`) et la note dans `site_settings` (clé `karaoke`). Aucune migration n'est nécessaire. Code source : `supabase/functions/karaoke-ai/index.ts`.

Paroles automatiques : la fonction serveur **`lyrics-ai`** est déjà déployée sur le projet (5 décembre 2026, appel sans connexion refusé). Il ne reste que la clé à ajouter (voir plus haut). Code source : `supabase/functions/lyrics-ai/index.ts`.

En mode démo (sans `config.js`), les salons fonctionnent entre les onglets d'un même navigateur, pratique pour tester.

## Pour les développeurs
- Logique pure : `js/v4/rooms-core.js` (code de salon, choix de l'hôte, horloge, partie, classement), testée dans `tests/rooms.test.mjs`.
- L'hôte arbitre : il tire les manches, reçoit les réponses (`ans`), calcule les points et diffuse l'état (`state`, numéroté). Les invités recalent leur horloge par aller-retour (`ping`/`pong`).
- Jams : le DJ diffuse `{son, position, heure, pause, suite}` à chaque changement et toutes les 3 s ; les invités envoient `sug` (proposition), `cmd` (commande si ouvertes) et `chat`.
- Jeux de salon (étape 3) : logique pure dans `js/v4/party-games.js` (manches des 4 jeux, sons partagés, transcription → .lrc), testée dans `tests/party.test.mjs`. Chaque manche porte son `kind` et son extrait `audio {id, start, stop}` ; « Qui écoute ça ? » marque le joueur concerné dans `skip`. Les sons partagés voyagent dans la présence du salon (`taste`, 20 ids au plus).
- Service worker : cache `spotiroh-v5-9`.
- Karaoké : la logique pure est dans `js/v4/karaoke-core.js` (file à tour de rôle, votes, classement, ligne de paroles en cours, décompte, retard du micro), testée dans `tests/karaoke.test.mjs`.
  - Le salon karaoké réutilise la mécanique des salons : l'hôte arbitre et diffuse l'état (`lobby`, `sing`, `vote`, `score`).
  - Les messages propres au karaoké sont `kq` (inscription), `kx` (retrait), `kend` (fin), `kv` (vote), `kpos` (position du chanteur) et `rtc` (mise en relation WebRTC, serveurs STUN publics de Google, pas de serveur relais TURN).
- Téléchargement MP3 : logique pure dans `js/v4/mp3-export.js` (reconnaître un MP3, retirer les anciennes étiquettes, écrire l'étiquette ID3v2.3 avec la pochette, nommer le fichier), testée dans `tests/mp3-export.test.mjs`. L'encodage tourne dans `js/v4/mp3-worker.js` avec LAME (`js/vendor/lame.min.js`, lamejs 1.2.1, LGPL, non modifié, chargé seulement à la conversion).
- Tests : `node --test tests/*.test.mjs` (49 tests).
