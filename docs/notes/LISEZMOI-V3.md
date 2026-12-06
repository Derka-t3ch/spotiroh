# Spotiroh V3

## Mise en ligne
Glisse le contenu de ce dossier sur Netlify (comme d'habitude). La base Supabase est déjà à jour.

## Première chose à faire : devenir le créateur
Connecte-toi avec ton compte admin (Derka) → Admin → bouton **« Revendiquer »** en haut.
Une seule personne peut être créateur. Ensuite :
- personne ne peut te retirer tes droits ni modifier ton profil ;
- toi seul nommes ou retires les admins ;
- tu restes admin quoi qu'il arrive.

## Nouveautés
- **Distinctions** : couronne Créateur, badge Admin, distinctions spéciales à attribuer (Admin → Membres).
- **Disques** (or, platine, diamant, coup de cœur…) gagnés automatiquement selon écoutes et/ou likes, réglables dans Admin → Distinctions.
- **Profil** : bannière en image, couleur du profil, son épinglé, vitrine de 3 distinctions.
- **Notifications** (cloche) : son validé/refusé, disque gagné, distinction, amis, annonces de l'admin.
- **Notifications push** comme une vraie app (écran verrouillé, même app fermée) : nouveau son qui sort, son validé par un admin, son refusé, disque gagné, distinction reçue, demande d'ami, annonces de l'admin. Chacun les active dans Réglages → Notifications (une invitation s'affiche aussi sur l'accueil). Sur iPhone, il faut d'abord installer Spotiroh sur l'écran d'accueil (iOS 16.4 minimum). La pastille avec le nombre de notifs non lues s'affiche aussi sur l'icône de l'app.
- **Mes stats** pour les créateurs : écoutes par jour, auditeurs, progression vers le prochain disque.
- **Admin → Notifs push** : envoie une notification quand tu veux, à tout le monde, aux artistes, aux admins, aux membres qui ont activé les notifs ou à un membre précis. Modèles rapides, aperçu sur un écran de téléphone, nombre d'abonnés et historique des envois.
- **Spotiroh Rewind** : Admin → Rewind, tu l'allumes et l'éteins quand tu veux.
- **Radio 24h/24** synchronisée pour tout le monde. L'animateur alterne tes annonces ElevenLabs (dossier `radio/`, jamais la même deux fois de suite) et l'annonce des titres par la voix du navigateur. Tu peux aussi importer des annonces depuis Admin → Radio.
  Pour ajouter une annonce au dossier `radio/` : mets le mp3 dedans et ajoute une ligne dans `radio/jingles.json` (`"when": "night"` = seulement entre 22 h et 6 h).
- **Ordinateur** : panneau « En lecture » à droite, raccourcis R (radio) et / (recherche).

- **Top** : affiche le top 15 par défaut, réglable par l'admin (5 à 50, ou tout) directement sur la page Top ou dans Admin → Accueil.

- **Sorties programmées** : en validant un son (ou dans Modifier / Ajouter un son), choisis date et heure. Le son reste caché, un compte à rebours s'affiche sur l'accueil, et à l'heure pile il sort tout seul avec une notif pour tout le monde. Admin → Sons liste les sorties prévues (bouton « Sortir maintenant »).
- **Suivre un artiste** : bouton « Suivre » sur les profils d'artistes, nombre d'abonnés, section « Tes artistes » sur l'accueil, notif spéciale quand un artiste suivi sort un son.
- **Carte story** : sur un son (bouton « Carte story » ou menu ⋯) et dans le Rewind, une image 1080×1920 prête pour Insta, TikTok ou Snap.
- **Hors ligne** : « Télécharger » dans le menu ⋯ d'un son, ou « Hors ligne » sur une playlist ou un album. Retrouve tout dans Mon espace → Hors ligne.
- **Mode DJ** : bouton platines dans le lecteur (ordinateur) ou Réglages → Mode DJ (4, 8 ou 12 s). La fin d'un son et le début du suivant jouent ensemble et se mixent. Pas disponible sur iPhone (Safari bloque le volume des sons).
- **Nouveaux sons** : mis en avant 24 h par défaut (réglable dans Admin → Musique → Page d'accueil).
- **Playlists à plusieurs** : sur ta playlist, « Inviter » des amis et autoriser les invités à ajouter des sons. Elles apparaissent dans « Partagées avec moi ».
- **Chargement rapide** : le catalogue et les pochettes sont gardés sur l'appareil, l'app s'ouvre tout de suite même avec un mauvais réseau.

- **EP** : en créant un album, choisis « Album » ou « EP (plus court) ». L'étiquette EP s'affiche partout.
- **Finitions** : mêmes couleurs Spotiroh, boutons et cartes plus nets, fenêtres en « tiroir » sur mobile avec bouton de fermeture.
- **Panel admin simplifié** : 5 rubriques (À valider, Musique, Membres, Diffusion, Stats) avec des sous-onglets.

- **Recherche façon Spotify** : barre de recherche en haut de l'écran sur ordinateur (touche « / »), page « Parcourir tout » en tuiles, meilleur résultat, titres, artistes et profils, albums et EP, playlists.

- **Distinctions « aura »** : chaque distinction devient une médaille avec sa rareté (Rare, Épique, Légendaire), un reflet animé et un halo. La photo de profil prend une aura de la couleur de la distinction la plus rare mise en vitrine.

- **Top façon « charts »** : pochette TOP 15, podium or/argent/bronze, flèches ▲▼ par rapport à la semaine d'avant (NOUV. pour une entrée), écoutes de la semaine avec barre, total, durée, lecture au survol.
- **3 certifications** redessinées : bleue, or (reflet doré) et holo (irisée, la plus rare).

- **Réordonner ses playlists** : sur téléphone, maintiens un son puis fais-le glisser ; sur ordinateur, clique et fais glisser. L'ordre est enregistré tout de suite (aussi pour les playlists à plusieurs).
- **Ordinateur** : les rangées de cartes (accueil, albums, artistes…) défilent en glissant avec le clic gauche.

- **Discographie** sur le profil : les disques gagnés (or, platine, diamant…) affichés encadrés comme de vrais disques au mur, avec la pochette au centre, le nombre d'écoutes et la date, puis les albums et EP.

## Corrections
- **Profil qui ne s'enregistrait jamais** (vitrine, couleurs, son épinglé, bio) : un conflit dans le formulaire annulait le bouton « Enregistrer ». Corrigé.
- Hors ligne : les sons téléchargés sont servis directement par l'app (fini les blocages sur iPhone), barre de progression pendant le téléchargement, et sans réseau la lecture saute les sons non téléchargés.
- Centre de notifications : « Tout effacer » et suppression une par une.
- Vitrine du profil : on peut tout retirer (avant, 3 distinctions revenaient automatiquement). Numéro d'ordre sur chaque distinction choisie.
- Bannière : bouton « Ajouter / Changer la bannière » directement sur ton profil, enregistré tout de suite.
- Feats : chaque artiste a sa carte (lecteur plein écran et page du son).
- Connexion / inscription sur mobile : le clavier ne cache plus la fenêtre, champs bien visibles.
- Notifications dans l'app : vraie bannière en haut de l'écran (icône, titre, message, toucher pour ouvrir) au lieu d'une bulle qui s'affichait mal avec les textes longs.
- Performance : une écoute ne force plus toute l'app à se recharger chez tout le monde.
- Paroles coupées (lignes longues, fin du texte cachée sur iPhone).
- Lecteur plein écran : le fond devenait noir en descendant vers « À propos de l'artiste ».
- Page profil retravaillée (bannière propre quand on scrolle).
- Aléatoire : « précédent » revient vraiment au son d'avant.

Le fichier `supabase/v3_migration.sql` garde une trace des changements de la base.
