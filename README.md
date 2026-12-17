# Spotiroh

**Une plateforme de streaming pour un collectif d'artistes : écouter, découvrir, chanter et jouer ensemble, en direct.**

Spotiroh est une application web installable (PWA) née pour diffuser les sons d'un groupe d'amis. Elle est devenue une vraie plateforme : un flux de recommandation qui apprend de tes réactions, des écoutes partagées en temps réel, un karaoké avec retrait de la voix dans le navigateur, des jeux musicaux multijoueurs et un espace où n'importe quel artiste peut proposer ses sons gratuitement.

🔗 **En ligne : [spotiroh.netlify.app](https://spotiroh.netlify.app)**

![Écrans de Spotiroh : accueil, Flux Continu, Spotiroh IA, Jams & jeux, Karaoké](docs/ecrans.jpg)

## Fonctionnalités

| | |
|---|---|
| **Flux Continu** | Une radio sans fin taillée sur tes réactions : un skip rapide fait pivoter, une écoute complète ou un like garde la veine, une part de découverte réglable. |
| **Spotiroh IA** | Propositions, mixes du jour et « ADN musical » calculés **sur ton appareil** à partir de tes écoutes et de l'analyse audio des sons. Rien ne part chez personne. |
| **Jams** | Écoute en direct à plusieurs avec un code : le DJ choisit, les invités suivent à la seconde près, proposent des sons et discutent. |
| **Jeux de salon** | Blind Test et 4 autres jeux jusqu'à 12 joueurs, sur les sons de la plateforme et ceux que les joueurs écoutent. |
| **Karaoké** | Voix retirée en direct dans le navigateur (Web Audio), paroles synchronisées en grand, mode « à la maison » sur un seul écran ou « en ligne » chacun chez soi avec le micro en WebRTC, votes et classement. |
| **Paroles** | Paroles synchronisées (.lrc), générées automatiquement par transcription quand elles manquent. |
| **Téléchargement MP3** | Chaque son se télécharge en MP3 pour les comptes connectés, avec titre, artiste et pochette intégrés. Les sons M4A ou WAV sont convertis en MP3 directement dans le navigateur (LAME dans un Web Worker). |
| **Proposer** | Les artistes envoient leurs sons gratuitement ; un admin valide avant publication. |
| **Communauté** | Profils d'artistes, abonnements, playlists partagées, badges, notifications push, classements 24 h / 7 j / 30 j, Rewind. |

## Architecture

- **Front** : HTML, CSS et JavaScript sans framework ni étape de build. Service worker pour le hors-ligne et l'installation.
- **Logique pure** isolée et testée dans `js/v4/` : moteur de goût, analyse audio, salons, jeux, karaoké, garde d'écoute, export MP3 (étiquettes ID3).
- **Supabase**
  - Postgres avec Row Level Security sur toutes les tables, fonctions `SECURITY DEFINER` pour les opérations sensibles.
  - Une écoute n'est comptée que par le serveur, après un vrai temps d'écoute mesuré (`validate_listen`), pour que les compteurs ne puissent pas être gonflés depuis le navigateur.
  - Realtime (diffusion et présence) pour les Jams et les salons de jeu, sans écriture en base.
  - Edge Functions (Deno) : notifications push, transcription des paroles, instrumental karaoké.
- **Temps réel** : l'hôte de chaque salon arbitre et diffuse l'état ; les invités recalent leur horloge par aller-retour. Le micro du karaoké en ligne passe en pair-à-pair (WebRTC).
- **Outil local** `tools/karaoke-pc/` : crée des instrumentaux de qualité studio avec [Demucs](https://github.com/facebookresearch/demucs), sur le PC (GPU si disponible), gratuitement.

```
index.html, app.js, app.css, v4.css   l'application
js/v4/                                 logique pure (testée)
sw.js, manifest.webmanifest            PWA
supabase/                              migrations SQL et Edge Functions
tools/karaoke-pc/                      outil Demucs (Python)
tests/                                 tests (node:test)
js/vendor/                             encodeur MP3 LAME (lamejs, LGPL)
audio/, covers/, tracks.json           catalogue de démo
docs/notes/                            notes de version V3 → V5
```

## Lancer en local

L'application marche **sans compte ni base** en mode démo : `config.js` est vide, le catalogue vient de `tracks.json`. Les sons et pochettes de démo sont générés pour ce dépôt.

```bash
npx serve .
# ou
python -m http.server 8000
```

Puis ouvre l'adresse affichée. En mode démo, les Jams et les salons fonctionnent entre plusieurs onglets du même navigateur.

### Brancher ton propre Supabase

1. Copie `config.example.js` dans `config.js` et mets l'URL du projet et la clé **anon** (publique). Ne mets jamais la clé `service_role` côté client.
2. Applique les migrations de `supabase/` dans l'ordre : `v3_migration.sql`, `v4_migration.sql`, `v5_securite.sql`.
   Elles complètent le schéma de base du projet d'origine (profils, sons, likes, playlists), qui n'est pas encore dans ce dépôt.
3. Déploie les fonctions de `supabase/functions/` et ajoute leurs clés dans les secrets du projet (Supabase → Edge Functions → Secrets).

## Tests

```bash
npm test
```

49 tests sur la logique pure : salons, jeux, karaoké, garde d'écoute, moteur de goût, export MP3 (dont un vrai encodage).

## Développé avec l'IA

Ce projet a été conçu et piloté par son auteur, et développé avec l'aide de [Claude Code](https://claude.com/claude-code) : architecture, code, migrations, tests et outillage.

## Licence

Tous droits réservés. Voir le fichier [LICENSE](LICENSE).
