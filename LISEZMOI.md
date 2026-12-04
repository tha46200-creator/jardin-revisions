# Mon jardin de révisions

Application de révisions pour collégiens, gratuite, proposée par l'association Al-Asr.
Aucune donnée collectée : tout reste sur l'appareil. Fonctionne sans Internet une fois installée.

## Contenu
- `docs/` : l'application, publiée gratuitement par GitHub Pages (Settings > Pages > branche `main`, dossier `/docs`).
- `relais-plus-tard/` : facultatif, pas utilisé aujourd'hui. Relais Netlify pour une aide de l'IA intégrée (API Claude payante à l'usage). Voir les commentaires en tête de `aide.mjs`.

## Aide de l'IA (gratuite)
Mode « copier-coller » : sur un cours, l'enfant choisit une aide (comprendre, fiche à trous, questions type brevet, interroge-moi). L'application prépare une demande complète (règles pédagogiques + mission + cours) qu'un parent colle dans son propre compte Claude, avec l'enfant. L'application n'envoie rien.

## Mise à jour
Après chaque modification, changer `VERSION` dans `docs/sw.js`, sinon les téléphones gardent l'ancienne version.

## Licences
Police Poppins : SIL Open Font License 1.1 (voir `docs/LISEZMOI.md`).
