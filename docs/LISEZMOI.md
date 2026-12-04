# Mon jardin de révisions — version 1, lots 1 à 3 (sans IA, sans compte)

Application web installable (PWA), gratuite, proposée par l'association Al-Asr.
Aucune donnée collectée : tout reste sur l'appareil (IndexedDB). Aucun appel réseau.

## Essayer sur l'ordinateur
Ouvrir `index.html` dans Chrome ou Edge (double-clic). L'installation sur téléphone
nécessite une adresse https (GitHub Pages pendant le test, puis /jardin sur le site Al-Asr).

## Organisation
- `index.html` : page unique ; `manifest.webmanifest` + `sw.js` : installation et hors ligne
- `css/app.css` : tout le style. **Thème** = le bloc `:root` en haut du fichier
- `js/moteur.js` : disponibilités en minutes par jour (repos, jours sans travail), l'enfant peut déplacer/réordonner ses séances (conseils sans interdiction), planning des évals (J-7, J-4, J-2, J-1 ; J-10 en plus si difficile), découpage des devoirs en étapes de 20 min (petit exercice, leçon, rédaction, exposé, poésie), 3 séances/jour max, règles du jardin
- `js/stockage.js` : données + photos sur l'appareil, sauvegarde/restauration, matières selon la classe (CM1 → 3e)
- `js/securite.js` : code parent (empreinte PBKDF2, jamais le code en clair), code de secours, sauvegarde chiffrée AES-GCM 256
- `js/dialogue.js` : fenêtres de dialogue intégrées (pas de alert/confirm/prompt)
- `js/agenda.js` : fichier .ics ; `js/photos.js` : recadrage et compression des photos de cours
- `js/jardin-dessin.js` : dessin de l'arbre ; `js/app.js` : écrans

## Écrans principaux
- Accueil : jardin, « Ma mission du jour », bandeau « Je prépare ma semaine ! » du vendredi au dimanche
- Rituel du vendredi (`#/semaine`) : 6 étapes (récupérer, regarder, évaluer, construire, personnaliser, valider)
- Séance : forme du jour (durée adaptée à la fatigue), minuteur, pause guidée (`#/pause`), « Je vérifie mon travail », 3 boutons, mission suivante (`#/suite`)
- Coach « Je n'ai pas envie de commencer » (`#/coach`) : 7 blocages, réponses guidées, défi 2/5/10 min
- Progression (`#/progres`) : mes efforts (4 catégories de points), ce que j'apprends, récompenses
- Bilan du dimanche (`#/bilan`) : privé par défaut, partage au choix ; petit bilan du jour facultatif
- Espace parent (`#/parent`, code) : tableau de bord, demandes de récompenses, reconnaissance, catalogue, profil, disponibilités, durées, agenda, sauvegarde chiffrée
- Brevet blanc (`#/brevet`, `#/examen/…`, classe de 3e) : épreuves, dates, chapitres ; fiche puis test espacé par chapitre, méthode, sujet en temps limité, rappel la veille ; compte à rebours ; chapitres à retravailler
- `js/points.js` : points (jamais retirés, pas de comptage du temps) et récompenses ; `js/coach.js` : réponses du coach

## Mise à jour
Après chaque modification publiée, changer `VERSION` dans `sw.js` (sinon les téléphones gardent l'ancienne version).

## Étape 2 (plus tard)
Chaque devoir/évaluation garde son cours (`cours.texte`, `cours.photos`). Le bouton
« M'aider à comprendre » se branchera dans `blocCours()` de `js/app.js`, via le relais Netlify.

## Licences
Police Poppins : Copyright 2020 The Poppins Project Authors (https://github.com/itfoundry/Poppins),
SIL Open Font License 1.1 (https://openfontlicense.org). Version réduite aux caractères latins.
