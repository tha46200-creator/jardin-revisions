/* Coach « Je n'ai pas envie de commencer » : réponses guidées, sans IA.
   Ne jamais culpabiliser, ne jamais parler de paresse, toujours proposer un tout petit premier pas. */
(function (global) {
  "use strict";
  // actions : defi (minutes) | urgente | pause | cours | planning | replacer
  const BLOCAGES = [
    { id: "fatigue", libelle: "Je suis fatigué(e)",
      titre: "La fatigue, ça arrive.",
      message: "Ton corps te dit quelque chose : écoute-le. Tu peux faire une toute petite séance de 10 minutes, ou te reposer un moment avant d'essayer.",
      actions: [{ type: "defi", minutes: 10, libelle: "Une mini-séance de 10 min" }, { type: "pause", libelle: "Une pause d'abord" }, { type: "replacer", libelle: "Me reposer : replacer la séance" }] },
    { id: "trop", libelle: "J'ai trop de devoirs",
      titre: "On fait le tri, une chose à la fois.",
      message: "Tu n'as pas besoin de tout faire maintenant. Choisis seulement la plus urgente : le reste attendra son tour dans ton planning.",
      actions: [{ type: "urgente", libelle: "Commencer par la plus urgente" }, { type: "planning", libelle: "Réorganiser ma semaine" }] },
    { id: "comprends", libelle: "Je ne comprends pas",
      titre: "Ne pas comprendre, c'est le début d'apprendre.",
      message: "1. Relis la consigne en entier et souligne ce qu'on te demande.\n2. Regarde ton cours et cherche un exemple qui ressemble.\n3. Essaie la partie que tu comprends.\n4. Si ça bloque encore, note ta question pour le prof ou un parent : c'est un bon réflexe.",
      actions: [{ type: "cours", libelle: "Ouvrir la séance avec mon cours" }, { type: "defi", minutes: 10, libelle: "Essayer 10 minutes" }] },
    { id: "commencer", libelle: "Je ne sais pas par quoi commencer",
      titre: "Je te propose quelque chose.",
      message: "Le plus simple : commencer par ce qui est le plus urgent. Après, tout le reste paraît plus léger.",
      actions: [{ type: "urgente", libelle: "Commencer par la plus urgente" }] },
    { id: "envie", libelle: "J'ai envie de faire autre chose",
      titre: "Défi : 2 minutes seulement.",
      message: "Lance un minuteur de 2 minutes, ouvre ton cahier et écris juste le titre. Au bout de 2 minutes, c'est toi qui choisis : continuer, ou t'arrêter. Souvent, le plus dur, c'est de commencer.",
      actions: [{ type: "defi", minutes: 2, libelle: "Relever le défi des 2 minutes" }] },
    { id: "peur", libelle: "J'ai peur de ne pas réussir",
      titre: "Avoir peur, c'est normal.",
      message: "Ça veut dire que c'est important pour toi. Commence par la partie la plus facile. Te tromper fait partie d'apprendre, et « Pas encore, mais j'ai essayé » compte aussi : c'est de la persévérance.",
      actions: [{ type: "defi", minutes: 5, libelle: "Commencer 5 minutes, par le plus facile" }] },
    { id: "concentration", libelle: "Je n'arrive pas à me concentrer",
      titre: "On prépare le terrain.",
      message: "1. Range ton bureau : seulement ce qu'il faut.\n2. Mets le téléphone et la tablette dans une autre pièce.\n3. Prends un verre d'eau.\n4. Fixe-toi un objectif précis : « je fais l'exercice 1 ».\nPuis une mission courte de 5 minutes.",
      actions: [{ type: "defi", minutes: 5, libelle: "Mission de 5 minutes" }, { type: "pause", libelle: "Bouger un peu d'abord" }] },
  ];

  // La séance la plus urgente à faire aujourd'hui (rattrapages compris), puis la plus courte.
  function plusUrgente(etat, auj) {
    const M = global.Moteur;
    const l = etat.seances.filter((s) => s.statut === "prevue" && global.Outils.ecart(s.date, auj) >= 0);
    if (!l.length) return null;
    return l.map((s) => ({ s, c: M.cible(etat, s) })).filter((x) => x.c)
      .sort((a, b) => (a.c.date < b.c.date ? -1 : a.c.date > b.c.date ? 1 : (a.s.duree || 20) - (b.s.duree || 20)))[0].s;
  }

  global.Coach = { BLOCAGES, plusUrgente };
})(typeof window !== "undefined" ? window : globalThis);
