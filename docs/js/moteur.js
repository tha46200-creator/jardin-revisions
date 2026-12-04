/* Le moteur : planning des révisions et des devoirs, règles du jardin.
   Fonctions « pures » qui modifient l'objet etat ; aucune dépendance à l'écran. */
(function (global) {
  "use strict";
  const O = global.Outils;

  // ---------- Les types de séance de révision et leur méthode ----------
  const METHODES = {
    debut: {
      titre: "Démarrer tôt",
      court: "Première lecture du cours",
      etapes: [
        "Lis le cours en entier, tranquillement, sans chercher à tout retenir.",
        "Repère ce qui te paraît difficile et entoure-le.",
        "Écris 2 ou 3 questions sur ce que tu ne comprends pas encore.",
      ],
    },
    fiche: {
      titre: "Comprendre et faire ta fiche",
      court: "Comprendre et faire ta fiche",
      etapes: [
        "Relis le cours en entier.",
        "Surligne l'essentiel : définitions, dates, formules, mots clés.",
        "Fais une fiche d'une page maximum, avec tes propres mots.",
        "Écris 3 questions que le prof pourrait poser.",
      ],
    },
    tester: {
      titre: "Se tester sans regarder",
      court: "Se tester sans regarder",
      etapes: [
        "Cache le cours et ta fiche.",
        "Réponds à tes 3 questions, ou récite la fiche à voix haute ou par écrit.",
        "Vérifie avec la fiche et entoure ce qui manquait.",
        "Relis seulement ce qui manquait.",
      ],
    },
    exercices: {
      titre: "S'entraîner",
      court: "S'entraîner",
      etapes: [
        "Refais 2 ou 3 exercices du cahier sans regarder la correction.",
        "Pas d'exercices dans cette matière ? Explique la leçon à voix haute comme si tu étais le prof.",
        "Corrige-toi avec le cours.",
        "Note l'erreur que tu ne veux plus refaire.",
      ],
    },
    rappel: {
      titre: "Rappel de la veille",
      court: "Rappel rapide",
      etapes: [
        "Relis ta fiche une seule fois.",
        "Cache-la et récite les points clés.",
        "Prépare tes affaires, puis dors bien : le sommeil fixe ce que tu as appris.",
      ],
    },
    express: {
      titre: "Révision express",
      court: "Révision express",
      etapes: [
        "Relis le cours en surlignant l'essentiel.",
        "Cache-le et récite les points clés.",
        "Relis ce qui manquait, puis dors bien.",
      ],
    },
    revoir: {
      titre: "Revoir ce qui bloque",
      court: "Revoir ce qui bloque",
      etapes: [
        "Reprends le point qui t'a posé problème la dernière fois.",
        "Cherche un exemple dans le cours ou dans le livre.",
        "Réessaie sans regarder.",
        "Si ça bloque encore, note ta question pour la poser au prof.",
      ],
    },
  };


  // ---------- Devoirs : types de travail et découpage ----------
  // etapes : [jours avant la date de rendu, titre, conseils]
  // duree : durée totale proposée par défaut (minutes), modifiable par l'enfant
  const DEVOIRS = {
    exercice: { nom: "Exercice", duree: 20, dureeE: 10, aide: "Une séance, 2 jours avant le rendu.", etapes: [
      [2, "Faire l'exercice", ["Relis la consigne et souligne ce qu'on te demande.", "Fais le travail (au brouillon si besoin).", "Vérifie, puis range-le dans ton sac."]],
    ] },
    lecture: { nom: "Lecture", duree: 20, dureeE: 20, aide: "Lire un peu chaque jour plutôt que tout la veille.", etapes: [
      [3, "Lire (début)", ["Installe-toi au calme.", "Lis la première partie.", "Note en une phrase ce qui s'est passé."]],
      [1, "Lire (fin)", ["Relis ta phrase de la dernière fois.", "Lis la suite.", "Note les mots ou passages que tu n'as pas compris."]],
    ] },
    memorisation: { nom: "Leçon à apprendre", duree: 45, dureeE: 30, aide: "3 séances : comprendre, apprendre, réciter.", etapes: [
      [3, "Lire et comprendre la leçon", ["Lis la leçon en entier.", "Surligne ce qu'il faut savoir par cœur.", "Cherche le sens des mots que tu ne connais pas."]],
      [2, "Apprendre sans regarder", ["Apprends un paragraphe à la fois.", "Cache-le et redis-le avec tes mots.", "Passe au suivant seulement quand c'est su."]],
      [1, "Réciter", ["Récite toute la leçon sans regarder.", "Revois seulement ce que tu as oublié."]],
    ] },
    poesie: { nom: "Poésie ou récitation", duree: 60, dureeE: 50, aide: "Un morceau par jour, puis tout réciter.", etapes: [
      [5, "Apprendre le début", ["Lis le texte en entier à voix haute et cherche son sens.", "Apprends les premiers vers (ou la 1re strophe) en les répétant."]],
      [4, "Apprendre la suite", ["Récite le début sans regarder.", "Apprends le morceau suivant."]],
      [3, "Apprendre la fin", ["Récite tout ce que tu sais déjà.", "Apprends la fin."]],
      [2, "Tout réciter sans regarder", ["Récite le texte entier, caché.", "Revois seulement les vers oubliés."]],
      [1, "Réciter la veille", ["Récite une fois à quelqu'un.", "Dors bien : le sommeil fixe la mémoire."]],
    ] },
    redaction: { nom: "Rédaction", duree: 90, dureeE: 40, cycles: "pc", aide: "4 séances : idées, brouillon, recopier, relire.", etapes: [
      [7, "Trouver des idées", ["Relis le sujet et souligne les mots importants.", "Note toutes tes idées en vrac, sans trier.", "Garde les 3 ou 4 meilleures."]],
      [5, "Faire le plan et le brouillon", ["Range tes idées : introduction, développement, conclusion.", "Écris ton brouillon sans chercher la perfection."]],
      [3, "Améliorer et recopier", ["Relis ton brouillon à voix haute.", "Corrige les phrases qui sonnent mal.", "Recopie au propre."]],
      [1, "Relire l'orthographe", ["Relis une phrase à la fois : accords, conjugaisons, ponctuation.", "Vérifie la présentation."]],
    ] },
    revision: { nom: "Révision", duree: 40, dureeE: 20, aide: "Deux séances espacées : relire, puis se tester.", etapes: [
      [3, "Relire et faire une fiche", ["Relis le cours.", "Fais une fiche courte avec l'essentiel."]],
      [1, "Se tester", ["Cache la fiche et récite.", "Vérifie et revois ce qui manquait."]],
    ] },
    recherche: { nom: "Recherche, exposé ou projet", duree: 150, dureeE: 60, aide: "6 séances, étalées sur 2 semaines si possible.", etapes: [
      [14, "Chercher les informations", ["Note le sujet et ce que le prof attend.", "Cherche dans 2 ou 3 sources sérieuses (manuel, livres, sites fiables).", "Note l'essentiel avec tes mots, et d'où ça vient."]],
      [11, "Trier et faire le plan", ["Relis tes notes et garde l'essentiel.", "Fais un plan en 2 ou 3 parties."]],
      [8, "Rédiger", ["Écris chaque partie avec tes mots.", "Prépare une phrase pour commencer et une pour finir."]],
      [5, "Préparer le support", ["Fais l'affiche, les diapos ou tes fiches.", "Peu de texte : des mots clés et des images."]],
      [3, "S'entraîner", ["Présente à voix haute et chronomètre-toi.", "Repère les passages où tu hésites et retravaille-les."]],
      [1, "Dernière vérification", ["Relis ou répète une dernière fois.", "Prépare ton matériel pour demain."]],
    ] },
    dictee: { nom: "Mots de dictée", duree: 40, dureeE: 40, cycles: "ep", aide: "Un peu chaque jour : lire, écrire, se tester.", etapes: [
      [4, "Lire et observer les mots", ["Lis chaque mot à voix haute.", "Entoure les lettres difficiles.", "Épelle chaque mot les yeux fermés."]],
      [3, "Écrire les mots", ["Cache un mot, écris-le, puis vérifie avec le modèle.", "Recommence ceux qui sont faux."]],
      [2, "Petite dictée", ["Demande à quelqu'un de te dicter les mots.", "Corrige avec le modèle et recopie 3 fois les mots ratés."]],
      [1, "Dernière dictée", ["Fais une dernière dictée des mots.", "Revois seulement ceux qui sont encore difficiles."]],
    ] },
    tables: { nom: "Tables de multiplication", duree: 40, dureeE: 40, cycles: "ep", aide: "Quelques minutes chaque jour : c'est le secret.", etapes: [
      [4, "Lire et réciter la table", ["Lis la table à voix haute 2 fois.", "Récite-la dans l'ordre en cachant les résultats."]],
      [3, "La table dans le désordre", ["Demande à quelqu'un de te poser les calculs dans le désordre.", "Note les calculs difficiles."]],
      [2, "Les calculs difficiles", ["Revois les calculs que tu as notés.", "Trouve une astuce pour t'en souvenir."]],
      [1, "Le grand défi", ["Récite toute la table dans le désordre.", "Bravo, tu la connais !"]],
    ] },
    autre: { nom: "Autre", duree: 20, dureeE: 10, aide: "Une séance, 2 jours avant le rendu.", etapes: [
      [2, "Faire le travail", ["Relis la consigne.", "Fais le travail.", "Vérifie et range-le dans ton sac."]],
    ] },
  };
  // Durée proposée par défaut selon la classe (plus courte en CE)
  function dureeDevoir(etat, genre) {
    const m = DEVOIRS[genre] || DEVOIRS.exercice;
    return O.cycle(etat.profil && etat.profil.classe) === "e" ? (m.dureeE || m.duree) : m.duree;
  }
  // Types de devoirs proposés pour la classe
  function devoirsPour(etat) {
    const c = O.cycle(etat.profil && etat.profil.classe);
    const liste = Object.keys(DEVOIRS).filter((k) => (DEVOIRS[k].cycles || "epc").includes(c));
    if (c === "c") return liste;
    const enPremier = ["memorisation", "dictee", "tables", "poesie", "lecture", "exercice"];
    return [...enPremier.filter((k) => liste.includes(k)), ...liste.filter((k) => !enPremier.includes(k))];
  }
  // Anciens noms (première version de l'application)
  const ANCIENS_GENRES = { petit: "exercice", lecon: "memorisation", expose: "recherche" };
  const DUREES_POSSIBLES = [10, 15, 20, 30, 45, 60, 90, 120, 150, 180];

  // ---------- Disponibilités ----------
  // etat.dispo.jours : minutes de travail possibles, du dimanche (0) au samedi (6). 0 = repos.
  function capacite(etat, date) {
    const dispo = etat.dispo;
    if (!dispo) return 60;
    if ((dispo.exceptions || []).includes(date)) return 0;
    const v = dispo.jours[O.versDate(date).getDay()];
    return v == null ? 60 : v;
  }
  function seancesPrevuesLe(etat, date) {
    return etat.seances.filter((s) => s.statut === "prevue" && s.date === date);
  }
  function charge(etat, date, sauf) {
    return seancesPrevuesLe(etat, date).filter((s) => s !== sauf).reduce((t, s) => t + (s.duree || 20), 0);
  }
  const cleDe = (s) => s.evalId || s.devoirId;
  const dureeRevision = (etat) => (etat.reglages && etat.reglages.dureeRevision) || 20;

  // Trouve un jour pour une séance de `duree` minutes liée à `cle` (une éval ou un devoir).
  // sens "avant" : la date voulue, puis les jours d'avant, puis ceux d'après.
  // sens "apres" : la date voulue, puis les jours d'après, puis ceux d'avant.
  function trouverJour(etat, cle, voulue, min, max, sens, duree) {
    duree = duree || 20;
    if (O.ecart(min, max) < 0) return null;
    if (O.ecart(voulue, min) > 0) voulue = min;
    if (O.ecart(max, voulue) > 0) voulue = max;
    const avant = [], apres = [];
    for (let d = O.ajouterJours(voulue, -1); O.ecart(min, d) >= 0; d = O.ajouterJours(d, -1)) avant.push(d);
    for (let d = O.ajouterJours(voulue, 1); O.ecart(d, max) >= 0; d = O.ajouterJours(d, 1)) apres.push(d);
    const ordre = [voulue, ...(sens === "apres" ? apres.concat(avant) : avant.concat(apres))];
    const tient = (d) => capacite(etat, d) > 0 && charge(etat, d) + duree <= capacite(etat, d);
    // 1) un jour où ça tient, sans autre séance pour la même chose
    for (const d of ordre) if (tient(d) && !seancesPrevuesLe(etat, d).some((s) => cleDe(s) === cle)) return d;
    // 2) un jour où ça tient
    for (const d of ordre) if (tient(d)) return d;
    // 3) rien ne tient : le jour travaillé le moins chargé (jamais un jour de repos si on peut l'éviter)
    const travailles = ordre.filter((d) => capacite(etat, d) > 0);
    if (travailles.length) return travailles.reduce((m, d) => (charge(etat, d) - capacite(etat, d) < charge(etat, m) - capacite(etat, m) ? d : m));
    return voulue;
  }

  // ---------- Évaluations ----------
  // Décide les types et les écarts (en jours avant l'éval) des séances.
  function plan(niveau, joursDispo, dejaFaites) {
    const complet = niveau === "difficile"
      ? [[10, "debut"], [7, "fiche"], [4, "tester"], [2, "exercices"], [1, "rappel"]]
      : [[7, "fiche"], [4, "tester"], [2, "exercices"], [1, "rappel"]];
    const reste = complet.slice(Math.min(dejaFaites || 0, complet.length));
    if (!reste.length || joursDispo <= 0) return [];
    if (reste.every(([e]) => e <= joursDispo)) return reste;
    // On resserre : au plus une séance par jour restant.
    const n = Math.min(reste.length, joursDispo);
    const RESSERRES = { 1: ["express"], 2: ["fiche", "rappel"], 3: ["fiche", "tester", "rappel"], 4: ["fiche", "tester", "exercices", "rappel"] };
    const types = (n === reste.length || dejaFaites > 0) ? reste.slice(-n).map((x) => x[1]) : RESSERRES[n];
    const res = [];
    for (let i = 0; i < n; i++) res.push([n === 1 ? 1 : Math.round(joursDispo - i * (joursDispo - 1) / (n - 1)), types[i]]);
    return res;
  }

  function planifier(etat, ev, aujourdhui) {
    aujourdhui = aujourdhui || O.aujourdhui();
    etat.seances = etat.seances.filter((s) => !(s.evalId === ev.id && s.statut === "prevue"));
    const dejaFaites = etat.seances.filter((s) => s.evalId === ev.id && s.origine === "plan").length;
    const joursDispo = O.ecart(aujourdhui, ev.date);
    const veille = O.ajouterJours(ev.date, -1);
    const duree = dureeRevision(etat);
    const crees = [];
    for (const [ecartJ, type] of plan(ev.niveau, joursDispo, dejaFaites)) {
      const date = trouverJour(etat, ev.id, O.ajouterJours(ev.date, -ecartJ), aujourdhui, veille, "avant", duree);
      if (!date) continue;
      const s = { id: O.id(), evalId: ev.id, date, type, duree, statut: "prevue", origine: "plan", deplacements: 0 };
      etat.seances.push(s); crees.push(s);
    }
    remettreDansLOrdre(crees, ["type"]);
    trierSeances(etat);
    return crees;
  }

  // ---------- Devoirs ----------
  // Quand une séance a dû être avancée, les étapes peuvent se retrouver dans le désordre :
  // on garde les jours trouvés, mais on remet les contenus dans l'ordre logique.
  function remettreDansLOrdre(crees, champs) {
    const contenus = crees.map((s) => { const c = {}; for (const k of champs) c[k] = s[k]; return c; });
    const dates = crees.map((s) => s.date).sort();
    crees.forEach((s, i) => { s.date = dates[i]; Object.assign(s, contenus[i]); });
  }

  function arrondi5(n) { return Math.max(10, Math.round(n / 5) * 5); }

  // Découpe un devoir en séances, entre aujourd'hui et la veille du rendu.
  function planifierDevoir(etat, d, aujourdhui) {
    aujourdhui = aujourdhui || O.aujourdhui();
    etat.seances = etat.seances.filter((s) => !(s.devoirId === d.id && s.statut === "prevue"));
    if (d.fait) return [];
    const modele = DEVOIRS[d.genre] || DEVOIRS.exercice;
    const total = d.duree || dureeDevoir(etat, d.genre);
    const maxSeance = (etat.reglages && etat.reglages.dureeMaxSeance) || 30;
    // Étapes du modèle ; un travail d'une seule étape trop long est coupé en parties.
    let etapes = modele.etapes.map((e) => e.slice());
    if (etapes.length === 1 && total > maxSeance) {
      const n = Math.ceil(total / maxSeance);
      const [, titre, conseils] = etapes[0];
      etapes = [];
      for (let i = 0; i < n; i++) etapes.push([n - i + 1, `${titre} (partie ${i + 1}/${n})`, i === 0 ? conseils : ["Reprends là où tu en étais.", ...conseils.slice(1)]]);
    }
    // Difficile : on commence un jour plus tôt.
    if (d.difficulte === "difficile") etapes = etapes.map(([e, t, c]) => [e + 1, t, c]);
    const dejaFaites = etat.seances.filter((s) => s.devoirId === d.id && s.origine === "plan").length;
    const reste = etapes.slice(Math.min(dejaFaites, etapes.length));
    const joursDispo = O.ecart(aujourdhui, d.pour);
    if (!reste.length || joursDispo <= 0) return [];
    const dureeEtape = arrondi5(total / etapes.length);
    let morceaux; // [écart, titre, conseils, durée]
    if (reste.every(([e]) => e <= joursDispo)) morceaux = reste.map(([e, t, c]) => [e, t, c, dureeEtape]);
    else {
      // Pas assez de jours : on regroupe des étapes (une séance par jour au plus).
      const n = Math.min(reste.length, joursDispo);
      morceaux = [];
      for (let i = 0; i < n; i++) {
        const g = reste.slice(Math.floor(i * reste.length / n), Math.floor((i + 1) * reste.length / n));
        const e = n === 1 ? 1 : Math.round(joursDispo - i * (joursDispo - 1) / (n - 1));
        morceaux.push([e, g.map((x) => x[1]).join(" + "), g.flatMap((x) => x[2]), arrondi5(dureeEtape * g.length)]);
      }
    }
    const veille = O.ajouterJours(d.pour, -1);
    const crees = [];
    for (const [ecartJ, titre, conseils, duree] of morceaux) {
      const date = trouverJour(etat, d.id, O.ajouterJours(d.pour, -ecartJ), aujourdhui, veille, "avant", duree);
      if (!date) continue;
      const s = { id: O.id(), devoirId: d.id, date, type: "devoir", duree, etape: { titre, etapes: conseils }, statut: "prevue", origine: "plan", deplacements: 0 };
      etat.seances.push(s); crees.push(s);
    }
    remettreDansLOrdre(crees, ["etape", "duree"]);
    trierSeances(etat);
    return crees;
  }

  function avancement(etat, d) {
    const l = etat.seances.filter((s) => s.devoirId === d.id && s.statut !== "annulee");
    const faites = l.filter((s) => s.statut === "comprise").length;
    const etat_ = d.fait ? "termine" : l.some((s) => s.statut === "comprise" || s.statut === "essayee") ? "encours" : "pascommence";
    return { faites, total: l.length, etat: etat_, pct: d.fait ? 100 : l.length ? Math.round(100 * faites / l.length) : 0 };
  }

  // Ordre d'affichage : date, puis l'ordre choisi par l'enfant, puis l'ordre logique.
  function trierSeances(etat) {
    const rang = { debut: 0, fiche: 1, express: 1, tester: 2, revoir: 3, exercices: 3, rappel: 4, devoir: 5 };
    etat.seances.sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      const oa = a.ordre == null ? 99 : a.ordre, ob = b.ordre == null ? 99 : b.ordre;
      if (oa !== ob) return oa - ob;
      return (rang[a.type] || 0) - (rang[b.type] || 0);
    });
  }

  // Ce à quoi sert une séance : une évaluation ou un devoir.
  function cible(etat, s) {
    if (s.evalId) { const e = etat.evaluations.find((x) => x.id === s.evalId); return e && { genre: "eval", obj: e, date: e.date, matiereId: e.matiereId, titre: e.chapitre }; }
    const d = etat.devoirs.find((x) => x.id === s.devoirId);
    return d && { genre: "devoir", obj: d, date: d.pour, matiereId: d.matiereId, titre: d.quoi };
  }
  function methode(s) {
    if (s.etape) return { titre: s.etape.titre, court: s.etape.titre, etapes: s.etape.etapes };
    return METHODES[s.type];
  }

  // ---------- L'enfant organise lui-même ----------
  // Ce qu'il faut savoir avant de mettre une séance tel jour (sans jamais l'interdire).
  function conseilsDeplacement(etat, s, date, aujourdhui) {
    aujourdhui = aujourdhui || O.aujourdhui();
    const c = cible(etat, s);
    const msgs = [];
    if (!c) return msgs;
    const cap = capacite(etat, date), ch = charge(etat, date, s) + (s.duree || 20);
    if (O.ecart(aujourdhui, date) < 0) msgs.push({ niveau: "bloque", texte: "Ce jour est déjà passé." });
    if (O.ecart(date, c.date) <= 0) msgs.push({ niveau: "bloque", texte: c.genre === "eval" ? "C'est le jour de l'éval ou après : trop tard pour réviser." : "C'est le jour du rendu ou après : trop tard." });
    if (cap === 0) msgs.push({ niveau: "attention", texte: "C'est un jour de repos. Tu peux, mais garde du temps pour toi." });
    else if (ch > cap) msgs.push({ niveau: "attention", texte: `Ce jour-là, ça ferait ${ch} min de travail pour ${cap} min prévues.` });
    if (O.ecart(date, c.date) === 1 && s.type !== "rappel" && s.type !== "express" && !msgs.some((m) => m.niveau === "bloque"))
      msgs.push({ niveau: "attention", texte: "C'est la veille : s'il y a un imprévu, tu n'auras plus de marge." });
    const memeChose = seancesPrevuesLe(etat, date).filter((x) => x !== s && cleDe(x) === cleDe(s)).length;
    if (memeChose && c.genre === "eval") msgs.push({ niveau: "info", texte: "Il y a déjà une séance pour cette éval ce jour-là. Réviser à des jours différents aide à mieux retenir." });
    return msgs;
  }
  function deplacer(etat, seanceId, date, aujourdhui) {
    const s = etat.seances.find((x) => x.id === seanceId);
    if (!s || s.statut !== "prevue") return { ok: false, conseils: [] };
    const conseils = conseilsDeplacement(etat, s, date, aujourdhui);
    if (conseils.some((m) => m.niveau === "bloque")) return { ok: false, conseils };
    s.date = date; s.choisieParEnfant = true; s.ordre = null;
    trierSeances(etat);
    return { ok: true, conseils };
  }
  // Monter (-1) ou descendre (+1) une séance parmi celles du même jour.
  function reordonner(etat, seanceId, sens) {
    const s = etat.seances.find((x) => x.id === seanceId);
    if (!s) return;
    const jour = seancesPrevuesLe(etat, s.date);
    jour.forEach((x, i) => { x.ordre = i; });
    const i = jour.indexOf(s), j = i + sens;
    if (j < 0 || j >= jour.length) return;
    jour[i].ordre = j; jour[j].ordre = i;
    trierSeances(etat);
  }

  // ---------- Règles du jardin ----------
  function ajouterGoutte(etat, evenements) {
    etat.jardin.gouttes += 1;
    evenements.push("goutte");
    if (etat.jardin.gouttes >= 10) { etat.jardin.gouttes -= 10; etat.jardin.branches += 1; evenements.push("branche"); }
  }

  function noter(etat, s, resultat, aujourdhui) {
    const c = cible(etat, s);
    etat.journal.push({ le: aujourdhui, seanceId: s.id, evalId: s.evalId || null, devoirId: s.devoirId || null, matiereId: c ? c.matiereId : null, type: s.type, resultat });
  }

  // Réponse de fin de séance : "compris" | "essaye" | "pasfait".
  function repondre(etat, seanceId, resultat, aujourdhui) {
    aujourdhui = aujourdhui || O.aujourdhui();
    const s = etat.seances.find((x) => x.id === seanceId);
    if (!s || s.statut !== "prevue") return { evenements: [], message: "" };
    const c = cible(etat, s);
    const estDevoir = c && c.genre === "devoir";
    const cle = cleDe(s);
    const evenements = [];
    let message = "", nouvelle = null;
    const demain = O.ajouterJours(aujourdhui, 1);
    const veille = c ? O.ajouterJours(c.date, -1) : aujourdhui;

    if (resultat === "compris") {
      s.statut = "comprise"; s.faiteLe = aujourdhui;
      etat.jardin.feuilles += 1; evenements.push("feuille");
      message = "Bien joué ! Tu avances d'un pas sur ton parcours.";
      if (estDevoir && !etat.seances.some((x) => x.devoirId === s.devoirId && x.statut === "prevue")) {
        c.obj.fait = true;
        etat.jardin.feuilles += 1; // un pas de plus pour un devoir terminé
        message = "Devoir terminé, bien joué ! Tu avances de 2 pas sur ton parcours.";
      }
    } else if (resultat === "essaye") {
      s.statut = "essayee"; s.faiteLe = aujourdhui;
      ajouterGoutte(etat, evenements);
      if (c) {
        const duree = estDevoir ? (s.duree || 20) : dureeRevision(etat);
        const date = trouverJour(etat, cle, demain, demain, veille, "apres", duree) ||
          (O.ecart(aujourdhui, veille) >= 0 ? trouverJour(etat, cle, aujourdhui, aujourdhui, veille, "apres", duree) : null);
        if (date) {
          nouvelle = estDevoir
            ? { id: O.id(), devoirId: cle, date, type: "devoir", duree, etape: { titre: "Finir : " + methode(s).titre.replace(/^Finir : /, ""), etapes: ["Reprends là où tu en étais.", ...methode(s).etapes.filter((e) => e !== "Reprends là où tu en étais.")] }, statut: "prevue", origine: "essai", deplacements: 0 }
            : { id: O.id(), evalId: cle, date, type: "revoir", duree, statut: "prevue", origine: "essai", deplacements: 0 };
          etat.seances.push(nouvelle);
        }
      }
      if (estDevoir) message = nouvelle
        ? `C'est commencé, c'est déjà bien : +1 d'énergie. Une séance pour finir est ajoutée ${O.quand(nouvelle.date, aujourdhui)}.`
        : "C'est commencé : +1 d'énergie. C'est à rendre bientôt, essaie de finir ce soir.";
      else message = nouvelle
        ? `Ton effort compte : +1 d'énergie. Une séance pour revoir ce qui bloque est ajoutée ${O.quand(nouvelle.date, aujourdhui)}.`
        : "Ton effort compte : +1 d'énergie. L'éval approche : relis ta fiche une dernière fois ce soir.";
    } else if (resultat === "pasfait") {
      const debut = O.ecart(s.date, aujourdhui) > 0 ? aujourdhui : demain;
      const date = c ? trouverJour(etat, cle, debut, debut, veille, "apres", s.duree || 20) : null;
      if (date) {
        s.date = date; s.deplacements += 1; s.ordre = null;
        nouvelle = s;
        message = `Pas de souci, la séance est replacée ${O.quand(date, aujourdhui)}.`;
      } else {
        s.statut = "sautee"; s.faiteLe = aujourdhui;
        message = estDevoir
          ? "Il n'y a plus de jour libre avant le rendu : fais ce que tu peux ce soir."
          : "Il n'y a plus de jour libre avant l'éval : cette séance est passée. Tu peux encore relire ta fiche avant l'éval.";
      }
    }
    noter(etat, s, resultat, aujourdhui);
    trierSeances(etat);
    return { evenements, message, nouvelle };
  }

  function ressenti(etat, evalId, reponse) {
    const ev = etat.evaluations.find((e) => e.id === evalId);
    if (!ev || ev.ressenti) return { evenements: [], message: "" };
    ev.ressenti = reponse;
    const evenements = [];
    let message;
    if (reponse === "bien" || reponse === "plutot") {
      etat.jardin.fleurs += 1; evenements.push("fleur");
      message = "Bravo ! Tu avances de 2 pas sur ton parcours.";
    } else if (etat.seances.some((s) => s.evalId === ev.id && (s.statut === "comprise" || s.statut === "essayee"))) {
      ajouterGoutte(etat, evenements);
      message = "Ce n'est pas grave. Tu as révisé, et ça compte : +1 d'énergie.";
    } else message = "Ce n'est pas grave. La prochaine fois, les séances de révision t'aideront.";
    return { evenements, message };
  }

  function nettoyer(etat, aujourdhui) {
    aujourdhui = aujourdhui || O.aujourdhui();
    for (const s of etat.seances) {
      if (s.statut !== "prevue") continue;
      const c = cible(etat, s);
      if (!c || O.ecart(aujourdhui, c.date) <= 0 || (c.genre === "devoir" && c.obj.fait)) s.statut = "annulee";
    }
  }

  // ---------- Lectures pour les écrans ----------
  const seancesDuJour = (etat, auj) => etat.seances.filter((s) => s.statut === "prevue" && s.date === auj);
  const seancesARattraper = (etat, auj) => etat.seances.filter((s) => s.statut === "prevue" && O.ecart(s.date, auj) > 0);
  function devoirsAVoir(etat, auj) {
    return etat.devoirs.filter((d) => !d.fait && O.ecart(auj, d.pour) >= 0 && O.ecart(auj, d.pour) <= 2).sort((a, b) => (a.pour < b.pour ? -1 : 1));
  }
  const ressentisAttendus = (etat, auj) => etat.evaluations.filter((e) => !e.ressenti && O.ecart(e.date, auj) >= 1 && O.ecart(e.date, auj) <= 14);
  const evalsAVenir = (etat, auj) => etat.evaluations.filter((e) => O.ecart(auj, e.date) >= 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  function numeroSeance(etat, s) {
    const liste = etat.seances.filter((x) => cleDe(x) === cleDe(s) && x.statut !== "annulee");
    return { rang: liste.indexOf(s) + 1, total: liste.length };
  }
  function semaine(etat, auj) {
    const res = [];
    for (let i = 0; i < 7; i++) { const d = O.ajouterJours(auj, i); res.push({ date: d, minutes: charge(etat, d), capacite: capacite(etat, d) }); }
    return res;
  }
  function progression(etat) {
    const parMatiere = {};
    for (const m of etat.matieres) parMatiere[m.id] = { matiere: m, compris: 0, essaye: 0, pasfait: 0, aRevoir: [] };
    for (const j of etat.journal) { const p = parMatiere[j.matiereId]; if (p) p[j.resultat] += 1; }
    for (const ev of etat.evaluations) {
      const p = parMatiere[ev.matiereId]; if (!p) continue;
      const res = etat.journal.filter((j) => j.evalId === ev.id && j.resultat !== "pasfait");
      const dernier = res[res.length - 1];
      if (ev.ressenti === "pas" || (dernier && dernier.resultat === "essaye")) p.aRevoir.push(ev);
    }
    return Object.values(parMatiere).filter((p) => p.compris + p.essaye + p.pasfait > 0 || p.aRevoir.length);
  }

  // ---------- Rituel du vendredi ----------
  // Le dernier vendredi (aujourd'hui compris)
  function dernierVendredi(auj) {
    const j = O.versDate(auj).getDay();
    return O.ajouterJours(auj, -((j - 5 + 7) % 7));
  }
  // Vendredi, samedi ou dimanche, si la semaine n'a pas encore été préparée depuis vendredi.
  function rituelAFaire(etat, auj) {
    const j = O.versDate(auj).getDay();
    if (![5, 6, 0].includes(j)) return false;
    const depuis = dernierVendredi(auj);
    return !(etat.rituels || []).some((r) => O.ecart(depuis, r.le) >= 0);
  }

  // Tout replacer selon les disponibilités (les séances déjà faites ne bougent pas).
  function replanifierTout(etat, auj) {
    auj = auj || O.aujourdhui();
    etat.seances = etat.seances.filter((x) => x.statut !== "prevue");
    for (const ev of evalsAVenir(etat, auj)) (ev.examenId ? planifierEpreuve : planifier)(etat, ev, auj);
    for (const d of etat.devoirs.filter((x) => !x.fait && O.ecart(auj, x.pour) > 0).sort((a, b) => (a.pour < b.pour ? -1 : 1))) planifierDevoir(etat, d, auj);
  }

  // Ce qui attend l'enfant dans les `n` prochains jours.
  function resumeSemaine(etat, auj, n) {
    n = n || 7;
    const fin = O.ajouterJours(auj, n);
    const dans = (d) => O.ecart(auj, d) >= 0 && O.ecart(d, fin) > 0;
    const j = O.versDate(auj).getDay();
    const lundi = O.ajouterJours(auj, ((1 - j + 7) % 7) || 7), mardi = O.ajouterJours(lundi, 1);
    const devoirs = etat.devoirs.filter((d) => !d.fait && dans(d.pour)).sort((a, b) => (a.pour < b.pour ? -1 : 1));
    const evals = etat.evaluations.filter((e) => dans(e.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const dureeDe = (d) => d.duree || dureeDevoir(etat, d.genre);
    let minutes = 0, capaciteTotale = 0;
    for (let i = 0; i < n; i++) { const d = O.ajouterJours(auj, i); minutes += charge(etat, d); capaciteTotale += capacite(etat, d); }
    return {
      lundi, mardi,
      pourLundiMardi: devoirs.filter((d) => d.pour === lundi || d.pour === mardi),
      evals,
      longs: devoirs.filter((d) => dureeDe(d) >= 60 || (DEVOIRS[d.genre] || {}).etapes && DEVOIRS[d.genre].etapes.length >= 3),
      lecons: devoirs.filter((d) => d.genre === "memorisation" || d.genre === "poesie"),
      rapides: devoirs.filter((d) => dureeDe(d) <= 20),
      devoirs, minutes, capaciteTotale, dureeDe,
    };
  }

  // Conseils sur le planning des prochains jours (jamais des reproches).
  function analyserSemaine(etat, auj, n) {
    n = n || 7;
    const conseils = [];
    const prevues = etat.seances.filter((s) => s.statut === "prevue" && O.ecart(auj, s.date) >= 0 && O.ecart(s.date, O.ajouterJours(auj, n)) > 0);
    for (let i = 0; i < n; i++) {
      const d = O.ajouterJours(auj, i), ch = charge(etat, d), cap = capacite(etat, d);
      if (ch > cap) conseils.push({ niveau: "attention", texte: `${O.quand(d, auj).replace(/^./, (c) => c.toUpperCase())} : ${ch} min prévues pour ${cap} min possibles. Tu pourrais déplacer une séance vers un jour plus léger.` });
    }
    for (const ev of etat.evaluations) {
      const l = prevues.filter((s) => s.evalId === ev.id);
      const jours = new Set(l.map((s) => s.date));
      if (l.length >= 2 && jours.size < l.length) conseils.push({ niveau: "info", texte: `${ev.chapitre} : plusieurs révisions le même jour. Les étaler sur des jours différents aide à mieux retenir.` });
    }
    for (const d of etat.devoirs) {
      if (d.fait) continue;
      const l = etat.seances.filter((s) => s.devoirId === d.id && s.statut === "prevue");
      if (l.length >= 2 && l.every((s) => O.ecart(s.date, d.pour) === 1)) conseils.push({ niveau: "attention", texte: `${d.quoi} : tout est prévu la veille. Commencer plus tôt laisse de la marge en cas d'imprévu.` });
    }
    const libre = [];
    for (let i = 0; i < n; i++) { const d = O.ajouterJours(auj, i); if (capacite(etat, d) > 0 && charge(etat, d) === 0) libre.push(d); }
    if (!conseils.length) conseils.push({ niveau: "ok", texte: "Ton planning est bien réparti. Bravo !" });
    if (libre.length) conseils.push({ niveau: "ok", texte: `Jours sans travail prévu : ${libre.map((d) => O.quand(d, auj)).join(", ")}. Profite de ce temps libre !` });
    return conseils;
  }

  // ---------- Brevet blanc (ou tout examen blanc à plusieurs épreuves) ----------
  const EPREUVES_BREVET = {
    fr: { nom: "Français", duree: "3 h", methode: ["Questions sur un texte : cite le texte pour justifier tes réponses.", "Réécriture : change le temps ou la personne sans oublier les accords.", "Fais une petite dictée : un parent te lit un paragraphe.", "Rédaction : fais un plan avant d'écrire, puis relis-toi."] },
    ma: { nom: "Mathématiques", duree: "2 h", methode: ["Revois comment présenter un calcul et justifier ta réponse.", "Fais 2 exercices de types différents (calcul, géométrie, probabilités…).", "Vérifie toujours les unités et si le résultat est logique.", "Si tu bloques, passe à la question suivante et reviens après."] },
    hg: { nom: "Histoire-Géo-EMC", duree: "2 h", methode: ["Revois tes repères : les dates et les lieux importants.", "Développement construit : une phrase d'introduction, 2 ou 3 parties, une conclusion.", "Analyse de document : nature, auteur, date, idée principale.", "EMC : explique une notion avec un exemple."] },
    pc: { nom: "Physique-Chimie", duree: "sciences", methode: ["Revois le vocabulaire et les unités.", "Lis un graphique ou un tableau et tires-en une conclusion.", "Rédige une réponse courte et justifiée."] },
    sv: { nom: "SVT", duree: "sciences", methode: ["Revois le vocabulaire et les schémas.", "Lis un document scientifique et tires-en une conclusion.", "Rédige une réponse courte et justifiée."] },
    te: { nom: "Technologie", duree: "sciences", methode: ["Revois le vocabulaire et les schémas techniques.", "Explique comment fonctionne un objet à partir d'un document.", "Rédige une réponse courte et justifiée."] },
  };

  // Planifie les révisions d'une épreuve (ev.examenId, ev.epreuve, ev.chapitres = [{titre}]).
  function planifierEpreuve(etat, ev, aujourdhui) {
    aujourdhui = aujourdhui || O.aujourdhui();
    etat.seances = etat.seances.filter((s) => !(s.evalId === ev.id && s.statut === "prevue"));
    const J = O.ecart(aujourdhui, ev.date);
    if (J <= 0) return [];
    const H = Math.min(J, 28); // on commence au plus 4 semaines avant
    const E = EPREUVES_BREVET[ev.epreuve] || { nom: ev.chapitre, methode: ["Revois la méthode de l'épreuve."] };
    const maxS = (etat.reglages && etat.reglages.dureeMaxSeance) || 30;
    const chapitres = (ev.chapitres || []).filter((c) => c.titre && c.titre.trim());
    const voulu = []; // [écart, type, titre, conseils, durée, chapitre]
    const n = chapitres.length;
    chapitres.forEach((c, i) => {
      // Fiches dans la première moitié, tests quelques jours après (révision espacée).
      const fiche = n === 1 ? H : Math.round(H - i * Math.max(0, H / 2 - 1) / (n - 1));
      const ecartTest = Math.max(2, Math.min(fiche - 2, Math.round(fiche - Math.max(3, H / 3))));
      voulu.push([Math.max(1, fiche), "fiche", `Fiche : ${c.titre}`, ["Relis le chapitre dans ton cahier.", "Fais une fiche d'une page : définitions, dates, formules, exemples.", "Écris 3 questions qu'on pourrait te poser."], Math.min(25, maxS), i]);
      if (H >= 3) voulu.push([ecartTest, "tester", `Se tester : ${c.titre}`, ["Cache ta fiche.", "Réponds à tes 3 questions ou récite.", "Vérifie, puis revois seulement ce qui manquait."], 20, i]);
    });
    if (H >= 4) voulu.push([Math.max(3, Math.round(H * 0.4)), "methode", `Méthode de l'épreuve de ${E.nom.toLowerCase()}`, E.methode, Math.min(30, Math.max(20, maxS)), -1]);
    if (H >= 3) voulu.push([Math.min(H, Math.max(2, Math.min(5, H - 1))), "annales", `Sujet d'entraînement en temps limité`, [`Prends un sujet de ${E.nom.toLowerCase()} des années précédentes (ton prof ou les sites officiels en proposent).`, "Mets-toi en conditions : minuteur, pas de cours, téléphone ailleurs.", "Fais une partie du sujet en 45 minutes.", "Corrige-toi avec le corrigé et note tes erreurs."], 45, -1]);
    voulu.push([1, "rappel", `Veille de l'épreuve : relire ses fiches`, ["Relis tes fiches une fois, sans tout réapprendre.", "Prépare ton matériel (stylos, règle, calculatrice…).", "Couche-toi tôt : le sommeil aide la mémoire."], 20, -1]);

    const veille = O.ajouterJours(ev.date, -1);
    const crees = [];
    voulu.sort((a, b) => b[0] - a[0]);
    for (const [e, type, titre, conseils, duree, chap] of voulu) {
      const date = trouverJour(etat, ev.id, O.ajouterJours(ev.date, -Math.min(e, J)), aujourdhui, veille, "avant", duree);
      if (!date) continue;
      const s = { id: O.id(), evalId: ev.id, date, type: "examen", sorte: type, chapitre: chap, duree, etape: { titre, etapes: conseils }, statut: "prevue", origine: "plan", deplacements: 0 };
      etat.seances.push(s); crees.push(s);
    }
    // Pour chaque chapitre, la fiche reste avant le test.
    for (let i = 0; i < n; i++) {
      const f = crees.find((s) => s.chapitre === i && s.sorte === "fiche"), t = crees.find((s) => s.chapitre === i && s.sorte === "tester");
      if (f && t && f.date > t.date) { const d = f.date; f.date = t.date; t.date = d; }
    }
    // Le rappel de la veille reste le dernier.
    const rap = crees.find((s) => s.sorte === "rappel");
    if (rap) for (const s of crees) if (s !== rap && s.date > rap.date) { const d = s.date; s.date = rap.date; rap.date = d; }
    trierSeances(etat);
    return crees;
  }

  // Crée ou met à jour un examen blanc : une « évaluation » par épreuve, puis le planning.
  // ex = { id?, nom, epreuves: [{ code, date, chapitres: [titres] }] }
  function enregistrerExamen(etat, ex, aujourdhui) {
    aujourdhui = aujourdhui || O.aujourdhui();
    etat.examens = etat.examens || [];
    let exam = ex.id && etat.examens.find((x) => x.id === ex.id);
    if (!exam) { exam = { id: "ex-" + O.id(), creeLe: aujourdhui }; etat.examens.push(exam); }
    exam.nom = ex.nom || "Brevet blanc";
    const gardes = new Set();
    for (const ep of ex.epreuves) {
      let ev = etat.evaluations.find((e) => e.examenId === exam.id && e.epreuve === ep.code);
      const E = EPREUVES_BREVET[ep.code];
      if (!ev) {
        ev = { id: O.id(), examenId: exam.id, epreuve: ep.code, matiereId: ep.code, niveau: "difficile", ressenti: null, creeLe: aujourdhui, cours: { texte: "", photos: [] } };
        etat.evaluations.push(ev);
      }
      ev.chapitre = `${exam.nom} · ${E ? E.nom : ep.code}`;
      ev.date = ep.date;
      const anciens = ev.chapitres || [];
      ev.chapitres = ep.chapitres.map((t) => anciens.find((c) => c.titre === t) || { titre: t, aRetravailler: false });
      gardes.add(ev.id);
      planifierEpreuve(etat, ev, aujourdhui);
    }
    // Épreuves retirées : on enlève l'épreuve et ses séances prévues.
    const retirees = etat.evaluations.filter((e) => e.examenId === exam.id && !gardes.has(e.id)).map((e) => e.id);
    etat.evaluations = etat.evaluations.filter((e) => !retirees.includes(e.id));
    etat.seances = etat.seances.filter((s) => !(retirees.includes(s.evalId) && s.statut === "prevue"));
    exam.debut = ex.epreuves.map((e) => e.date).sort()[0];
    exam.fin = ex.epreuves.map((e) => e.date).sort().slice(-1)[0];
    return exam;
  }

  function suiviExamen(etat, exam) {
    const evs = etat.evaluations.filter((e) => e.examenId === exam.id);
    const ids = new Set(evs.map((e) => e.id));
    // Toutes les séances prévues pour l'examen (y compris celles non faites avant la date)
    const l = etat.seances.filter((s) => ids.has(s.evalId));
    const faites = l.filter((s) => s.statut === "comprise" || s.statut === "essayee").length;
    return { epreuves: evs, total: l.length, faites, minutes: l.filter((s) => s.statut === "prevue").reduce((t, s) => t + (s.duree || 20), 0) };
  }

  global.Moteur = {
    METHODES, DEVOIRS, ANCIENS_GENRES, dureeDevoir, devoirsPour, DUREES_POSSIBLES, planifier, planifierDevoir, repondre, ressenti, nettoyer, plan, trouverJour,
    cible, methode, semaine, capacite, charge, avancement, conseilsDeplacement, deplacer, reordonner,
    EPREUVES_BREVET, planifierEpreuve, enregistrerExamen, suiviExamen,
    rituelAFaire, replanifierTout, resumeSemaine, analyserSemaine, dernierVendredi,
    seancesDuJour, seancesARattraper, devoirsAVoir, ressentisAttendus, evalsAVenir, numeroSeance, progression,
  };
})(typeof window !== "undefined" ? window : globalThis);
