/* Points d'effort (4 catégories) et récompenses familiales.
   Principes : on récompense les efforts et les habitudes, jamais les notes ; on ne retire jamais de points ;
   le temps passé n'est pas compté ; les récompenses sont validées par un parent. */
(function (global) {
  "use strict";
  const O = global.Outils;

  const CATEGORIES = {
    organisation: { nom: "Organisation", aide: "Préparer sa semaine, anticiper, construire son planning, préparer ses affaires.", couleur: "#3D7CC9" },
    assiduite: { nom: "Assiduité", aide: "Travailler régulièrement, respecter ses rendez-vous, reprendre après une interruption.", couleur: "#1F6B57" },
    discipline: { nom: "Discipline", aide: "Commencer sans attendre de rappel, tenir ses engagements de la semaine, terminer ce qui était prévu, vérifier son travail.", couleur: "#B0832A" },
    perseverance: { nom: "Persévérance", aide: "Continuer malgré la difficulté, chercher une solution, faire un nouvel essai.", couleur: "#C4507A" },
  };

  const CATALOGUE_DEFAUT = [
    { id: "r-film", cat: "famille", nom: "Choisir le film en famille", cout: 30 },
    { id: "r-jeux", cat: "famille", nom: "Organiser une soirée jeux", cout: 40 },
    { id: "r-activite", cat: "famille", nom: "Choisir une activité familiale", cout: 50 },
    { id: "r-sortie", cat: "sorties", nom: "Choisir une sortie", cout: 90 },
    { id: "r-speciale", cat: "sorties", nom: "Une activité spéciale", cout: 70 },
    { id: "r-weekend", cat: "sorties", nom: "Organiser l'activité du week-end", cout: 60 },
    { id: "r-moment", cat: "privileges", nom: "Un moment privilégié avec un parent", cout: 50 },
    { id: "r-privilege", cat: "privileges", nom: "Un privilège convenu à l'avance", cout: 40 },
    { id: "r-diplome", cat: "reconnaissance", nom: "Un diplôme de la persévérance", cout: 20 },
    { id: "r-message", cat: "reconnaissance", nom: "Un message personnalisé d'un parent", cout: 10 },
    { id: "r-fete", cat: "reconnaissance", nom: "Fêter un progrès en famille", cout: 30 },
  ];
  // Pour les plus jeunes (CE-CM) : des récompenses simples et proches.
  const CATALOGUE_PRIMAIRE = [
    { id: "r-dessert", cat: "famille", nom: "Choisir le dessert du dîner", cout: 15 },
    { id: "r-histoire", cat: "famille", nom: "Une histoire de plus le soir", cout: 15 },
    { id: "r-jeux", cat: "famille", nom: "Un jeu de société avec un parent", cout: 25 },
    { id: "r-film", cat: "famille", nom: "Choisir le dessin animé ou le film", cout: 30 },
    { id: "r-parc", cat: "sorties", nom: "Une sortie au parc", cout: 40 },
    { id: "r-sortie", cat: "sorties", nom: "Choisir une sortie", cout: 80 },
    { id: "r-moment", cat: "privileges", nom: "Un moment rien qu'avec papa ou maman", cout: 40 },
    { id: "r-privilege", cat: "privileges", nom: "Un privilège convenu à l'avance", cout: 30 },
    { id: "r-diplome", cat: "reconnaissance", nom: "Un diplôme de champion des devoirs", cout: 20 },
    { id: "r-message", cat: "reconnaissance", nom: "Un petit mot d'un parent", cout: 10 },
  ];
  const catalogueDefaut = (classe) => (global.Outils.cycle(classe) === "c" ? CATALOGUE_DEFAUT : CATALOGUE_PRIMAIRE).map((r) => ({ ...r, active: true, condition: "" }));
  const CATS_RECOMPENSES = { famille: "Moments en famille", sorties: "Activités et sorties", privileges: "Privilèges définis en famille", reconnaissance: "Reconnaissance" };

  function init(etat) {
    if (!etat.points) etat.points = { gains: [], demandes: [] };
    if (!etat.recompenses) etat.recompenses = CATALOGUE_DEFAUT.map((r) => ({ ...r, active: true, condition: "" }));
  }

  // Ajoute des points ; `cle` évite de compter deux fois la même chose.
  function gagner(etat, cat, nb, motif, cle, aujourdhui) {
    init(etat);
    if (!CATEGORIES[cat] || nb <= 0) return 0;
    if (cle && etat.points.gains.some((g) => g.cle === cle)) return 0;
    etat.points.gains.push({ le: aujourdhui || O.aujourdhui(), cat, nb, motif, cle: cle || null });
    return nb;
  }

  const total = (etat) => { init(etat); return etat.points.gains.reduce((t, g) => t + g.nb, 0); };
  const depense = (etat) => { init(etat); return etat.points.demandes.filter((d) => d.statut === "accordee").reduce((t, d) => t + d.cout, 0); };
  const enAttente = (etat) => { init(etat); return etat.points.demandes.filter((d) => d.statut === "attente").reduce((t, d) => t + d.cout, 0); };
  const solde = (etat) => total(etat) - depense(etat);
  const disponible = (etat) => solde(etat) - enAttente(etat);

  function parCategorie(etat, depuis, jusqua) {
    init(etat);
    const r = { organisation: 0, assiduite: 0, discipline: 0, perseverance: 0 };
    for (const g of etat.points.gains) {
      if (depuis && O.ecart(depuis, g.le) < 0) continue;
      if (jusqua && O.ecart(g.le, jusqua) <= 0) continue;
      r[g.cat] = (r[g.cat] || 0) + g.nb;
    }
    return r;
  }

  // Jours de suite (jusqu'à aujourd'hui ou hier) avec au moins une séance faite. Jamais de reproche si ça s'arrête.
  function joursDeSuite(etat, auj) {
    const jours = new Set(etat.seances.filter((s) => s.faiteLe && (s.statut === "comprise" || s.statut === "essayee")).map((s) => s.faiteLe));
    let d = jours.has(auj) ? auj : O.ajouterJours(auj, -1), n = 0;
    while (jours.has(d)) { n++; d = O.ajouterJours(d, -1); }
    return n;
  }

  // Points après une séance. `avant` = copie de la séance avant la réponse.
  function apresSeance(etat, avant, resultat, infos, auj) {
    auj = auj || O.aujourdhui();
    const gains = [];
    const g = (cat, nb, motif, cle) => { if (gagner(etat, cat, nb, motif, cle, auj)) gains.push({ cat, nb, motif }); };
    if (resultat === "compris" || resultat === "essaye") {
      if (avant.date === auj) g("assiduite", 2, "Séance faite le jour prévu", "seance-" + avant.id);
      else if (O.ecart(avant.date, auj) > 0) g("assiduite", 2, "Séance rattrapée", "seance-" + avant.id);
      else g("organisation", 2, "Séance faite en avance", "seance-" + avant.id);
      if (resultat === "essaye") g("perseverance", 2, "Continué malgré la difficulté", "essai-" + avant.id);
      if (resultat === "compris" && avant.origine === "essai") g("perseverance", 2, "Nouvel essai réussi", "reessai-" + avant.id);
      if (infos && infos.verifications >= (infos.nbVerifs || 99)) g("discipline", 1, "Travail vérifié", "verif-" + avant.id);
      if (infos && infos.sac) g("organisation", 1, "Affaires préparées", "sac-" + avant.id);
      if (infos && infos.initiative) g("discipline", 2, "A commencé sans attendre de rappel", "initiative-" + auj);
      if (infos && infos.coach) g("perseverance", 2, "A commencé malgré l'envie de repousser", "coach-" + avant.id);
      if (infos && infos.devoirTermine) g("discipline", 3, "Devoir terminé à temps", "devoir-fini-" + avant.devoirId);
      const reste = etat.seances.some((s) => s.statut === "prevue" && s.date === auj);
      if (!reste) g("discipline", 3, "Mission du jour terminée", "mission-" + auj);
      const suite = joursDeSuite(etat, auj);
      if (suite >= 3 && suite % 3 === 0) g("assiduite", 3, `${suite} jours de travail d'affilée`, "suite-" + auj);
    }
    // « Pas fait » : aucun point, et on n'en retire jamais.
    return gains;
  }

  // ----- Tenir ses engagements -----
  // Au rituel du vendredi, on garde la liste des séances prévues pour les 7 jours suivants.
  // La semaine finie, si au moins 80 % ont été faites (même replacées), bonus de discipline. Jamais de pénalité sinon.
  function engagementsDuRituel(etat, auj) {
    const fin = O.ajouterJours(auj, 7);
    return etat.seances.filter((s) => s.statut === "prevue" && O.ecart(auj, s.date) >= 0 && O.ecart(s.date, fin) > 0).map((s) => s.id);
  }
  function verifierEngagements(etat, auj) {
    auj = auj || O.aujourdhui();
    const gains = [];
    for (const r of etat.rituels || []) {
      if (!r.prevues || r.evalue || O.ecart(r.le, auj) < 7) continue;
      r.evalue = true;
      const l = r.prevues.map((id) => etat.seances.find((s) => s.id === id)).filter(Boolean);
      if (l.length < 3) continue;
      const faites = l.filter((s) => s.statut === "comprise" || s.statut === "essayee").length;
      r.taux = Math.round(100 * faites / l.length);
      if (faites / l.length >= 0.8 && gagner(etat, "discipline", 5, `Engagements de la semaine tenus (${r.taux} %)`, "engagement-" + r.le, auj))
        gains.push({ cat: "discipline", nb: 5, motif: "Engagements tenus", taux: r.taux });
    }
    return gains;
  }

  // ----- Récompenses -----
  function demander(etat, recompenseId, auj) {
    init(etat);
    const r = etat.recompenses.find((x) => x.id === recompenseId && x.active);
    if (!r) return { ok: false, message: "Cette récompense n'est plus disponible." };
    if (disponible(etat) < r.cout) return { ok: false, message: `Il te manque ${r.cout - disponible(etat)} points.` };
    etat.points.demandes.push({ id: "dm-" + O.id(), recompenseId: r.id, nom: r.nom, cout: r.cout, le: auj || O.aujourdhui(), statut: "attente" });
    return { ok: true, message: "Demande envoyée. Un parent va la regarder avec toi." };
  }
  function repondreDemande(etat, demandeId, accord, mot, auj) {
    init(etat);
    const d = etat.points.demandes.find((x) => x.id === demandeId && x.statut === "attente");
    if (!d) return false;
    d.statut = accord ? "accordee" : "reportee";
    d.reponduLe = auj || O.aujourdhui();
    d.mot = (mot || "").trim();
    return true;
  }
  // Reconnaissance exceptionnelle d'un parent (points + message).
  function reconnaissance(etat, cat, nb, message, auj) {
    init(etat);
    gagner(etat, cat, nb, message ? "Reconnaissance : " + message : "Reconnaissance d'un parent", "reco-" + O.id(), auj);
    etat.messagesParent = etat.messagesParent || [];
    etat.messagesParent.push({ le: auj || O.aujourdhui(), texte: message, points: nb, lu: false });
  }

  global.Points = {
    CATEGORIES, CATALOGUE_DEFAUT, CATALOGUE_PRIMAIRE, catalogueDefaut, CATS_RECOMPENSES, init, gagner, total, solde, disponible, enAttente, parCategorie,
    joursDeSuite, apresSeance, engagementsDuRituel, verifierEngagements, demander, repondreDemande, reconnaissance,
  };
})(typeof window !== "undefined" ? window : globalThis);
