/* L'application : écrans et navigation. */
(function () {
  "use strict";
  const O = window.Outils, M = window.Moteur, S = window.Stockage, esc = O.esc;
  const app = document.getElementById("app");
  const barre = document.getElementById("barre");
  let etat = null;
  let aCelebrer = null;          // { options du dessin, message } affichés au retour sur l'accueil
  let invitationInstall = null;  // Android : proposition d'installation
  let parentOuvert = false;      // espace parent déverrouillé (jusqu'à ce qu'on le quitte)
  let choixFait = false;         // plusieurs enfants : « Qui es-tu ? » a été répondu depuis l'ouverture

  // ---------- Icônes ----------
  const I = {
    retour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    fleche: '<svg class="fleche" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
    coche: '<svg viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
    feuille: '<svg width="24" height="24" viewBox="0 0 26 26"><path fill="#5FA67A" d="M4 20 C 4 9, 12 4, 22 4 C 22 14, 16 21, 6 21Z"/><path d="M5 20 L 15 10" stroke="#2F7A57" stroke-width="1.6" stroke-linecap="round"/></svg>',
    goutte: '<svg width="24" height="24" viewBox="0 0 26 26"><path fill="#7EC8E3" stroke="#2C7FA8" stroke-width="1.4" d="M13 3 C 13 3, 5 12, 5 16.5 A 8 8 0 0 0 21 16.5 C 21 12, 13 3, 13 3Z"/></svg>',
    replacer: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5D6B66" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v5h5"/></svg>',
    photo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h3l2-3h6l2 3h3v13H4z"/><circle cx="12" cy="13" r="4"/></svg>',
    etincelle: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg>',
  };

  // ---------- Démarrage ----------
  async function demarrer() {
    const ok = await S.demarrer();
    await S.retirerProfilsVides();
    etat = (await S.lireEtat()) || null;
    if (etat) { completer(etat); M.nettoyer(etat); await sauver(); }
    if (!ok) toast("Attention : ce navigateur ne permet pas de garder les données (mode privé ?). Rien ne sera conservé à la fermeture.", 8000);
    window.addEventListener("hashchange", afficher);
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); invitationInstall = e; });
    // Si l'appli reste ouverte jusqu'au lendemain, on remet la journée à jour.
    document.addEventListener("visibilitychange", () => { if (!document.hidden && etat) { M.nettoyer(etat); sauver(); afficher(); } });
    afficher();
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      // Une nouvelle version vient de s'installer : on recharge une fois pour l'afficher tout de suite.
      const avaitDejaUnSW = !!navigator.serviceWorker.controller;
      let recharge = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!avaitDejaUnSW || recharge) return;
        recharge = true;
        if (!document.querySelector(".modale") && !/#\/(ajouter|modifier|seance|brevet|ia)/.test(location.hash)) location.reload();
      });
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => {});
    }
  }

  function completer(e) {
    // Pour les sauvegardes d'anciennes versions : on ajoute ce qui manque.
    const vide = S.etatVide();
    for (const k of Object.keys(vide)) if (e[k] === undefined) e[k] = vide[k];
    for (const k of Object.keys(vide.reglages)) if (e.reglages[k] === undefined) e.reglages[k] = vide.reglages[k];
    for (const x of [...e.evaluations, ...e.devoirs]) if (!x.cours) x.cours = { texte: "", photos: [] };
    for (const d of e.devoirs) { d.genre = M.ANCIENS_GENRES[d.genre] || d.genre || "exercice"; if (!d.difficulte) d.difficulte = "moyen"; }
    for (const s of e.seances) if (!s.duree) s.duree = 20;
    if (!e.dispo || !e.dispo.jours) e.dispo = vide.dispo;
    if (e.reglages.maxParJour) { const m = e.reglages.maxParJour * 20; for (const k of Object.keys(e.dispo.jours)) e.dispo.jours[k] = Math.min(e.dispo.jours[k] || m, m); delete e.reglages.maxParJour; }
    if (!e.profil) e.profil = { classe: null };
    for (const k of ["rituels", "coach", "bilans", "bilansJour", "messagesParent", "examens"]) if (!Array.isArray(e[k])) e[k] = [];
    if (!e.reglages.niveau) e.reglages.niveau = 1;
    if (!e.ia) e.ia = { actif: true, mode: "copier", url: "", code: "", limiteJour: 30, journal: [] };
    if (!e.ia.mode) { e.ia.mode = "copier"; e.ia.actif = true; }
    window.Points.init(e);
    e.format = vide.format;
  }

  async function sauver() { await S.ecrireEtat(etat); }

  const toast = (m, d) => window.Dialogue.toast(m, d);
  const Pts = window.Points;
  const textePoints = (gains) => { const n = gains.reduce((t, g) => t + g.nb, 0); return n ? ` +${n} point${n > 1 ? "s" : ""}.` : ""; };
  let coachSeance = null; // séance commencée après être passée par le coach
  const D = window.Dialogue;

  const matiere = (id) => etat.matieres.find((m) => m.id === id) || { nom: "Autre", couleur: "#8A9A95" };
  const evalDe = (id) => etat.evaluations.find((e) => e.id === id);

  // ---------- Navigation ----------
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const [chemin, requete] = h.split("?");
    return { morceaux: chemin.split("/").filter(Boolean), params: new URLSearchParams(requete || "") };
  }
  function aller(h) { location.hash = h; }

  async function afficher() {
    if (minuteur) { clearInterval(minuteur); minuteur = null; }
    window.Photos.liberer();
    window.scrollTo(0, 0);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    const nommes = S.listeProfils().filter((p) => p.prenom);
    if ((!choixFait && nommes.length > 1) || route().morceaux[0] === "enfants") { barre.hidden = true; return ecranQuiEstCe(); }
    if (!etat || !etat.prenom) { barre.hidden = true; return ecranBienvenue(); }
    if (route().morceaux[0] !== "parent") parentOuvert = false; // on referme l'espace parent dès qu'on le quitte
    barre.hidden = false;
    const { morceaux, params } = route();
    const page = morceaux[0] || "";
    barre.querySelectorAll("a").forEach((a) => a.classList.toggle("actif", a.dataset.page === (page || "accueil")));
    if (page === "planning") return ecranPlanning(params);
    if (page === "ajouter") return ecranFormulaire(params.get("type") || "eval", null, params);
    if (page === "modifier") {
      const evx = morceaux[1] === "eval" && evalDe(morceaux[2]);
      if (evx && evx.examenId) { history.replaceState(null, "", "#/brevet/" + evx.examenId); return ecranBrevet(evx.examenId); }
      return ecranFormulaire(morceaux[1], morceaux[2]);
    }
    if (page === "brevet") return ecranBrevet(morceaux[1]);
    if (page === "examen") return ecranExamen(morceaux[1]);
    if (page === "eval") return ecranEval(morceaux[1]);
    if (page === "devoir") return ecranDevoir(morceaux[1]);
    if (page === "seance") return ecranSeance(morceaux[1], params);
    if (page === "coach") return ecranCoach(params);
    if (page === "ia") return ecranIA(params);
    if (page === "bilan") return ecranBilan();
    if (page === "progres") return ecranProgres(params);
    if (page === "semaine") return ecranSemaine(params);
    if (page === "pause") return ecranPause(params);
    if (page === "suite") return ecranSuite(params);
    if (page === "parent") return ecranParent();
    if (pauseMinuteur && page !== "pause") { clearInterval(pauseMinuteur); pauseMinuteur = null; }
    return ecranAccueil();
  }

  function entete(titre, sous, retour) {
    return `<header class="entete">
      ${retour ? `<button class="retour" data-action="retour" aria-label="Retour">${I.retour}</button>` : `<img class="logo" src="icons/sablier.svg" alt="">`}
      <h1>${sous ? `<span class="sous">${sous}</span>` : ""}${titre}</h1>${boutonEcouter()}
    </header>`;
  }

  // ---------- Écouter : lecture à voix haute (voix de l'appareil, sans Internet, rien n'est envoyé) ----------
  const peutParler = () => "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  function boutonEcouter() {
    if (!etat || !etat.reglages || !etat.reglages.ecouter || !peutParler()) return "";
    return `<button class="btn-ecouter" data-action="ecouter" aria-label="Écouter la page"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg><span>Écouter</span></button>`;
  }
  function texteALire() {
    const morceaux = [];
    app.querySelectorAll("h1, h2, h3, p, li, label > span, .pi, .bandeau .t, .ligne .t").forEach((el) => {
      if (el.closest("[hidden], details:not([open]), .modale, .btn-ecouter, nav")) return;
      if (morceaux.some((m) => m.el.contains(el))) return; // déjà lu avec son parent
      const t = el.innerText.replace(/\s*\n+\s*/g, ". ").replace(/\s+/g, " ").replace(/([.!?:])\./g, "$1").trim();
      if (t) morceaux.push({ el, t });
    });
    return morceaux.map((m) => m.t.replace(/[.!?:]?$/, (x) => x || ".")).join(" ").slice(0, 1500);
  }
  function ecouter(bouton) {
    const sy = window.speechSynthesis;
    if (sy.speaking) { sy.cancel(); return; }
    const u = new SpeechSynthesisUtterance(texteALire());
    u.lang = "fr-FR"; u.rate = 0.92;
    const voix = sy.getVoices().find((v) => /^fr(-|_)FR/i.test(v.lang)) || sy.getVoices().find((v) => /^fr/i.test(v.lang));
    if (voix) u.voice = voix;
    if (bouton) { bouton.classList.add("parle"); u.onend = u.onerror = () => bouton.classList.remove("parle"); }
    sy.speak(u);
  }

  // Actions communes à tous les écrans
  app.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-action]");
    if (!b) return;
    const a = b.dataset.action;
    if (a === "retour") { if (history.length > 1) history.back(); else aller("#/"); }
    if (a === "ecouter") ecouter(b);
    if (a === "devoir-fait") {
      const d = etat.devoirs.find((x) => x.id === b.dataset.id);
      if (d) {
        d.fait = !d.fait;
        if (d.fait) M.nettoyer(etat); else M.planifierDevoir(etat, d);
        await sauver(); if (d.fait) toast("Devoir fait, bien joué !"); afficher();
      }
    }
    if (a === "ressenti") {
      const r = M.ressenti(etat, b.dataset.id, b.dataset.valeur);
      let plus = "";
      if (b.dataset.valeur === "pas" && etat.seances.some((x) => x.evalId === b.dataset.id && (x.statut === "comprise" || x.statut === "essayee")))
        plus = Pts.gagner(etat, "perseverance", 2, "A révisé, même si l'éval a été difficile", "ressenti-" + b.dataset.id) ? " +2 points de persévérance." : "";
      await sauver();
      aCelebrer = { options: { fleurNeuve: r.evenements.includes("fleur"), brancheNeuve: r.evenements.includes("branche") }, message: r.message + plus };
      afficher();
    }
    if (a === "voir-photo") ouvrirPhoto(b.dataset.id);
  });

  // ---------- Qui es-tu ? (plusieurs enfants sur le même appareil) ----------
  function ecranQuiEstCe() {
    const liste = S.listeProfils().filter((p) => p.prenom);
    app.innerHTML = `<div class="bienvenue"><div class="boite">
      <img class="logo" src="icons/sablier.svg" alt="">
      <h1>Qui es-tu ?</h1>
      <div class="qui-liste">${liste.map((p) => `<button class="qui" data-p="${p.id}"><span class="qui-initiale">${esc(p.prenom.charAt(0).toUpperCase())}</span><b>${esc(p.prenom)}</b>${p.classe ? `<span class="aide">${esc(p.classe)}</span>` : ""}</button>`).join("")}</div>
      <p class="aide" style="text-align:center;margin-top:14px">Chacun a son parcours, ses devoirs et ses points.</p></div></div>`;
    app.querySelector(".qui-liste").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) ouvrirProfil(b.dataset.p); });
  }
  async function ouvrirProfil(id) {
    etat = await S.choisirProfil(id);
    if (etat) { completer(etat); M.nettoyer(etat); await sauver(); }
    choixFait = true; parentOuvert = false; aCelebrer = null;
    history.replaceState(null, "", "#/");
    afficher();
  }

  // ---------- Bienvenue ----------
  function ecranBienvenue() {
    const autres = S.listeProfils().filter((p) => p.prenom && p.id !== S.profilActif());
    const TH = window.Parcours.THEMES;
    app.innerHTML = `
      <div class="bienvenue"><div class="boite">
        <img class="logo" src="icons/sablier.svg" alt="">
        <h1>Bienvenue !</h1>
        <p class="intro">Note tes évaluations et tes devoirs : l'application t'aide à les répartir, un petit morceau à la fois.</p>
        <ul class="regles carte carte-pad">
          <li>${I.feuille}<span><b>J'ai compris</b> : tu avances d'un pas sur ton parcours, jusqu'au trophée.</span></li>
          <li>${I.goutte}<span><b>Pas encore, mais j'ai essayé</b> : +1 d'énergie. À 10, tu fais un bond de 5 pas.</span></li>
          <li>${I.replacer}<span><b>Pas fait</b> : tu n'avances pas, et la séance est replacée un autre jour.</span></li>
        </ul>
        <form id="f-prenom">
          <label class="champ"><span>Comment tu t'appelles ?</span>
            <input type="text" name="prenom" maxlength="24" autocomplete="off" placeholder="Ton prénom" required></label>
          <div class="champ"><span>Tu es en quelle classe ?</span><div class="puces niveaux" id="classes">
            ${S.CLASSES.map((c) => `<button type="button" class="puce sans-point" data-c="${c}">${c}</button>`).join("")}</div></div>
          <div class="champ"><span>Choisis ta carte</span><div class="choix-theme" id="themes">
            ${Object.entries(TH).map(([k, t], i) => `<button type="button" class="theme ${i === 0 ? "actif" : ""}" data-t="${k}"><img src="${t.vignette}" alt=""><b>${t.nom}</b></button>`).join("")}</div></div>
          <p class="aide" id="err-bienvenue" style="color:var(--danger);margin-bottom:8px" hidden></p>
          <button class="btn btn-vert btn-plein">C'est parti !</button>
          ${autres.length ? `<button type="button" class="btn btn-clair btn-plein" id="annuler-profil" style="margin-top:8px">Annuler</button>` : ""}
        </form>
        <p class="aide" style="text-align:center;margin-top:14px">Tout reste sur cet appareil. Rien n'est envoyé sur Internet.</p>
      </div></div>`;
    let classe = null, theme = Object.keys(TH)[0];
    app.querySelector("#themes").addEventListener("click", (e) => {
      const b = e.target.closest("[data-t]"); if (!b) return;
      theme = b.dataset.t;
      app.querySelectorAll("#themes .theme").forEach((x) => x.classList.toggle("actif", x === b));
    });
    const ann = app.querySelector("#annuler-profil");
    if (ann) ann.onclick = async () => { await S.supprimerProfil(S.profilActif()); await ouvrirProfil(autres[0].id); };
    app.querySelector("#classes").addEventListener("click", (e) => {
      const b = e.target.closest("[data-c]"); if (!b) return;
      classe = b.dataset.c;
      app.querySelectorAll("#classes .puce").forEach((x) => x.classList.toggle("actif", x === b));
    });
    app.querySelector("#f-prenom").addEventListener("submit", async (e) => {
      e.preventDefault();
      const prenom = e.target.prenom.value.trim();
      const err = app.querySelector("#err-bienvenue");
      if (!prenom) { err.textContent = "Écris ton prénom."; err.hidden = false; return; }
      if (!classe) { err.textContent = "Choisis ta classe."; err.hidden = false; return; }
      etat = etat || S.etatVide();
      completer(etat);
      etat.prenom = prenom;
      etat.profil = { classe };
      S.adapterMatieres(etat);
      S.reglagesDeDepart(etat);
      etat.recompenses = Pts.catalogueDefaut(classe);
      etat.parcours = { coffres: 0, trophees: 0, objectif: null, theme };
      choixFait = true;
      await sauver();
      aller("#/");
      afficher();
    });
  }

  // ---------- Accueil ----------
  function ligneSeance(s, aujourdhui, rattrapage) {
    const c = M.cible(etat, s); if (!c) return "";
    const m = matiere(c.matiereId);
    const meth = M.methode(s);
    const { rang, total } = M.numeroSeance(etat, s);
    const echeance = c.genre === "eval" ? `éval. ${O.quand(c.date, aujourdhui)}` : `à rendre ${O.quand(c.date, aujourdhui)}`;
    const info = rattrapage ? `Prévue ${O.quand(s.date, aujourdhui)} · ${echeance}` : `${esc(meth.court)} · ${echeance} · ${rang}/${total}`;
    return `<a class="ligne" href="#/seance/${s.id}" style="--couleur:${m.couleur}">
      <div class="t"><span class="tag">${esc(m.nom)}${c.genre === "devoir" ? " · devoir" : ""}</span><h3>${esc(c.titre)}</h3><p>${info}</p></div>
      <span class="btn-seance">${rattrapage ? "Répondre" : (s.duree || 20) + " min"}</span></a>`;
  }
  function ligneDevoir(d, aujourdhui) {
    const m = matiere(d.matiereId);
    const n = O.ecart(aujourdhui, d.pour);
    return `<div class="ligne" style="--couleur:${m.couleur}">
      <a class="t" href="#/devoir/${d.id}" style="color:inherit;text-decoration:none"><span class="tag">${esc(m.nom)} · ${n === 0 ? "pour aujourd'hui" : "pour " + O.quand(d.pour, aujourdhui)}</span>
      <h3>${esc(d.quoi)}</h3></a>
      <button class="case ${d.fait ? "cochee" : ""}" data-action="devoir-fait" data-id="${d.id}" aria-label="Marquer comme fait">${d.fait ? I.coche : ""}</button></div>`;
  }

  function ecranAccueil() {
    const auj = O.aujourdhui();
    const j = etat.jardin;
    let cel = aCelebrer; aCelebrer = null;
    const eng = Pts.verifierEngagements(etat, auj);
    if (eng.length) { sauver(); if (!cel) cel = { options: {}, message: `Tu as tenu tes engagements de la semaine (${eng[0].taux} % des séances prévues) : +5 points de discipline !` }; }
    const duJour = M.seancesDuJour(etat, auj);
    const retard = M.seancesARattraper(etat, auj);
    const devoirs = M.devoirsAVoir(etat, auj);
    const ressentis = M.ressentisAttendus(etat, auj);
    const prochaines = M.evalsAVenir(etat, auj).slice(0, 4);
    const reste = 10 - j.gouttes;
    const sauvegardeAncienne = etat.evaluations.length + etat.devoirs.length > 0 &&
      (etat.reglages.derniereSauvegarde ? O.ecart(etat.reglages.derniereSauvegarde, auj) >= 7 : O.ecart(etat.creeLe, auj) >= 7);

    let html = entete(`L'aventure de <em>${esc(etat.prenom)}</em>`, O.dateLongue(auj))
      .replace("</h1>", `</h1>${S.listeProfils().filter((p) => p.prenom).length > 1 ? `<a class="changer-enfant" href="#/enfants" aria-label="Changer d'enfant" title="Changer d'enfant"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4L3 8l4 4"/><path d="M3 8h13"/><path d="M17 20l4-4-4-4"/><path d="M21 16H8"/></svg></a>` : ""}<a class="pastille-points" href="#/progres?vue=recompenses" aria-label="Mes points">${Pts.disponible(etat)} pt${Pts.disponible(etat) > 1 ? "s" : ""}</a>`);
    const evParcours = window.Parcours.verifier(etat, auj);
    const pos = window.Parcours.position(etat);
    const objectif = etat.parcours.objectif && etat.recompenses.find((x) => x.id === etat.parcours.objectif && x.active);
    const avantCoffre = 5 - (pos.ici % 5), avantTrophee = window.Parcours.PAS_PAR_CARTE - pos.ici;
    html += `<div class="grille"><section class="colonne-jardin" aria-label="Mon parcours">
      <div class="carte carte-parcours"><div id="parcours"></div>
        <div class="parcours-infos">
          <div class="pi"><b>${avantTrophee <= 5 && avantCoffre === avantTrophee ? "Trophée" : O.pluriel(avantCoffre, "pas", "pas")}</b><span>${avantTrophee <= 5 && avantCoffre === avantTrophee ? "en vue !" : "avant le prochain coffre"}</span></div>
          <div class="pi"><b>Trophée : ${O.pluriel(avantTrophee, "pas", "pas")}</b>${objectif ? `<span>${esc(objectif.nom)}</span>` : `<button class="lien" data-action="objectif">Choisir ma récompense</button>`}</div>
          <div class="pi"><b>Énergie ${j.gouttes}/10</b><div class="jauge"><i style="width:${j.gouttes * 10}%"></i></div><span>à 10 : bond de 5 pas</span></div>
        </div>
        <p class="encouragement">Carte ${pos.numero} · ${O.pluriel(pos.ici, "pas", "pas")} sur ${window.Parcours.PAS_PAR_CARTE}. Chaque séance te fait avancer, et on ne recule jamais.</p>
      </div></section><section>`;

    for (const ev of ressentis) {
      const m = matiere(ev.matiereId);
      html += `<div class="bandeau bandeau-vert" style="margin-bottom:10px"><div class="t">
        <b>Ton éval de ${esc(m.nom)} (${esc(ev.chapitre)}), comment ça s'est passé ?</b>
        <div class="choix-ressenti">
          <button class="btn btn-vert btn-petit" data-action="ressenti" data-id="${ev.id}" data-valeur="bien">Bien</button>
          <button class="btn btn-clair btn-petit" data-action="ressenti" data-id="${ev.id}" data-valeur="plutot">Plutôt bien</button>
          <button class="btn btn-clair btn-petit" data-action="ressenti" data-id="${ev.id}" data-valeur="pas">Pas terrible</button>
        </div></div></div>`;
    }

    const nonLus = (etat.messagesParent || []).filter((m) => !m.lu);
    if (nonLus.length) html += `<a class="bandeau bandeau-vert" href="#/progres" style="margin-bottom:12px;color:inherit;text-decoration:none"><div class="t"><b>Un message de tes parents</b><br><span class="aide">${esc(nonLus[nonLus.length - 1].texte || "Bravo pour tes efforts !")}</span></div>${I.fleche}</a>`;
    if (bilanAFaire(auj)) html += `<a class="bandeau bandeau-jaune" href="#/bilan" style="margin-bottom:12px;color:inherit;text-decoration:none"><div class="t"><b>Mon bilan de la semaine</b><br><span class="aide">5 petites questions pour voir ce qui a marché. +5 points.</span></div>${I.fleche}</a>`;
    for (const ex of (etat.examens || []).filter((x) => x.fin && O.ecart(auj, x.fin) >= 0)) {
      const sv = M.suiviExamen(etat, ex), n = O.ecart(auj, ex.debut);
      html += `<a class="bandeau bandeau-vert compte-rebours" href="#/examen/${ex.id}" style="margin-bottom:12px;color:inherit;text-decoration:none">
        <div class="cr-jours"><b>${n > 0 ? n : "J"}</b><small>${n > 1 ? "jours" : n === 1 ? "jour" : "aujourd'hui"}</small></div>
        <div class="t"><b>${esc(ex.nom)}</b><br><span class="aide">${sv.faites}/${sv.total} séances faites</span>
        <div class="barre-prog" style="margin:6px 0 0"><i style="width:${sv.total ? 100 * sv.faites / sv.total : 0}%;background:var(--vert)"></i></div></div>${I.fleche}</a>`;
    }
    if (M.rituelAFaire(etat, auj)) {
      html += `<a class="bandeau bandeau-jaune rituel" href="#/semaine?etape=1" style="margin-bottom:12px;color:inherit;text-decoration:none">
        <div class="t"><b>C'est le moment : je prépare ma semaine !</b><br><span class="aide">6 petites étapes, avec un parent. Environ 15 minutes.</span></div>${I.fleche}</a>`;
    }
    // Ma mission du jour
    const faitesAuj = etat.seances.filter((x) => x.faiteLe === auj && (x.statut === "comprise" || x.statut === "essayee")).length;
    const totalAuj = faitesAuj + duJour.length;
    html += `<div class="section-titre"><h2>Ma mission du jour</h2><span>${totalAuj ? `${faitesAuj}/${totalAuj} faite${faitesAuj > 1 ? "s" : ""}` : ""}</span></div>`;
    if (duJour.length) {
      html += `<div class="carte mission">
        ${totalAuj > 1 ? `<div class="barre-prog" style="margin:12px 14px 2px"><i style="width:${100 * faitesAuj / totalAuj}%;background:var(--vert)"></i></div>` : ""}
        <p class="aide" style="padding:10px 14px 0">${faitesAuj ? "Bravo, continue ! " : ""}Choisis par quoi tu commences, puis une seule tâche à la fois.</p>
        ${duJour.map((x) => ligneSeance(x, auj)).join("")}</div>
        <div class="rangee-boutons" style="margin-top:10px"><a class="btn btn-jaune btn-petit" href="#/coach">Je n'ai pas envie de commencer</a><a class="btn btn-clair btn-petit" href="#/semaine?etape=1">Je prépare ma semaine</a></div>`;
    } else if (totalAuj) {
      html += `<div class="carte vide">Mission du jour terminée. Bravo, profite de ton temps libre !</div>`;
      if (!(etat.bilansJour || []).some((b) => b.le === auj)) html += `<div class="carte carte-pad" id="bilan-jour" style="margin-top:10px"><b>Petit bilan du jour</b> <span class="aide">(facultatif)</span>
        <p class="aide" style="margin:8px 0 4px">Ma concentration aujourd'hui :</p><div class="puces niveaux" data-q="concentration"><button class="puce sans-point" data-v="1">difficile</button><button class="puce sans-point" data-v="2">moyenne</button><button class="puce sans-point" data-v="3">bonne</button></div>
        <p class="aide" style="margin:10px 0 4px">Comment je me sens :</p><div class="puces niveaux" data-q="ressenti"><button class="puce sans-point" data-v="1">pas top</button><button class="puce sans-point" data-v="2">ça va</button><button class="puce sans-point" data-v="3">content(e)</button></div>
        <label class="champ" style="margin:10px 0 8px"><span style="font-weight:500">Ce qui m'a posé problème (si tu veux)</span><input type="text" id="bj-pb" maxlength="140"></label>
        <button class="btn btn-vert btn-petit" id="bj-ok">Enregistrer</button></div>`;
    } else {
      html += `<div class="carte vide">${etat.evaluations.length + etat.devoirs.length ? "Rien de prévu aujourd'hui. Profite !" : "Ajoute ton premier devoir ou ta première évaluation avec le bouton <b>+</b>."}</div>`;
    }

    if (retard.length) {
      html += `<div class="section-titre"><h2>À rattraper</h2><span>dis-moi si tu l'as fait</span></div>`;
      html += `<div class="carte">${retard.map((s) => ligneSeance(s, auj, true)).join("")}</div>`;
    }
    if (devoirs.length) {
      html += `<div class="section-titre"><h2>Devoirs à rendre</h2><span>rappel 2 jours avant</span></div>`;
      html += `<div class="carte">${devoirs.map((d) => ligneDevoir(d, auj)).join("")}</div>`;
    }
    if (prochaines.length) {
      html += `<div class="section-titre"><h2>Prochaines évaluations</h2></div><div class="carte">`;
      for (const ev of prochaines) {
        const m = matiere(ev.matiereId), { jour, mois } = O.jourMois(ev.date);
        html += `<a class="ligne" href="#/eval/${ev.id}" style="--couleur:${m.couleur}">
          <div class="pastille-date"><b>${jour}</b><small>${mois}</small></div>
          <div class="t"><span class="tag">${esc(m.nom)}</span><h3>${esc(ev.chapitre)}</h3></div>
          <span class="niveau ${ev.niveau}">${ev.niveau}</span></a>`;
      }
      html += `</div>`;
    }
    if (sauvegardeAncienne) {
      html += `<a class="bandeau bandeau-jaune" href="#/parent" style="margin-top:16px;color:inherit;text-decoration:none">
        <div class="t"><b>Pensez à sauvegarder</b><br><span class="aide">Pour les parents : une sauvegarde évite de tout perdre si l'appareil change.</span></div>${I.fleche}</a>`;
    }
    html += `</section></div>`;
    app.innerHTML = html;
    window.Parcours.dessiner(app.querySelector("#parcours"), etat, { depuis: etat.parcours.vu });
    if (etat.parcours.vu !== pos.pas) { etat.parcours.vu = pos.pas; sauver(); }
    const troph = evParcours.find((x) => x.type === "trophee"), nbCoffres = evParcours.filter((x) => x.type === "coffre").length;
    if (troph) { sauver(); confettis(); D.informer("Trophée atteint !", troph.recompense ? `Bravo ! Ta récompense « ${troph.recompense} » est demandée : un parent va la valider avec toi. Une nouvelle carte commence.` : "Bravo, tu as atteint l'arrivée ! Une nouvelle carte commence. Pense à choisir la récompense de ton prochain trophée."); }
    else if (nbCoffres) { sauver(); confettis(); toast(`Coffre ouvert ! +${2 * nbCoffres} points d'assiduité.` + (cel && cel.message ? " " + cel.message : ""), 6000); cel = null; }
    if (cel && cel.message) toast(cel.message, 6000);
    const bObj = app.querySelector("[data-action=objectif]");
    if (bObj) bObj.onclick = () => choisirObjectif();
    const bj = app.querySelector("#bilan-jour");
    if (bj) {
      const rep = {};
      bj.querySelectorAll("[data-q]").forEach((g) => g.onclick = (e) => { const b = e.target.closest("[data-v]"); if (!b) return; rep[g.dataset.q] = +b.dataset.v; g.querySelectorAll(".puce").forEach((x) => x.classList.toggle("actif", x === b)); });
      bj.querySelector("#bj-ok").onclick = async () => {
        etat.bilansJour.push({ le: auj, concentration: rep.concentration || null, ressenti: rep.ressenti || null, probleme: bj.querySelector("#bj-pb").value.trim() });
        await sauver(); toast("Merci ! C'est noté."); afficher();
      };
    }
  }

  function confettis() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const z = document.createElement("div"); z.className = "confettis";
    const couleurs = ["#FFD54A", "#C4507A", "#3D7CC9", "#5FA67A", "#F49D84", "#9B6BD6"];
    for (let i = 0; i < 40; i++) { const c = document.createElement("i"); c.style.left = Math.random() * 100 + "%"; c.style.background = couleurs[i % couleurs.length]; c.style.animationDelay = Math.random() * 0.4 + "s"; c.style.transform = `rotate(${Math.random() * 360}deg)`; z.appendChild(c); }
    document.body.appendChild(z); setTimeout(() => z.remove(), 2600);
  }

  async function choisirObjectif() {
    const actives = etat.recompenses.filter((x) => x.active);
    if (!actives.length) return D.informer("Pas encore de récompenses", "Demande à un parent de choisir des récompenses dans l'espace parent.");
    const r = await D.ouvrir({
      titre: "Ma récompense au trophée", texte: "Quand tu atteindras le trophée, cette récompense sera demandée à tes parents (sans dépenser tes points).",
      html: `<div class="choix-objectif">${actives.map((x, i) => `<label class="case-texte"><input type="radio" name="obj" value="${x.id}" ${i === 0 ? "checked" : ""}> ${esc(x.nom)}</label>`).join("")}</div>`,
      boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Choisir", valeur: "ok", style: "vert" }],
    });
    if (r.bouton !== "ok") return;
    const choisi = document.querySelector(".choix-objectif input:checked") || null;
    etat.parcours.objectif = r.valeurs.obj || (choisi && choisi.value) || actives[0].id;
    await sauver(); afficher();
  }

  // ---------- Formulaire : évaluation ou devoir ----------
  async function ecranFormulaire(type, id, params) {
    const estEval = type !== "devoir";
    const existant = id ? (estEval ? evalDe(id) : etat.devoirs.find((d) => d.id === id)) : null;
    if (id && !existant) return aller("#/");
    const auj = O.aujourdhui();
    const brouillon = existant
      ? JSON.parse(JSON.stringify(existant))
      : estEval ? { matiereId: "", chapitre: "", date: "", niveau: "moyen", cours: { texte: "", photos: [] } }
                : { matiereId: "", quoi: "", pour: "", genre: "exercice", duree: null, difficulte: "moyen", cours: { texte: "", photos: [] } };
    if (!estEval && !M.DEVOIRS[brouillon.genre]) brouillon.genre = "exercice";
    const photosAjoutees = []; // à supprimer si on annule
    const photosRetirees = []; // à supprimer si on enregistre

    const titre = existant ? (estEval ? "Modifier l'évaluation" : "Modifier le devoir") : "Ajouter";
    let html = entete(titre, "", true) + `<div class="etroit">`;
    if (!existant) html += `<div class="segment" role="tablist">
        <button class="${estEval ? "actif" : ""}" data-type="eval" role="tab">Évaluation</button>
        <button class="${!estEval ? "actif" : ""}" data-type="devoir" role="tab">Devoir</button>
        ${etat.profil && etat.profil.classe === "3e" ? `<button data-type="brevet" role="tab">Brevet blanc</button>` : ""}</div>`;
    html += `<form id="form" novalidate>
      <div class="champ"><span>Matière</span><div class="puces" id="matieres">
        ${etat.matieres.filter((m) => !m.cachee).map((m) => `<button type="button" class="puce ${brouillon.matiereId === m.id ? "actif" : ""}" data-m="${m.id}" style="--couleur:${m.couleur}">${esc(m.nom)}</button>`).join("")}
      </div></div>`;
    if (estEval) {
      html += `<label class="champ"><span>Chapitre</span><input type="text" name="chapitre" maxlength="80" value="${esc(brouillon.chapitre)}" placeholder="Ex. : le théorème de Pythagore"></label>
        <label class="champ"><span>Date de l'évaluation</span><input type="date" name="date" min="${auj}" value="${brouillon.date}"></label>
        <div class="champ"><span>Pour toi, ce chapitre est…</span><div class="puces niveaux" id="niveaux">
          ${["facile", "moyen", "difficile"].map((n) => `<button type="button" class="puce sans-point ${brouillon.niveau === n ? "actif" : ""}" data-n="${n}">${n}</button>`).join("")}
        </div><p class="aide" style="margin-top:6px">Difficile = une séance en plus, on commence plus tôt.</p></div>`;
    } else {
      html += `<label class="champ"><span>Quoi faire</span><input type="text" name="quoi" maxlength="120" value="${esc(brouillon.quoi)}" placeholder="Ex. : exercice 4 page 52"></label>
        <label class="champ"><span>Pour quand</span><input type="date" name="pour" min="${auj}" value="${brouillon.pour}"></label>
        <div class="champ"><span>C'est quel genre de devoir ?</span><div class="puces niveaux" id="genres">
          ${M.devoirsPour(etat).map((k) => [k, M.DEVOIRS[k]]).map(([k, g]) => `<button type="button" class="puce sans-point ${brouillon.genre === k ? "actif" : ""}" data-g="${k}">${g.nom}</button>`).join("")}
        </div><p class="aide" id="aide-genre" style="margin-top:6px">${M.DEVOIRS[brouillon.genre].aide}</p>
        <p class="aide" style="margin-top:4px">Un contrôle à préparer ? Choisis plutôt « Évaluation » en haut.</p></div>
        <label class="champ"><span>Combien de temps ça va te prendre, à peu près ?</span>
          <select name="duree" style="width:100%;border:1px solid var(--bord);background:var(--carte);border-radius:var(--rayon-petit);padding:12px;min-height:48px;font-size:1rem">
            <option value="">Je ne sais pas (environ ${M.dureeDevoir(etat, brouillon.genre)} min)</option>
            ${M.DUREES_POSSIBLES.map((m) => `<option value="${m}" ${brouillon.duree === m ? "selected" : ""}>${m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) : "")}</option>`).join("")}
          </select><p class="aide" style="margin-top:6px">Pas grave si tu te trompes : tu apprendras à estimer au fil des semaines.</p></label>
        <div class="champ"><span>Pour toi, ce devoir est…</span><div class="puces niveaux" id="difficulte">
          ${["facile", "moyen", "difficile"].map((n) => `<button type="button" class="puce sans-point ${brouillon.difficulte === n ? "actif" : ""}" data-d="${n}">${n}</button>`).join("")}
        </div><p class="aide" style="margin-top:6px">Difficile = on commence un jour plus tôt.</p></div>`;
    }
    html += `<div class="champ"><span>Le cours ou l'énoncé <small style="font-weight:400;color:var(--encre-douce)">(facultatif)</small></span>
        <p class="aide" style="margin-bottom:8px">Prends en photo ta leçon ou ton exercice, ou écris-le. Tu l'auras sous les yeux pendant tes révisions.</p>
        <div class="vignettes" id="vignettes"></div>
        <label class="btn btn-clair btn-petit" style="margin-bottom:10px">${I.photo} Ajouter une photo
          <input type="file" accept="image/*" id="ajout-photo" hidden></label>
        <textarea name="texte" maxlength="6000" placeholder="Ou écris ici ce qu'il faut retenir…" style="width:100%;border:1px solid var(--bord);border-radius:var(--rayon-petit);padding:12px;min-height:110px">${esc(brouillon.cours.texte)}</textarea>
      </div>
      <p id="erreur" class="aide" style="color:var(--danger);margin-bottom:10px" hidden></p>
      <button class="btn btn-vert btn-plein" type="submit">${existant ? "Enregistrer" : estEval ? "Créer mon planning de révision" : "Ajouter le devoir"}</button>
    </form></div>`;
    app.innerHTML = html;

    const form = app.querySelector("#form");
    app.querySelectorAll(".segment button").forEach((b) => b.addEventListener("click", () => {
      nettoyerPhotos(photosAjoutees);
      if (b.dataset.type === "brevet") { history.replaceState(null, "", "#/brevet"); afficher(); return; }
      history.replaceState(null, "", "#/ajouter?type=" + b.dataset.type + (params && params.get("retour") ? "&retour=" + params.get("retour") : "")); afficher();
    }));
    app.querySelector("#matieres").addEventListener("click", (e) => {
      const b = e.target.closest("[data-m]"); if (!b) return;
      brouillon.matiereId = b.dataset.m;
      app.querySelectorAll("#matieres .puce").forEach((x) => x.classList.toggle("actif", x === b));
    });
    const gen = app.querySelector("#genres");
    if (gen) gen.addEventListener("click", (e) => {
      const b = e.target.closest("[data-g]"); if (!b) return;
      brouillon.genre = b.dataset.g;
      gen.querySelectorAll(".puce").forEach((x) => x.classList.toggle("actif", x === b));
      app.querySelector("#aide-genre").textContent = M.DEVOIRS[brouillon.genre].aide;
      const opt = app.querySelector("select[name=duree] option[value='']");
      if (opt) opt.textContent = `Je ne sais pas (environ ${M.dureeDevoir(etat, brouillon.genre)} min)`;
    });
    const dif = app.querySelector("#difficulte");
    if (dif) dif.addEventListener("click", (e) => {
      const b = e.target.closest("[data-d]"); if (!b) return;
      brouillon.difficulte = b.dataset.d;
      dif.querySelectorAll(".puce").forEach((x) => x.classList.toggle("actif", x === b));
    });
    const niv = app.querySelector("#niveaux");
    if (niv) niv.addEventListener("click", (e) => {
      const b = e.target.closest("[data-n]"); if (!b) return;
      brouillon.niveau = b.dataset.n;
      niv.querySelectorAll(".puce").forEach((x) => x.classList.toggle("actif", x === b));
    });

    async function dessinerVignettes() {
      const zone = app.querySelector("#vignettes");
      if (!zone) return;
      let h = "";
      for (const pid of brouillon.cours.photos) {
        const u = await window.Photos.url(pid);
        h += `<div class="vignette"><img src="${u || ""}" alt="Photo du cours" data-action="voir-photo" data-id="${pid}">
          <button type="button" class="suppr" data-suppr="${pid}" aria-label="Retirer la photo">✕</button></div>`;
      }
      zone.innerHTML = h;
    }
    app.querySelector("#vignettes").addEventListener("click", (e) => {
      const pid = e.target.dataset.suppr; if (!pid) return;
      brouillon.cours.photos = brouillon.cours.photos.filter((x) => x !== pid);
      photosRetirees.push(pid);
      dessinerVignettes();
    });
    app.querySelector("#ajout-photo").addEventListener("change", async (e) => {
      const f = e.target.files[0]; e.target.value = "";
      if (!f) return;
      if (brouillon.cours.photos.length >= 8) return toast("8 photos maximum par devoir ou évaluation.");
      const blob = await window.Photos.editer(f);
      if (!blob) return;
      const pid = await S.ajouterPhoto(blob);
      photosAjoutees.push(pid);
      brouillon.cours.photos.push(pid);
      dessinerVignettes();
    });
    dessinerVignettes();

    // Si on quitte sans enregistrer, on supprime les photos ajoutées entre-temps.
    let enregistre = false;
    const quitter = () => { if (!enregistre) nettoyerPhotos(photosAjoutees); window.removeEventListener("hashchange", quitter); };
    window.addEventListener("hashchange", quitter);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = app.querySelector("#erreur");
      const montrer = (t) => { err.textContent = t; err.hidden = false; };
      brouillon.cours.texte = form.texte.value.trim();
      if (!brouillon.matiereId) return montrer("Choisis une matière.");
      if (estEval) {
        brouillon.chapitre = form.chapitre.value.trim();
        brouillon.date = form.date.value;
        if (!brouillon.chapitre) return montrer("Écris le chapitre.");
        if (!brouillon.date) return montrer("Choisis la date de l'évaluation.");
        if (O.ecart(auj, brouillon.date) < 0) return montrer("Cette date est déjà passée.");
      } else {
        brouillon.quoi = form.quoi.value.trim();
        brouillon.pour = form.pour.value;
        brouillon.duree = form.duree.value ? +form.duree.value : null;
        if (!brouillon.quoi) return montrer("Écris ce qu'il faut faire.");
        if (!brouillon.pour) return montrer("Choisis pour quand.");
      }
      enregistre = true;
      for (const pid of photosRetirees) await S.supprimerPhoto(pid);
      let cible;
      if (estEval) {
        if (existant) {
          const changePlan = existant.date !== brouillon.date || existant.niveau !== brouillon.niveau;
          Object.assign(existant, brouillon);
          if (changePlan) M.planifier(etat, existant);
          cible = existant;
        } else {
          cible = { id: O.id(), creeLe: auj, ressenti: null, ...brouillon };
          etat.evaluations.push(cible);
          const crees = M.planifier(etat, cible);
          const pt = O.ecart(auj, cible.date) >= 3 && Pts.gagner(etat, "organisation", 1, "Éval notée à l'avance", "ajout-" + cible.id);
          toast((crees.length ? `${O.pluriel(crees.length, "séance")} de révision ${crees.length > 1 ? "sont prévues" : "est prévue"}.` : "L'éval est trop proche pour prévoir des séances.") + (pt ? " +1 point d'organisation." : ""));
        }
        await sauver();
        history.replaceState(null, "", params && params.get("retour") === "semaine" ? "#/semaine?etape=1" : "#/eval/" + cible.id); afficher();
      } else {
        if (existant) {
          const changePlan = existant.pour !== brouillon.pour || existant.genre !== brouillon.genre || existant.duree !== brouillon.duree || existant.difficulte !== brouillon.difficulte;
          Object.assign(existant, brouillon); cible = existant;
          if (changePlan) M.planifierDevoir(etat, existant);
        } else {
          cible = { id: O.id(), creeLe: auj, fait: false, ...brouillon }; etat.devoirs.push(cible);
          const crees = M.planifierDevoir(etat, cible);
          const pt = O.ecart(auj, cible.pour) >= 3 && Pts.gagner(etat, "organisation", 1, "Devoir noté à l'avance", "ajout-" + cible.id);
          toast((crees.length > 1 ? `Devoir découpé en ${crees.length} séances.` : crees.length ? `Une séance de ${crees[0].duree} min est prévue pour ce devoir.` : "C'est pour aujourd'hui : pas de séance prévue.") + (pt ? " +1 point d'organisation." : ""));
        }
        await sauver();
        history.replaceState(null, "", params && params.get("retour") === "semaine" ? "#/semaine?etape=1" : "#/devoir/" + cible.id); afficher();
      }
    });
  }

  async function nettoyerPhotos(liste) { for (const pid of liste.splice(0)) await S.supprimerPhoto(pid); }

  // Le cours joint (photos + texte), affiché en lecture
  // Le cours joint (photos + texte) et les boutons d'aide de l'IA. `ref` = "eval:ID" ou "devoir:ID".
  async function blocCours(cours, ref) {
    const aCours = cours && (cours.texte || cours.photos.length);
    let h = "";
    if (aCours) {
      h += `<div class="section-titre"><h2>Mon cours</h2><span>touche une photo pour l'agrandir</span></div><div class="carte carte-pad">`;
      if (cours.photos.length) {
        h += `<div class="vignettes">`;
        for (const pid of cours.photos) { const u = await window.Photos.url(pid); if (u) h += `<button class="vignette" data-action="voir-photo" data-id="${pid}"><img src="${u}" alt="Photo du cours"></button>`; }
        h += `</div>`;
      }
      if (cours.texte) h += `<div class="cours-texte">${esc(cours.texte)}</div>`;
      h += `</div>`;
    }
    if (ref) h += htmlBoutonsIA(ref, aCours);
    return h;
  }

  function htmlBoutonsIA(ref, aCours) {
    if (!iaDisponible()) return `<div class="bientot-ia">${I.etincelle}<span>Aide de l'IA : un parent peut l'activer dans l'espace parent.</span></div>`;
    const brevet = etat.profil && etat.profil.classe === "3e";
    const b = (mode, libelle, aide) => `<a class="bouton-ia" href="#/ia?mode=${mode}&cible=${ref}"><b>${libelle}</b><span>${aide}</span></a>`;
    return `<div class="section-titre"><h2>Aide de l'IA</h2><span>${etat.ia.mode === "copier" || S.estPrimaire(etat.profil.classe) ? "avec un parent" : "avec Internet"}</span></div><div class="grille-ia">
      ${b("expliquer", "M'aider à comprendre", "Ton cours expliqué autrement")}
      ${b("fiche", "Fiche à trous", "Une fiche à compléter toi-même")}
      ${brevet ? b("brevet", "Questions type brevet", "S'entraîner sur ce cours") : ""}
      ${b("interroger", "Interroge-moi", "Vérifier ce que tu as retenu")}</div>
      ${aCours ? "" : `<p class="aide" style="margin-top:6px">Ajoute ton cours (photo ou texte) pour une aide plus précise.</p>`}`;
  }
  const iaDisponible = () => !!(etat.ia && etat.ia.actif && (etat.ia.mode === "copier" || etat.ia.url));

  async function ouvrirPhoto(pid) {
    const u = await window.Photos.url(pid);
    if (!u) return;
    const v = document.createElement("div");
    v.className = "visionneuse";
    v.innerHTML = `<img src="${u}" alt="Photo du cours"><button class="btn btn-jaune btn-petit">Fermer</button>`;
    v.addEventListener("click", () => v.remove());
    document.body.appendChild(v);
  }

  function listeSeances(seances, auj) {
    const STATUTS = { comprise: "fait", essayee: "essayé", sautee: "pas fait" };
    let html = `<div class="carte">`;
    for (const s of seances) {
      const { jour, mois } = O.jourMois(s.date);
      const fini = s.statut !== "prevue";
      html += `<${fini ? "div" : "a"} class="ligne" ${fini ? "" : `href="#/seance/${s.id}"`}>
        <div class="pastille-date"><b>${jour}</b><small>${mois}</small></div>
        <div class="t"><h3>${esc(M.methode(s).titre)}</h3><p>${O.quand(s.date, auj)}${s.deplacements ? " · replacée" : ""}</p></div>
        ${fini ? `<span class="statut ${s.statut}">${STATUTS[s.statut]}</span>` : I.fleche}</${fini ? "div" : "a"}>`;
    }
    return html + `</div>`;
  }

  // ---------- Détail d'une évaluation ----------
  async function ecranEval(id) {
    const ev = evalDe(id); if (!ev) return aller("#/planning");
    const auj = O.aujourdhui(), m = matiere(ev.matiereId);
    const seances = etat.seances.filter((s) => s.evalId === ev.id && s.statut !== "annulee");
    let html = entete(esc(ev.chapitre), `<span style="color:${m.couleur}">${esc(m.nom)}</span> · éval. ${O.dateLongue(ev.date)}`, true);
    html += ev.examenId ? `<div class="etroit"><p style="margin-bottom:6px"><a class="btn btn-clair btn-petit" href="#/examen/${ev.examenId}">Voir tout mon ${esc((etat.examens.find((x) => x.id === ev.examenId) || {}).nom || "brevet blanc")}</a></p>`
      : `<div class="etroit"><p style="margin-bottom:6px"><span class="niveau ${ev.niveau}">${ev.niveau}</span></p>`;
    if (ev.examenId && ev.chapitres && ev.chapitres.length) html += `<div class="section-titre"><h2>Mes chapitres</h2><span>${O.ecart(auj, ev.date) < 0 ? "coche ceux à retravailler" : ""}</span></div>
      <div class="carte">${ev.chapitres.map((c, i) => `<div class="ligne"><div class="t"><h3>${esc(c.titre)}</h3></div>${O.ecart(auj, ev.date) < 0 ? `<button class="mini texte ${c.aRetravailler ? "accorder" : ""}" data-retravail="${i}">${c.aRetravailler ? "À retravailler" : "Ça va"}</button>` : ""}</div>`).join("")}</div>`;
    html += `<div class="section-titre"><h2>Mes séances de révision</h2><span>${O.pluriel(seances.length, "séance")}</span></div>`;
    if (seances.length) {
      html += listeSeances(seances, auj);
    } else html += `<div class="carte vide">Pas de séance : l'évaluation était trop proche.</div>`;
    html += await blocCours(ev.cours, "eval:" + ev.id);
    html += `<div class="pile" style="margin-top:20px">
      <button class="btn btn-jaune" data-action="agenda">Ajouter à mon agenda</button>
      <a class="btn btn-clair" href="${ev.examenId ? "#/brevet/" + ev.examenId : "#/modifier/eval/" + ev.id}">Modifier</a>
      <button class="btn btn-danger" data-action="supprimer-eval">Supprimer cette évaluation</button></div></div>`;
    app.innerHTML = html;
    app.querySelectorAll("[data-retravail]").forEach((b) => b.onclick = async () => { const c = ev.chapitres[+b.dataset.retravail]; c.aRetravailler = !c.aRetravailler; await sauver(); afficher(); });
    app.querySelector('[data-action="agenda"]').onclick = () => exporterAgenda(true);
    app.querySelector('[data-action="supprimer-eval"]').onclick = async () => {
      if (!(await D.confirmer("Supprimer cette évaluation ?", "Ses séances prévues seront supprimées. Les pas déjà faits sur ton parcours restent.", "Supprimer", "danger"))) return;
      for (const pid of ev.cours.photos) await S.supprimerPhoto(pid);
      etat.evaluations = etat.evaluations.filter((x) => x.id !== ev.id);
      etat.seances = etat.seances.filter((s) => !(s.evalId === ev.id && s.statut === "prevue"));
      await sauver(); history.replaceState(null, "", "#/planning"); afficher();
    };
  }

  // ---------- Détail d'un devoir ----------
  async function ecranDevoir(id) {
    const d = etat.devoirs.find((x) => x.id === id); if (!d) return aller("#/planning");
    const m = matiere(d.matiereId);
    let html = entete(esc(d.quoi), `<span style="color:${m.couleur}">${esc(m.nom)}</span> · pour ${O.dateLongue(d.pour)}`, true);
    const auj = O.aujourdhui();
    const seances = etat.seances.filter((s) => s.devoirId === d.id && s.statut !== "annulee");
    const genre = M.DEVOIRS[d.genre] || M.DEVOIRS.petit;
    const av = M.avancement(etat, d);
    const ETATS = { pascommence: "Pas commencé", encours: "En cours", termine: "Terminé" };
    html += `<div class="etroit"><div class="carte ligne"><div class="t"><h3>${ETATS[av.etat]}${av.total && !d.fait ? ` · ${av.faites}/${av.total} étapes` : ""}</h3><p>${esc(genre.nom)} · ${d.duree || genre.duree} min environ · ${esc(d.difficulte || "moyen")}</p>
      ${av.total ? `<div class="barre-prog"><i style="width:${av.pct}%;background:var(--vert)"></i></div>` : ""}</div>
      <button class="case ${d.fait ? "cochee" : ""}" data-action="devoir-fait" data-id="${d.id}" aria-label="Marquer comme fait">${d.fait ? I.coche : ""}</button></div>`;
    if (seances.length) html += `<div class="section-titre"><h2>Mes étapes</h2><span>${O.pluriel(seances.length, "séance")} · ${seances.reduce((t, x) => t + (x.duree || 20), 0)} min en tout</span></div>` + listeSeances(seances, auj);
    html += await blocCours(d.cours, "devoir:" + d.id);
    html += `<div class="pile" style="margin-top:20px">
      ${seances.some((s) => s.statut === "prevue") ? `<button class="btn btn-jaune" data-action="agenda">Ajouter à mon agenda</button>` : ""}
      <a class="btn btn-clair" href="#/modifier/devoir/${d.id}">Modifier</a>
      <button class="btn btn-danger" data-action="supprimer-devoir">Supprimer ce devoir</button></div></div>`;
    app.innerHTML = html;
    const bAg = app.querySelector('[data-action="agenda"]'); if (bAg) bAg.onclick = () => exporterAgenda(true);
    app.querySelector('[data-action="supprimer-devoir"]').onclick = async () => {
      if (!(await D.confirmer("Supprimer ce devoir ?", "Ses étapes prévues seront supprimées. Les pas déjà faits sur ton parcours restent.", "Supprimer", "danger"))) return;
      for (const pid of d.cours.photos) await S.supprimerPhoto(pid);
      etat.devoirs = etat.devoirs.filter((x) => x.id !== d.id);
      etat.seances = etat.seances.filter((s) => !(s.devoirId === d.id && s.statut === "prevue"));
      await sauver(); history.replaceState(null, "", "#/planning"); afficher();
    };
  }

  // ---------- Séance ----------
  let minuteur = null;
  let memoMinuteur = null; // temps restant gardé pendant une pause
  async function ecranSeance(id, params) {
    const defi = params && +params.get("defi");
    const maintenant = new Date();
    const heureOuverture = `${String(maintenant.getHours()).padStart(2, "0")}:${String(maintenant.getMinutes()).padStart(2, "0")}`;
    const s = etat.seances.find((x) => x.id === id);
    if (!s || s.statut !== "prevue") return aller("#/");
    const c = M.cible(etat, s); if (!c) return aller("#/");
    const devoir = c.genre === "devoir";
    const m = matiere(c.matiereId), meth = M.methode(s);
    const auj = O.aujourdhui();
    const { rang, total } = M.numeroSeance(etat, s);
    let html = entete(esc(c.titre), `<span style="color:${m.couleur}">${esc(m.nom)}</span> · ${devoir ? "étape" : "séance"} ${rang}/${total} · ${devoir ? "à rendre" : "éval."} ${O.quand(c.date, auj)}`, true);
    html += `<div class="etroit">
      <div class="carte carte-pad"><h2 style="font-size:1.1rem;margin-bottom:4px">${esc(meth.titre)}</h2>
        <ol class="etapes">${meth.etapes.map((e) => `<li>${esc(e)}</li>`).join("")}</ol></div>
      <div class="carte carte-pad" style="margin-top:12px">
        ${defi ? `<div class="bandeau bandeau-jaune" style="margin-bottom:12px"><div class="t"><b>Défi ${defi} minute${defi > 1 ? "s" : ""}</b> : juste commencer. Après, c'est toi qui choisis.</div></div>` : `<a class="btn btn-clair btn-petit" href="#/coach?seance=${s.id}" style="margin-bottom:12px">Je n'ai pas envie de commencer</a>`}
        <div class="champ" style="margin-bottom:12px" ${defi ? "hidden" : ""}><span>Comment tu te sens ?</span><div class="puces niveaux" id="forme">
          <button class="puce sans-point actif" data-f="1">J'ai de l'énergie</button><button class="puce sans-point" data-f="0.75">Un peu de fatigue</button><button class="puce sans-point" data-f="0.5">Beaucoup de fatigue</button></div>
          <p class="aide" id="aide-forme" style="margin-top:6px" hidden></p></div>
        <div class="minuteur"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--vert-doux)" stroke-width="10"/>
          <circle id="arc" cx="60" cy="60" r="52" fill="none" stroke="var(--vert)" stroke-width="10" stroke-linecap="round" transform="rotate(-90 60 60)" stroke-dasharray="326.7" stroke-dashoffset="0"/>
          <foreignObject x="10" y="38" width="100" height="44"><div xmlns="http://www.w3.org/1999/xhtml" class="temps" id="temps" style="text-align:center">${String(defi || s.duree || 20).padStart(2, "0")}:00</div></foreignObject></svg></div>
        <div class="rangee-boutons"><button class="btn btn-vert" id="go">Lancer le minuteur</button><a class="btn btn-clair" id="pause" href="#/pause?apres=${s.id}">Faire une pause</a></div>
        <p class="aide" style="text-align:center;margin-top:8px">Une seule tâche à la fois. Le minuteur est facultatif.</p>
      </div>`;
    html += await blocCours(c.obj.cours, (c.genre === "eval" ? "eval:" : "devoir:") + c.obj.id);
    const verifs = devoir ? ["J'ai relu la consigne", "J'ai vérifié mon travail", "J'ai rangé mon travail dans mon sac"]
      : ["J'ai essayé de répondre sans regarder", "J'ai noté ce qui me pose encore problème"];
    html += `<div class="section-titre"><h2>Je vérifie mon travail</h2></div><div class="carte carte-pad">${verifs.map((v) => `<label class="case-texte"><input type="checkbox" class="verif" ${v.includes("sac") ? "data-sac" : ""}> ${v}</label>`).join("")}</div>`;
    html += `<div class="section-titre"><h2>Je valide mes efforts</h2></div>
      <div class="reponses">
        <button class="reponse compris" data-r="compris"><span class="ico">${I.feuille}</span><span><b>${devoir ? "C'est fait" : "J'ai compris"}</b><span>Tu avances d'un pas sur ton parcours.</span></span></button>
        <button class="reponse essaye" data-r="essaye"><span class="ico">${I.goutte}</span><span><b>${devoir ? "Commencé, mais pas fini" : "Pas encore, mais j'ai essayé"}</b><span>+1 d'énergie, et une séance de plus pour ${devoir ? "finir" : "revoir"}.</span></span></button>
        <button class="reponse pasfait" data-r="pasfait"><span class="ico">${I.replacer}</span><span><b>Pas fait</b><span>La séance est replacée un autre jour.</span></span></button>
      </div></div>`;
    app.innerHTML = html;

    // Minuteur de 20 minutes (calculé sur l'heure réelle : juste même si l'écran se met en veille)
    let DUREE = defi || s.duree || 20;
    if (defi) coachSeance = s.id;
    const reprise = memoMinuteur && memoMinuteur.id === s.id ? memoMinuteur : null;
    memoMinuteur = null;
    let fin = null, resteMs = reprise ? reprise.resteMs : DUREE * 60000;
    if (reprise) { DUREE = reprise.duree; }
    let moitieSignalee = false;
    const go = app.querySelector("#go"), temps = app.querySelector("#temps"), arc = app.querySelector("#arc");
    let verrou = null;
    function maj() {
      const r = fin ? Math.max(0, fin - Date.now()) : resteMs;
      const mn = Math.floor(r / 60000), sc = Math.floor((r % 60000) / 1000);
      temps.textContent = `${String(mn).padStart(2, "0")}:${String(sc).padStart(2, "0")}`;
      arc.setAttribute("stroke-dashoffset", (326.7 * (1 - r / (DUREE * 60000))).toFixed(1));
      if (fin && !moitieSignalee && DUREE >= 30 && r <= DUREE * 30000) { moitieSignalee = true; toast("La moitié est faite ! Une petite pause de 2 minutes si tu en as besoin."); }
      if (fin && r === 0) {
        clearInterval(minuteur); minuteur = null; fin = null; resteMs = 0; go.textContent = "Terminé !";
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        if (defi && DUREE === defi) {
          D.ouvrir({ titre: "Défi réussi !", texte: `Tu as tenu ${defi} minute${defi > 1 ? "s" : ""}. Le plus dur, c'est fait : tu as commencé. Tu continues ?`,
            boutons: [{ libelle: "Je m'arrête là", valeur: "stop" }, { libelle: "Je continue", valeur: "ok", style: "vert" }] }).then((rr) => {
            if (rr.bouton !== "ok") return;
            DUREE = s.duree || 20; resteMs = DUREE * 60000; fin = Date.now() + resteMs; go.textContent = "Suspendre";
            minuteur = setInterval(maj, 500); maj();
          });
        } else toast(`${DUREE} minutes, c'est fini ! Dis-moi comment ça s'est passé.`);
      }
    }
    go.onclick = async () => {
      if (fin) { resteMs = fin - Date.now(); fin = null; clearInterval(minuteur); minuteur = null; go.textContent = "Reprendre"; return; }
      if (resteMs <= 0) return;
      fin = Date.now() + resteMs; go.textContent = "Suspendre";
      minuteur = setInterval(maj, 500); maj();
      try { if (navigator.wakeLock) verrou = await navigator.wakeLock.request("screen"); } catch (e) { /* facultatif */ }
    };
    if (reprise) { maj(); go.textContent = "Reprendre"; }
    app.querySelector("#pause").addEventListener("click", () => {
      const reste = fin ? Math.max(0, fin - Date.now()) : resteMs;
      memoMinuteur = { id: s.id, resteMs: reste, duree: DUREE };
    });
    app.querySelector("#forme").addEventListener("click", (e) => {
      const b = e.target.closest("[data-f]"); if (!b) return;
      if (fin) { toast("Mets d'abord le minuteur en pause."); return; }
      app.querySelectorAll("#forme .puce").forEach((x) => x.classList.toggle("actif", x === b));
      const f = +b.dataset.f;
      DUREE = Math.max(10, Math.round((s.duree || 20) * f / 5) * 5);
      resteMs = DUREE * 60000; go.textContent = "Lancer le minuteur"; maj();
      const aide = app.querySelector("#aide-forme");
      aide.hidden = f === 1;
      aide.textContent = f === 0.5 ? `Fais juste une petite partie (${DUREE} min). Si c'est trop, repose-toi : réponds « Pas fait » et la séance sera replacée, sans souci.`
        : `Séance raccourcie à ${DUREE} min. Fais ce que tu peux, c'est déjà bien.`;
    });
    window.addEventListener("hashchange", function arret() { clearInterval(minuteur); minuteur = null; if (verrou) verrou.release().catch(() => {}); window.removeEventListener("hashchange", arret); });

    app.querySelector(".reponses").addEventListener("click", async (e) => {
      const b = e.target.closest("[data-r]"); if (!b) return;
      s.verifications = app.querySelectorAll(".verif:checked").length;
      const avant = { ...s };
      const r = M.repondre(etat, s.id, b.dataset.r);
      const gains = Pts.apresSeance(etat, avant, b.dataset.r, {
        verifications: s.verifications, nbVerifs: verifs.length,
        sac: !!app.querySelector(".verif[data-sac]:checked"),
        coach: coachSeance === s.id,
        initiative: avant.date === O.aujourdhui() && heureOuverture < (etat.reglages.heureRappel || "17:30"),
        devoirTermine: devoir && c.obj.fait,
      });
      if (coachSeance === s.id) coachSeance = null;
      await sauver();
      const message = (r.evenements.includes("branche") ? "Ton énergie est pleine : tu fais un bond de 5 pas sur ton parcours !" : r.message) + textePoints(gains);
      // Encore des missions aujourd'hui ? On propose la suite (ou une pause).
      if (M.seancesDuJour(etat, O.aujourdhui()).length && b.dataset.r !== "pasfait") {
        history.replaceState(null, "", "#/suite?msg=" + encodeURIComponent(message)); afficher(); return;
      }
      aCelebrer = { options: { feuilleNeuve: r.evenements.includes("feuille"), brancheNeuve: r.evenements.includes("branche") }, message };
      history.replaceState(null, "", "#/"); afficher();
    });
  }

  // Barres « Ma semaine » : minutes prévues / possibles pour les 7 prochains jours
  function htmlSemaine(auj) {
    const sem = M.semaine(etat, auj);
    return `<div class="carte carte-pad semaine" style="margin-bottom:16px"><div class="semaine-titre"><b>Ma semaine</b><span class="aide">minutes prévues / possibles</span></div><div class="semaine-jours">
      ${sem.map((j) => { const d = O.versDate(j.date); const h = j.capacite ? Math.min(100, 100 * j.minutes / j.capacite) : (j.minutes ? 100 : 0);
        return `<div class="sj ${j.date === auj ? "auj" : ""} ${j.minutes > j.capacite ? "trop" : ""} ${j.capacite === 0 ? "repos" : ""}"><div class="sj-barre"><i style="height:${h}%"></i></div>
          <b>${j.capacite === 0 && !j.minutes ? "repos" : j.minutes + "/" + j.capacite}</b><small>${O.JOURS[d.getDay()].slice(0, 3)}</small></div>`; }).join("")}
    </div></div>`;
  }

  // Liste jour par jour (séances, devoirs à rendre, évals) d'aujourd'hui à `jusqua` (exclu) ; outils = déplacer/réordonner.
  function htmlJours(auj, jusqua, outils) {
    const dansPeriode = (d) => O.ecart(auj, d) >= 0 && (!jusqua || O.ecart(d, jusqua) > 0);
    const jours = {};
    const ajouter = (d, h) => { (jours[d] = jours[d] || []).push(h); };
    const prevues = etat.seances.filter((s) => s.statut === "prevue" && dansPeriode(s.date));
    for (const s of prevues) {
      const c = M.cible(etat, s); if (!c) continue; const m = matiere(c.matiereId);
      const memeJour = prevues.filter((x) => x.date === s.date);
      const i = memeJour.indexOf(s);
      ajouter(s.date, `<div class="ligne ${outils ? "ligne-outils" : ""}" style="--couleur:${m.couleur}">
        <a class="t" href="#/seance/${s.id}" style="color:inherit;text-decoration:none"><span class="tag">${esc(m.nom)} · ${c.genre === "devoir" ? "devoir" : "révision"} ${s.duree || 20} min</span><h3>${esc(c.titre)}</h3><p>${esc(M.methode(s).court)}${s.choisieParEnfant ? " · placée par toi" : ""}</p></a>
        ${outils ? `<div class="outils-seance">
          ${memeJour.length > 1 ? `<button class="mini" data-action="monter" data-id="${s.id}" ${i === 0 ? "disabled" : ""} aria-label="Faire avant">↑</button><button class="mini" data-action="descendre" data-id="${s.id}" ${i === memeJour.length - 1 ? "disabled" : ""} aria-label="Faire après">↓</button>` : ""}
          <button class="mini texte" data-action="deplacer" data-id="${s.id}">Déplacer</button></div>` : ""}</div>`);
    }
    for (const d of etat.devoirs) if (!d.fait && dansPeriode(d.pour)) {
      const m = matiere(d.matiereId);
      ajouter(d.pour, `<a class="ligne" href="#/devoir/${d.id}" style="--couleur:${m.couleur}"><div class="t"><span class="tag">${esc(m.nom)} · devoir à rendre</span><h3>${esc(d.quoi)}</h3></div>${I.fleche}</a>`);
    }
    for (const ev of etat.evaluations) if (dansPeriode(ev.date)) {
      const m = matiere(ev.matiereId);
      ajouter(ev.date, `<a class="ligne" href="#/eval/${ev.id}" style="--couleur:${m.couleur};background:var(--jaune-doux)"><div class="t"><span class="tag">${esc(m.nom)} · évaluation</span><h3>${esc(ev.chapitre)}</h3></div><span class="niveau ${ev.niveau}">${ev.niveau}</span></a>`);
    }
    return Object.keys(jours).sort().map((d) => {
      const act = etat.dispo.activites && etat.dispo.activites[O.versDate(d).getDay()];
      return `<div class="jour"><div class="jour-titre ${d === auj ? "auj" : ""}">${d === auj ? "Aujourd'hui" : d === O.ajouterJours(auj, 1) ? "Demain" : O.dateLongue(d)}${act ? ` <span class="activite">· ${esc(act)}</span>` : ""}</div>
        <div class="carte">${jours[d].join("")}</div></div>`;
    }).join("");
  }

  function lierOutilsPlanning() {
    app.querySelectorAll("[data-action=monter],[data-action=descendre]").forEach((b) => b.onclick = async () => {
      M.reordonner(etat, b.dataset.id, b.dataset.action === "monter" ? -1 : 1); await sauver(); afficher();
    });
    app.querySelectorAll("[data-action=deplacer]").forEach((b) => b.onclick = () => dialogueDeplacer(b.dataset.id));
  }

  // ---------- Planning ----------
  function ecranPlanning(params) {
    const vue = params.get("vue") || "jours";
    const auj = O.aujourdhui();
    let html = entete("Mon planning", "", false);
    html += `<div class="etroit"><div class="segment" role="tablist">
      <button class="${vue === "jours" ? "actif" : ""}" data-vue="jours">Jour par jour</button>
      <button class="${vue === "liste" ? "actif" : ""}" data-vue="liste">Évals et devoirs</button></div>`;
    if (vue === "jours") {
      html += `<div class="rangee-boutons" style="margin-bottom:12px"><button class="btn btn-jaune btn-petit" data-action="agenda">Ajouter à mon agenda</button></div>`;
      html += htmlSemaine(auj);
      const jours = htmlJours(auj, null, true);
      if (!jours) html += `<div class="carte vide">Rien de prévu pour l'instant. Ajoute une évaluation ou un devoir avec le bouton <b>+</b>.</div>`;
      else html += `<p class="aide" style="margin:0 2px 10px">C'est ton planning : tu peux changer l'ordre ou déplacer une séance.</p>` + jours;
    } else {
      const avenir = M.evalsAVenir(etat, auj);
      const passees = etat.evaluations.filter((e) => O.ecart(auj, e.date) < 0).sort((a, b) => (a.date > b.date ? -1 : 1));
      const devoirs = etat.devoirs.slice().sort((a, b) => (a.pour < b.pour ? -1 : 1));
      const lEval = (ev) => { const m = matiere(ev.matiereId), { jour, mois } = O.jourMois(ev.date);
        return `<a class="ligne" href="#/eval/${ev.id}" style="--couleur:${m.couleur}"><div class="pastille-date"><b>${jour}</b><small>${mois}</small></div><div class="t"><span class="tag">${esc(m.nom)}</span><h3>${esc(ev.chapitre)}</h3></div>${I.fleche}</a>`; };
      html += `<div class="section-titre"><h2>Évaluations à venir</h2></div>`;
      html += avenir.length ? `<div class="carte">${avenir.map(lEval).join("")}</div>` : `<div class="carte vide">Aucune pour l'instant.</div>`;
      html += `<div class="section-titre"><h2>Devoirs</h2></div>`;
      html += devoirs.length ? `<div class="carte">${devoirs.map((d) => { const m = matiere(d.matiereId);
        return `<div class="ligne" style="--couleur:${m.couleur}"><a class="t" href="#/devoir/${d.id}" style="color:inherit;text-decoration:none"><span class="tag">${esc(m.nom)} · pour ${O.dateCourte(d.pour)}</span><h3>${esc(d.quoi)}</h3></a>
          <button class="case ${d.fait ? "cochee" : ""}" data-action="devoir-fait" data-id="${d.id}" aria-label="Fait">${d.fait ? I.coche : ""}</button></div>`; }).join("")}</div>` : `<div class="carte vide">Aucun devoir noté.</div>`;
      if (passees.length) html += `<div class="section-titre"><h2>Évaluations passées</h2></div><div class="carte">${passees.map(lEval).join("")}</div>`;
    }
    html += `</div>`;
    app.innerHTML = html;
    app.querySelectorAll("[data-vue]").forEach((b) => b.onclick = () => { history.replaceState(null, "", "#/planning?vue=" + b.dataset.vue); afficher(); });
    lierOutilsPlanning();
    const bAg = app.querySelector("[data-action=agenda]"); if (bAg) bAg.onclick = () => exporterAgenda(true);
  }

  // L'enfant choisit lui-même le jour d'une séance ; l'application explique, sans interdire.
  async function dialogueDeplacer(id) {
    const s = etat.seances.find((x) => x.id === id); if (!s) return;
    const c = M.cible(etat, s); if (!c) return;
    const auj = O.aujourdhui(), veille = O.ajouterJours(c.date, -1);
    const jours = [];
    for (let d = auj; O.ecart(d, veille) >= 0 && jours.length < 21; d = O.ajouterJours(d, 1)) jours.push(d);
    if (!jours.length) return D.informer("Impossible de déplacer", "Il n'y a plus de jour avant l'échéance.");
    let choisi = s.date;
    const html = `<div class="choix-jours">${jours.map((d) => {
      const cap = M.capacite(etat, d), ch = M.charge(etat, d, s);
      return `<button type="button" class="choix-jour ${d === s.date ? "actif" : ""} ${cap === 0 ? "repos" : ""}" data-d="${d}"><b>${O.quand(d, auj)}</b><small>${cap === 0 ? "repos" : ch + "/" + cap + " min"}</small></button>`; }).join("")}</div>
      <div id="conseils" class="aide" style="min-height:22px;margin-top:10px"></div>`;
    const montrer = (form) => {
      const l = M.conseilsDeplacement(etat, s, choisi, auj);
      form.querySelector("#conseils").innerHTML = choisi === s.date ? "C'est le jour actuel de cette séance." : l.length
        ? l.map((m) => `<p class="conseil ${m.niveau}">${esc(m.texte)}</p>`).join("") : `<p class="conseil ok">Bonne idée : ce jour-là, il reste de la place.</p>`;
    };
    const r = await D.ouvrir({
      titre: "Déplacer la séance", texte: `${matiere(c.matiereId).nom} · ${c.titre} (${s.duree || 20} min). Choisis le jour qui te convient.`, html,
      boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Déplacer", valeur: "ok", style: "vert" }],
      surOuverture: (form) => {
        montrer(form);
        form.querySelector(".choix-jours").addEventListener("click", (e) => {
          const b = e.target.closest("[data-d]"); if (!b) return;
          choisi = b.dataset.d;
          form.querySelectorAll(".choix-jour").forEach((x) => x.classList.toggle("actif", x === b));
          montrer(form);
        });
      },
    });
    if (r.bouton !== "ok" || choisi === s.date) return;
    const res = M.deplacer(etat, id, choisi, auj);
    if (!res.ok) return D.informer("Pas possible", res.conseils.map((m) => m.texte).join("\n"));
    await sauver();
    toast(`Séance déplacée ${O.quand(choisi, auj)}.`);
    afficher();
  }

  // ---------- Rituel du vendredi : « Je prépare ma semaine ! » ----------
  const ETAPES_RITUEL = ["Je récupère mes devoirs", "Je regarde ce qui m'attend", "J'évalue le travail", "Je construis mon planning", "Je personnalise", "Je valide ma semaine"];
  let rituelEnCours = { propose: false, note: "" };
  const PERIODE_RITUEL = 10; // jours regardés : de vendredi au mardi d'après (et un peu plus)

  function ecranSemaine(params) {
    const n = Math.min(6, Math.max(1, +params.get("etape") || 1));
    const auj = O.aujourdhui();
    const rs = M.resumeSemaine(etat, auj, PERIODE_RITUEL);
    const fin = O.ajouterJours(auj, PERIODE_RITUEL);
    let html = entete("Je prépare ma semaine !", `étape ${n} sur 6`, true);
    html += `<div class="etroit"><div class="progres-etapes">${ETAPES_RITUEL.map((t, i) => `<i class="${i + 1 < n ? "fait" : i + 1 === n ? "ici" : ""}"></i>`).join("")}</div>
      <h2 class="titre-etape">${n}. ${ETAPES_RITUEL[n - 1]}</h2>`;
    const ligneDev = (d, extra) => { const m = matiere(d.matiereId);
      return `<div class="ligne" style="--couleur:${m.couleur}"><div class="t"><span class="tag">${esc(m.nom)} · pour ${O.quand(d.pour, auj)}</span><h3>${esc(d.quoi)}</h3>${extra || ""}</div></div>`; };
    const ligneEv = (ev) => { const m = matiere(ev.matiereId);
      return `<div class="ligne" style="--couleur:${m.couleur}"><div class="t"><span class="tag">${esc(m.nom)} · éval. ${O.quand(ev.date, auj)}</span><h3>${esc(ev.chapitre)}</h3></div><span class="niveau ${ev.niveau}">${ev.niveau}</span></div>`; };

    if (n === 1) {
      html += `<p class="aide-etape">Ouvre ton cahier de texte (ou l'ENT) avec un parent, et note tout ce qui est donné pour les jours qui viennent.</p>
        <div class="carte carte-pad"><label class="case-texte"><input type="checkbox"> J'ai regardé mon cahier de texte</label>
        <label class="case-texte"><input type="checkbox"> J'ai vérifié les contrôles annoncés</label>
        <label class="case-texte"><input type="checkbox"> J'ai vérifié les leçons à apprendre et les consignes</label>
        <div class="rangee-boutons" style="margin-top:8px"><a class="btn btn-clair btn-petit" href="#/ajouter?type=devoir&retour=semaine">+ Un devoir</a><a class="btn btn-clair btn-petit" href="#/ajouter?type=eval&retour=semaine">+ Une évaluation</a></div></div>
        <div class="section-titre"><h2>Déjà noté</h2><span>${O.pluriel(rs.devoirs.length + rs.evals.length, "élément")}</span></div>
        ${rs.devoirs.length + rs.evals.length ? `<div class="carte">${rs.evals.map(ligneEv).join("")}${rs.devoirs.map((d) => ligneDev(d)).join("")}</div>` : `<div class="carte vide">Rien pour l'instant. Ajoute ce qui est dans ton cahier de texte.</div>`}`;
    }
    if (n === 2) {
      const bloc = (titre, aide, lignes, classe) => `<div class="section-titre"><h2>${titre}</h2><span>${aide}</span></div>${lignes.length ? `<div class="carte ${classe || ""}">${lignes.join("")}</div>` : `<div class="carte vide">Rien.</div>`}`;
      html += `<p class="aide-etape">Avant d'organiser, on regarde tout ce qui arrive. Le plus urgent d'abord.</p>`;
      html += bloc(`Pour lundi et mardi`, "à surveiller en premier", rs.pourLundiMardi.map((d) => ligneDev(d)), "carte-urgente");
      html += bloc("Contrôles à venir", "à réviser sur plusieurs jours", rs.evals.map(ligneEv));
      html += bloc("Travaux longs", "à commencer à l'avance", rs.longs.map((d) => ligneDev(d)));
      html += bloc("Leçons à mémoriser", "un peu chaque jour", rs.lecons.map((d) => ligneDev(d)));
    }
    if (n === 3) {
      html += `<p class="aide-etape">Pour chaque devoir : combien de temps, à peu près ? Est-ce difficile pour toi ? Pas besoin d'être exact : on apprend à estimer avec le temps.</p>`;
      html += rs.devoirs.length ? `<div class="carte">${rs.devoirs.map((d) => ligneDev(d, `<div class="estimer niveaux">
          <select data-duree="${d.id}" aria-label="Durée">${M.DUREES_POSSIBLES.map((m) => `<option value="${m}" ${rs.dureeDe(d) === m ? "selected" : ""}>${m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) : "")}</option>`).join("")}</select>
          ${["facile", "moyen", "difficile"].map((x) => `<button class="puce sans-point ${d.difficulte === x ? "actif" : ""}" data-dif="${d.id}" data-v="${x}">${x}</button>`).join("")}</div>`)).join("")}</div>`
        : `<div class="carte vide">Pas de devoir à estimer.</div>`;
      const total = rs.devoirs.reduce((t, d) => t + rs.dureeDe(d), 0) + rs.evals.reduce((t, ev) => t + (ev.niveau === "difficile" ? 5 : 4) * (etat.reglages.dureeRevision || 20), 0);
      html += `<div class="bandeau bandeau-vert" style="margin-top:14px"><div class="t">Travail à prévoir : <b>environ ${heures(total)}</b>, révisions comprises.<br><span class="aide">Temps disponible sur ${PERIODE_RITUEL} jours : ${heures(rs.capaciteTotale)}.</span></div></div>`;
    }
    if (n === 4) {
      if (!rituelEnCours.propose) { M.replanifierTout(etat, auj); rituelEnCours.propose = true; sauver(); }
      html += `<p class="aide-etape">Voici une proposition. Les devoirs de lundi et mardi sont répartis sur le week-end si besoin, et l'application ne remplit jamais tout ton temps.</p>`;
      html += htmlSemaine(auj) + (htmlJours(auj, fin, false) || `<div class="carte vide">Rien à organiser.</div>`);
      html += `<button class="btn btn-clair btn-petit" id="reproposer" style="margin-top:6px">Refaire une proposition</button>`;
    }
    if (n === 5) {
      const conseils = M.analyserSemaine(etat, auj);
      html += `<p class="aide-etape">C'est ton planning : déplace ou change l'ordre de ce que tu veux. L'application te dit ce qu'elle en pense, mais c'est toi qui décides.</p>
        <div class="carte carte-pad" style="margin-bottom:14px"><b>Conseils</b>${conseils.map((c) => `<p class="conseil ${c.niveau}">${esc(c.texte)}</p>`).join("")}</div>`;
      html += htmlJours(auj, fin, true) || `<div class="carte vide">Rien à organiser.</div>`;
      html += `<label class="champ" style="margin-top:14px"><span>Tu as changé quelque chose ? Explique pourquoi (facultatif)</span>
        <textarea id="note" maxlength="300" placeholder="Ex. : je préfère faire les maths le samedi matin" style="width:100%;border:1px solid var(--bord);border-radius:var(--rayon-petit);padding:12px;min-height:80px">${esc(rituelEnCours.note)}</textarea></label>`;
    }
    if (n === 6) {
      let minutes = 0; for (let i = 0; i < 7; i++) minutes += M.charge(etat, O.ajouterJours(auj, i));
      html += `<div class="carte carte-pad" style="text-align:center"><div class="grande-feuille">${I.feuille}</div>
        <h3 style="margin:8px 0 4px">Ta semaine est prête !</h3>
        <p class="aide">${heures(minutes)} de travail sur 7 jours, ${O.pluriel(rs.evals.length, "contrôle")} préparé${rs.evals.length > 1 ? "s" : ""}, ${O.pluriel(rs.devoirs.length, "devoir")}.</p>
        <p class="aide" style="margin-top:8px">Préparer sa semaine, c'est un vrai effort d'organisation.</p></div>
        <div class="pile" style="margin-top:14px"><button class="btn btn-vert" id="valider">Valider ma semaine</button>
        <button class="btn btn-jaune btn-petit" data-action="agenda">Ajouter à mon agenda</button></div>`;
    }
    html += `<div class="rangee-boutons nav-etapes">${n > 1 ? `<a class="btn btn-clair" href="#/semaine?etape=${n - 1}">Précédent</a>` : ""}${n < 6 ? `<a class="btn btn-vert" href="#/semaine?etape=${n + 1}">Suivant</a>` : ""}</div></div>`;
    app.innerHTML = html;

    lierOutilsPlanning();
    app.querySelectorAll("[data-duree]").forEach((sel) => sel.onchange = async () => {
      const d = etat.devoirs.find((x) => x.id === sel.dataset.duree); d.duree = +sel.value; rituelEnCours.propose = false; await sauver();
    });
    app.querySelectorAll("[data-dif]").forEach((b) => b.onclick = async () => {
      const d = etat.devoirs.find((x) => x.id === b.dataset.dif); d.difficulte = b.dataset.v; rituelEnCours.propose = false; await sauver(); afficher();
    });
    const rep = app.querySelector("#reproposer"); if (rep) rep.onclick = () => { rituelEnCours.propose = false; afficher(); };
    const note = app.querySelector("#note"); if (note) note.oninput = () => { rituelEnCours.note = note.value; };
    const bAg = app.querySelector("[data-action=agenda]"); if (bAg) bAg.onclick = () => exporterAgenda(true);
    const val = app.querySelector("#valider"); if (val) val.onclick = async () => {
      etat.rituels = etat.rituels || [];
      etat.rituels.push({ le: auj, note: rituelEnCours.note.trim(), prevues: Pts.engagementsDuRituel(etat, auj) });
      etat.jardin.feuilles += 3; // 3 pas sur le parcours
      Pts.gagner(etat, "organisation", 10, "Semaine préparée", "rituel-" + auj);
      const perso = etat.seances.some((x) => x.statut === "prevue" && x.choisieParEnfant) || rituelEnCours.note.trim();
      if (perso) Pts.gagner(etat, "organisation", 2, "Planning construit à sa façon", "rituel-perso-" + auj);
      rituelEnCours = { propose: false, note: "" };
      await sauver();
      aCelebrer = { options: { feuilleNeuve: true }, message: `Semaine prête ! 3 pas de plus sur ton parcours et +${perso ? 12 : 10} points d'organisation.` };
      aller("#/");
    };
  }

  function heures(min) { return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? " " + String(min % 60).padStart(2, "0") : ""}`; }

  // ---------- Pause guidée ----------
  let pauseMinuteur = null;
  function ecranPause(params) {
    const apres = params.get("apres"); // séance à reprendre ou mission suivante
    const duree = etat.reglages.dureePause || 5;
    const fin = Date.now() + duree * 60000;
    app.innerHTML = entete("C'est la pause", "", true) + `<div class="etroit"><div class="carte carte-pad" style="text-align:center">
      <p class="temps-pause" id="tp">${String(duree).padStart(2, "0")}:00</p>
      <ul class="idees-pause"><li>Bois un verre d'eau.</li><li>Lève-toi et étire-toi.</li><li>Regarde au loin par la fenêtre.</li><li>Évite les écrans : ton cerveau se repose mieux.</li></ul>
      <a class="btn btn-vert btn-plein" href="${apres ? "#/seance/" + apres : "#/"}" id="reprendre">C'est reparti !</a></div></div>`;
    clearInterval(pauseMinuteur);
    pauseMinuteur = setInterval(() => {
      const r = Math.max(0, fin - Date.now());
      const el = document.getElementById("tp"); if (!el) { clearInterval(pauseMinuteur); return; }
      el.textContent = `${String(Math.floor(r / 60000)).padStart(2, "0")}:${String(Math.floor((r % 60000) / 1000)).padStart(2, "0")}`;
      if (r === 0) { clearInterval(pauseMinuteur); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); toast("La pause est finie. On reprend ?"); }
    }, 500);
  }

  // ---------- Après une séance : la suite de la mission du jour ----------
  function ecranSuite(params) {
    const auj = O.aujourdhui();
    const message = params.get("msg") || "";
    const suivante = M.seancesDuJour(etat, auj)[0];
    if (!suivante) { aller("#/"); return; }
    const c = M.cible(etat, suivante), m = matiere(c.matiereId);
    app.innerHTML = entete("Bien joué !", "", false) + `<div class="etroit">
      ${message ? `<div class="bandeau bandeau-vert" style="margin-bottom:14px"><div class="t">${esc(message)}</div></div>` : ""}
      <div class="carte carte-pad"><span class="tag" style="--couleur:${m.couleur}">Mission suivante · ${esc(m.nom)}</span>
        <h3 style="margin:4px 0">${esc(c.titre)}</h3><p class="aide">${esc(M.methode(suivante).court)} · ${suivante.duree || 20} min</p></div>
      <div class="pile" style="margin-top:14px">
        <a class="btn btn-jaune" href="#/pause?apres=${suivante.id}">D'abord une pause de ${etat.reglages.dureePause || 5} min</a>
        <a class="btn btn-vert" href="#/seance/${suivante.id}">Mission suivante</a>
        <a class="btn btn-clair" href="#/">J'arrête pour aujourd'hui</a></div>
      <p class="aide" style="margin-top:10px;text-align:center">Tu peux t'arrêter : ce qui n'est pas fait aujourd'hui pourra être replacé.</p></div>`;
  }

  // ---------- Brevet blanc ----------
  const ORDRE_EPREUVES = ["fr", "ma", "hg", "pc", "sv", "te"];
  function ecranBrevet(examId) {
    const auj = O.aujourdhui();
    const exam = examId && etat.examens.find((x) => x.id === examId);
    const evs = exam ? etat.evaluations.filter((e) => e.examenId === exam.id) : [];
    const ep = (code) => evs.find((e) => e.epreuve === code);
    const E = M.EPREUVES_BREVET;
    let html = entete(exam ? "Modifier mon brevet blanc" : "Je prépare mon brevet blanc", "", true) + `<div class="etroit">
      <p class="aide-etape">Note les dates et, pour chaque épreuve, les chapitres à réviser (la liste donnée par tes professeurs). L'application prépare tes révisions sur 4 semaines au plus.</p>
      <form id="f-brevet" novalidate>
      <label class="champ"><span>Nom</span><input type="text" name="nom" maxlength="40" value="${esc(exam ? exam.nom : "Brevet blanc")}"></label>
      <label class="champ"><span>Date de la première épreuve</span><input type="date" name="debut" min="${auj}" value="${exam ? exam.debut : ""}"></label>`;
    for (const code of ORDRE_EPREUVES) {
      const ev = ep(code), sciences = ["pc", "sv", "te"].includes(code);
      const coche = exam ? !!ev : !sciences || code !== "te";
      html += `<div class="carte carte-pad epreuve ${coche ? "" : "fermee"}" data-ep="${code}">
        <label class="case-texte" style="margin:0"><input type="checkbox" data-coche="${code}" ${coche ? "checked" : ""}> <b>${E[code].nom}</b>${E[code].duree !== "sciences" ? ` <span class="aide">· ${E[code].duree}</span>` : ` <span class="aide">· sciences</span>`}</label>
        <div class="detail-ep">
          <label class="champ" style="margin:10px 0 8px"><span style="font-weight:500">Date de l'épreuve <small class="aide">(si différente)</small></span><input type="date" data-date="${code}" min="${auj}" value="${ev ? ev.date : ""}"></label>
          <label class="champ" style="margin:0"><span style="font-weight:500">Chapitres à réviser, un par ligne</span>
            <textarea data-chap="${code}" maxlength="1200" placeholder="Ex. :&#10;${code === "ma" ? "Théorème de Thalès&#10;Fonctions" : code === "fr" ? "Le roman&#10;La poésie engagée" : code === "hg" ? "La Première Guerre mondiale&#10;Les aires urbaines" : "Chapitre 1&#10;Chapitre 2"}" style="width:100%;border:1px solid var(--bord);border-radius:var(--rayon-petit);padding:10px;min-height:96px">${ev ? esc((ev.chapitres || []).map((c) => c.titre).join("\n")) : ""}</textarea></label>
        </div></div>`;
    }
    html += `<p class="aide" style="margin:4px 2px 12px">En sciences, 2 matières sur 3 sont évaluées : coche celles annoncées par tes professeurs.</p>
      <p class="aide" id="err" style="color:var(--danger);margin-bottom:10px" hidden></p>
      <button class="btn btn-vert btn-plein">${exam ? "Mettre à jour mon planning" : "Créer mon planning de révision"}</button></form>
      ${exam ? `<button class="btn btn-danger btn-plein" id="suppr-exam" style="margin-top:12px">Supprimer ce brevet blanc</button>` : ""}</div>`;
    app.innerHTML = html;
    app.querySelectorAll("[data-coche]").forEach((c) => c.onchange = () => c.closest(".epreuve").classList.toggle("fermee", !c.checked));
    app.querySelector("#f-brevet").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, err = app.querySelector("#err");
      const montrer = (t) => { err.textContent = t; err.hidden = false; err.scrollIntoView({ block: "center" }); };
      const debut = f.debut.value;
      if (!debut) return montrer("Choisis la date de la première épreuve.");
      const epreuves = [];
      for (const code of ORDRE_EPREUVES) {
        if (!app.querySelector(`[data-coche=${code}]`).checked) continue;
        const date = app.querySelector(`[data-date=${code}]`).value || debut;
        if (O.ecart(auj, date) < 1) return montrer(`${E[code].nom} : la date doit être après aujourd'hui.`);
        const chapitres = app.querySelector(`[data-chap=${code}]`).value.split("\n").map((t) => t.trim()).filter(Boolean).slice(0, 15);
        epreuves.push({ code, date, chapitres });
      }
      if (!epreuves.length) return montrer("Coche au moins une épreuve.");
      if (!epreuves.some((x) => x.chapitres.length)) return montrer("Écris au moins un chapitre à réviser.");
      const ex = M.enregistrerExamen(etat, { id: exam && exam.id, nom: f.nom.value.trim() || "Brevet blanc", epreuves });
      if (!exam && O.ecart(auj, ex.debut) >= 7) Pts.gagner(etat, "organisation", 3, "Brevet blanc préparé à l'avance", "examen-" + ex.id);
      await sauver();
      history.replaceState(null, "", "#/examen/" + ex.id); afficher();
    });
    const sup = app.querySelector("#suppr-exam");
    if (sup) sup.onclick = async () => {
      if (!(await D.confirmer("Supprimer ce brevet blanc ?", "Les séances prévues seront supprimées. Les points et les pas déjà gagnés restent.", "Supprimer", "danger"))) return;
      const ids = evs.map((x) => x.id);
      etat.evaluations = etat.evaluations.filter((x) => !ids.includes(x.id));
      etat.seances = etat.seances.filter((s) => !(ids.includes(s.evalId) && s.statut === "prevue"));
      etat.examens = etat.examens.filter((x) => x.id !== exam.id);
      await sauver(); aller("#/");
    };
  }

  function ecranExamen(examId) {
    const exam = etat.examens.find((x) => x.id === examId); if (!exam) return aller("#/");
    const auj = O.aujourdhui(), sv = M.suiviExamen(etat, exam), n = O.ecart(auj, exam.debut);
    // Charge d'ici l'examen : jours où le travail prévu dépasse le temps possible
    let trop = 0, minutes = 0, possible = 0;
    for (let d = auj; O.ecart(d, exam.fin) > 0; d = O.ajouterJours(d, 1)) { const ch = M.charge(etat, d), cap = M.capacite(etat, d); minutes += ch; possible += cap; if (ch > cap) trop++; }
    let html = entete(esc(exam.nom), n > 0 ? `dans ${O.pluriel(n, "jour")}` : n === 0 ? "c'est aujourd'hui" : "terminé", true) + `<div class="etroit">
      <div class="carte carte-pad"><div class="legende" style="font-size:.9rem"><span><b>${sv.faites}</b>/${sv.total} séances faites</span><span><b>${heures(sv.minutes)}</b> encore prévues</span></div>
        <div class="barre-prog"><i style="width:${sv.total ? 100 * sv.faites / sv.total : 0}%;background:var(--vert)"></i></div></div>`;
    if (trop) html += `<div class="bandeau bandeau-jaune" style="margin-top:12px"><div class="t"><b>Beaucoup de travail d'ici là</b><br><span class="aide">${O.pluriel(trop, "jour")} dépasse${trop > 1 ? "nt" : ""} le temps prévu (${heures(minutes)} pour ${heures(possible)} possibles). Un parent peut augmenter un peu les disponibilités pendant ces semaines, ou tu peux garder seulement les chapitres les plus importants.</span></div></div>`;
    html += `<div class="section-titre"><h2>Mes épreuves</h2></div><div class="carte">`;
    for (const ev of sv.epreuves.sort((a, b) => (a.date < b.date ? -1 : 1))) {
      const l = etat.seances.filter((x) => x.evalId === ev.id), f = l.filter((x) => x.statut === "comprise" || x.statut === "essayee").length;
      const m = matiere(ev.matiereId), { jour, mois } = O.jourMois(ev.date);
      html += `<a class="ligne" href="#/eval/${ev.id}" style="--couleur:${m.couleur}"><div class="pastille-date"><b>${jour}</b><small>${mois}</small></div>
        <div class="t"><span class="tag">${esc((M.EPREUVES_BREVET[ev.epreuve] || {}).nom || m.nom)}</span><h3>${O.pluriel((ev.chapitres || []).length, "chapitre")} · ${f}/${l.length} séances</h3>
        ${ev.ressenti ? `<p>Ressenti : ${{ bien: "bien", plutot: "plutôt bien", pas: "difficile" }[ev.ressenti]}</p>` : ""}</div>${I.fleche}</a>`;
    }
    html += `</div>`;
    const aRetravailler = sv.epreuves.flatMap((ev) => (ev.chapitres || []).filter((c) => c.aRetravailler).map((c) => `${(M.EPREUVES_BREVET[ev.epreuve] || {}).nom} : ${c.titre}`));
    if (n < 0) html += `<div class="carte carte-pad" style="margin-top:12px"><b>Pour le vrai brevet en juin</b><p class="aide" style="margin-top:6px">${aRetravailler.length ? "Chapitres à retravailler : " + aRetravailler.map(esc).join(" · ") : "Ouvre chaque épreuve et indique les chapitres à retravailler : on s'en servira pour préparer le brevet."}</p></div>`;
    html += `<div class="carte carte-pad" style="margin-top:12px"><b>Méthode</b><p class="aide" style="margin-top:6px">Chaque chapitre a une séance « fiche », puis une séance « se tester » quelques jours plus tard. Chaque épreuve a une séance de méthode, un sujet d'entraînement en temps limité et un rappel la veille. Pour les sujets des années précédentes, demande à tes professeurs ou cherche les annales officielles du brevet avec un parent.</p></div>
      <div class="pile" style="margin-top:16px"><a class="btn btn-clair" href="#/brevet/${exam.id}">Modifier (dates, épreuves, chapitres)</a><button class="btn btn-jaune btn-petit" data-action="agenda">Ajouter à mon agenda</button></div></div>`;
    app.innerHTML = html;
    app.querySelector("[data-action=agenda]").onclick = () => exporterAgenda(true);
  }

  // ---------- Aide de l'IA ----------
  const TITRES_IA = { expliquer: "M'aider à comprendre", fiche: "Fiche à trous", brevet: "Questions type brevet", interroger: "Interroge-moi" };
  const DEMANDES_IA = {
    expliquer: "Explique-moi ce cours plus simplement, s'il te plaît.",
    fiche: "Prépare-moi une fiche à trous à partir de mon cours.",
    brevet: "Propose-moi des questions d'entraînement dans le style du brevet sur ce cours.",
    interroger: "Interroge-moi sur ce cours pour vérifier que je l'ai bien compris.",
  };
  let conversationIA = null; // { cle, mode, messages: [{role, texte}] } — en mémoire seulement

  function urlRelais() { const u = (etat.ia.url || "").replace(/\/+$/, ""); return /\/api\/aide$/.test(u) ? u : u + "/api/aide"; }

  async function appelIA(corps) {
    if (!navigator.onLine) throw new Error("Pas de connexion Internet.");
    const ctrl = new AbortController(); const minuterie = setTimeout(() => ctrl.abort(), 60000);
    let r;
    try {
      r = await fetch(urlRelais(), { method: "POST", headers: { "Content-Type": "application/json", "X-Code-Famille": etat.ia.code || "" }, body: JSON.stringify(corps), signal: ctrl.signal });
    } catch (e) { throw new Error(e.name === "AbortError" ? "L'IA met trop de temps à répondre. Réessaie." : "Impossible de joindre le relais (adresse ou connexion)."); }
    finally { clearTimeout(minuterie); }
    let j = {}; try { j = await r.json(); } catch (e) { /* rien */ }
    if (!r.ok) throw new Error(j.erreur || `Erreur ${r.status}.`);
    return j.texte || "";
  }

  // Petit rendu sûr : on échappe tout, puis **gras**, listes « - » et retours à la ligne.
  function miseEnForme(t) {
    const lignes = esc(t).split("\n");
    let h = "", liste = false;
    for (const l of lignes) {
      const m = l.match(/^\s*[-•]\s+(.*)/);
      if (m) { if (!liste) { h += "<ul>"; liste = true; } h += `<li>${m[1]}</li>`; continue; }
      if (liste) { h += "</ul>"; liste = false; }
      h += l.trim() ? `<p>${l}</p>` : "";
    }
    if (liste) h += "</ul>";
    return h.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  }

  function blobEnDataURL(b) { return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); }

  async function ecranIA(params) {
    if (etat.ia.mode === "copier" || S.estPrimaire(etat.profil.classe)) return ecranIACopier(params); // en primaire : toujours avec un parent
    const mode = params.get("mode"), ref = params.get("cible") || "";
    const [genre, id] = ref.split(":");
    const obj = genre === "eval" ? evalDe(id) : etat.devoirs.find((x) => x.id === id);
    if (!TITRES_IA[mode] || !obj) return aller("#/");
    const m = matiere(obj.matiereId), chapitre = genre === "eval" ? obj.chapitre : obj.quoi;
    const cle = mode + "|" + ref;
    if (!conversationIA || conversationIA.cle !== cle) conversationIA = { cle, mode, messages: [] };
    const conv = conversationIA;
    const auj = O.aujourdhui();
    const posees = etat.ia.journal.filter((x) => x.le === auj).length;

    app.innerHTML = entete(TITRES_IA[mode], `<span style="color:${m.couleur}">${esc(m.nom)}</span> · ${esc(chapitre)}`, true) + `<div class="etroit">
      <div class="bandeau bandeau-vert" style="margin-bottom:12px"><div class="t aide">Tu échanges avec une <b>intelligence artificielle</b> (Claude). Elle peut se tromper : vérifie avec ton cours. Elle t'aide à comprendre, elle ne fait pas tes devoirs à ta place. N'écris pas d'informations personnelles.</div></div>
      <div id="fil" class="fil-ia"></div>
      <form id="f-ia" class="saisie-ia"><textarea name="t" rows="2" maxlength="1500" placeholder="${mode === "fiche" ? "Écris tes réponses : 1 = …, 2 = …" : "Écris ta réponse ou ta question…"}"></textarea>
        <button class="btn btn-vert" aria-label="Envoyer">Envoyer</button></form>
      <p class="aide" style="margin-top:8px;text-align:center">${Math.max(0, etat.ia.limiteJour - posees)} question${etat.ia.limiteJour - posees > 1 ? "s" : ""} restante${etat.ia.limiteJour - posees > 1 ? "s" : ""} aujourd'hui · un parent peut voir les questions posées.</p></div>`;
    const fil = app.querySelector("#fil"), form = app.querySelector("#f-ia"), zone = form.t, bouton = form.querySelector("button");
    const dessiner = (attente, erreur) => {
      fil.innerHTML = conv.messages.map((x) => x.role === "user" ? `<div class="bulle eleve">${esc(x.texte).replace(/\n/g, "<br>")}</div>` : `<div class="bulle ia">${miseEnForme(x.texte)}</div>`).join("")
        + (attente ? `<div class="bulle ia attente">Claude réfléchit…</div>` : "")
        + (erreur ? `<div class="bulle erreur">${esc(erreur)} <button class="mini texte" id="reessayer">Réessayer</button></div>` : "");
      const rr = fil.querySelector("#reessayer"); if (rr) rr.onclick = () => envoyer(null);
      fil.lastElementChild && fil.lastElementChild.scrollIntoView({ block: "end", behavior: "smooth" });
    };
    async function envoyer(texte) {
      const restantes = etat.ia.limiteJour - etat.ia.journal.filter((x) => x.le === auj).length;
      if (texte !== null && restantes <= 0) { dessiner(false, "Tu as posé beaucoup de questions aujourd'hui. Reprends demain, ou demande à un parent."); return; }
      if (!navigator.onLine) { dessiner(false, "Pas de connexion Internet : connecte-toi pour demander de l'aide."); return; }
      if (texte !== null) {
        conv.messages.push({ role: "user", texte });
        etat.ia.journal.push({ le: auj, mode, chapitre: `${m.nom} · ${chapitre}`.slice(0, 120), question: texte.slice(0, 500) });
        if (etat.ia.journal.length > 500) etat.ia.journal = etat.ia.journal.slice(-500);
        const pt = Pts.gagner(etat, "perseverance", 1, "A cherché à comprendre avec l'aide", "ia-" + auj);
        await sauver();
        if (pt) toast("+1 point de persévérance : chercher à comprendre, c'est un vrai effort.");
      }
      bouton.disabled = true; zone.disabled = true; dessiner(true);
      try {
        const images = [];
        for (const pid of (obj.cours && obj.cours.photos || []).slice(0, 4)) { const bl = await S.lirePhoto(pid); if (bl) images.push(await blobEnDataURL(bl)); }
        const texteRep = await appelIA({
          mode, classe: etat.profil.classe, matiere: m.nom, chapitre,
          cours: { texte: (obj.cours && obj.cours.texte) || "", images: images.length ? images : undefined, aPhotos: !!(obj.cours && obj.cours.photos.length) },
          messages: conv.messages,
        });
        conv.messages.push({ role: "assistant", texte: texteRep });
        dessiner(false);
      } catch (err) { dessiner(false, err.message); }
      bouton.disabled = false; zone.disabled = false; zone.focus();
    }
    form.addEventListener("submit", (e) => { e.preventDefault(); const t = zone.value.trim(); if (!t || bouton.disabled) return; zone.value = ""; envoyer(t); });
    zone.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); form.requestSubmit(); } });
    if (!conv.messages.length) envoyer(DEMANDES_IA[mode]); else dessiner(false);
  }

  // Mode gratuit : la demande est préparée ici, le parent la colle dans son propre Claude.
  async function ecranIACopier(params) {
    const mode = params.get("mode"), ref = params.get("cible") || "";
    const [genre, id] = ref.split(":");
    const obj = genre === "eval" ? evalDe(id) : etat.devoirs.find((x) => x.id === id);
    if (!TITRES_IA[mode] || !obj) return aller("#/");
    const m = matiere(obj.matiereId), chapitre = genre === "eval" ? obj.chapitre : obj.quoi;
    const photos = (obj.cours && obj.cours.photos) || [];
    const texte = window.ConsignesIA.construire(mode, { classe: etat.profil.classe, matiere: m.nom, chapitre, coursTexte: (obj.cours && obj.cours.texte) || "", nbPhotos: photos.length });
    const auj = O.aujourdhui();
    app.innerHTML = entete(TITRES_IA[mode], `<span style="color:${m.couleur}">${esc(m.nom)}</span> · ${esc(chapitre)}`, true) + `<div class="etroit">
      <div class="bandeau bandeau-jaune" style="margin-bottom:14px"><div class="t"><b>À faire avec un parent</b><br><span class="aide">L'aide passe par le compte Claude d'un parent (les comptes Claude sont réservés aux plus de 18 ans). C'est gratuit, et le parent voit tout.</span></div></div>
      <ol class="etapes-copier">
        <li><b>Copier la demande</b><span>Elle contient les règles (expliquer sans faire les devoirs), la mission et ${photos.length || (obj.cours && obj.cours.texte) ? "le cours" : "le chapitre"}.</span>
          <button class="btn btn-vert" id="copier">Copier la demande</button></li>
        ${photos.length ? `<li><b>Récupérer ${photos.length > 1 ? "les photos" : "la photo"} du cours</b><span>Pour ${photos.length > 1 ? "les" : "la"} joindre dans Claude.</span>
          <button class="btn btn-clair" id="photos">${photos.length > 1 ? `Enregistrer les ${photos.length} photos` : "Enregistrer la photo"}</button></li>` : ""}
        <li><b>Ouvrir Claude</b><span>Sur le compte du parent.</span>
          <a class="btn btn-jaune" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Ouvrir Claude</a></li>
        <li><b>Coller et envoyer</b><span>Appui long dans la zone de texte puis « Coller »${photos.length ? ", ajouter les photos avec le bouton +" : ""}, puis envoyer. Ensuite, ${esc(etat.prenom)} répond directement dans Claude.</span></li>
      </ol>
      <details class="carte carte-pad" style="margin-top:14px"><summary class="aide" style="cursor:pointer">Voir la demande</summary><textarea id="texte-ia" readonly class="apercu-demande">${esc(texte)}</textarea></details>
      <p class="aide" style="margin-top:12px;text-align:center">Claude peut se tromper : vérifie toujours avec ton cours. Il t'aide à comprendre, il ne fait pas tes devoirs.</p></div>`;

    const noter = async () => {
      etat.ia.journal.push({ le: auj, mode, chapitre: `${m.nom} · ${chapitre}`.slice(0, 120), question: "Demande préparée (copier-coller)" });
      if (etat.ia.journal.length > 500) etat.ia.journal = etat.ia.journal.slice(-500);
      const pt = Pts.gagner(etat, "perseverance", 1, "A cherché à comprendre avec l'aide", "ia-" + auj);
      await sauver();
      return pt;
    };
    app.querySelector("#copier").onclick = async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(texte); ok = true; }
      catch (e) {
        const zone = app.querySelector("#texte-ia"); zone.closest("details").open = true; zone.focus(); zone.select();
        try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
      }
      const pt = await noter();
      toast(ok ? "Demande copiée ! Ouvre Claude et colle-la." + (pt ? " +1 point de persévérance." : "") : "Copie impossible : sélectionne le texte de la demande et copie-le.", 5000);
    };
    const bp = app.querySelector("#photos");
    if (bp) bp.onclick = async () => {
      const fichiers = [];
      for (let i = 0; i < photos.length; i++) { const bl = await S.lirePhoto(photos[i]); if (bl) fichiers.push(new File([bl], `cours-${i + 1}.jpg`, { type: "image/jpeg" })); }
      try {
        if (navigator.canShare && navigator.canShare({ files: fichiers }) && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) { await navigator.share({ files: fichiers }); return; }
      } catch (e) { if (e.name === "AbortError") return; }
      fichiers.forEach((f) => telecharger(f, f.name));
      toast("Photos enregistrées dans tes téléchargements.");
    };
  }

  // ---------- Coach « Je n'ai pas envie de commencer » ----------
  function ecranCoach(params) {
    const auj = O.aujourdhui();
    const seanceId = params.get("seance");
    const raison = params.get("raison");
    const bl = window.Coach.BLOCAGES.find((x) => x.id === raison);
    if (!bl) {
      app.innerHTML = entete("Pas envie de commencer ?", "", true) + `<div class="etroit">
        <p class="aide-etape">Ça arrive à tout le monde, et ce n'est pas de la paresse. Qu'est-ce qui se passe pour toi ?</p>
        <div class="pile">${window.Coach.BLOCAGES.map((x) => `<a class="btn btn-clair choix-coach" href="#/coach?raison=${x.id}${seanceId ? "&seance=" + seanceId : ""}">${esc(x.libelle)}</a>`).join("")}</div></div>`;
      return;
    }
    // On garde une trace anonyme (sans texte) pour aider les parents à comprendre les blocages fréquents.
    if (!etat.coach.some((x) => x.le === auj && x.raison === bl.id)) { etat.coach.push({ le: auj, raison: bl.id }); sauver(); }
    const cible = (seanceId && etat.seances.find((x) => x.id === seanceId && x.statut === "prevue")) || window.Coach.plusUrgente(etat, auj);
    const c = cible && M.cible(etat, cible);
    let html = entete(bl.titre, "le coach", true) + `<div class="etroit"><div class="carte carte-pad"><p style="white-space:pre-line">${esc(bl.message)}</p></div>`;
    if (c) html += `<div class="carte carte-pad" style="margin-top:12px"><span class="tag" style="--couleur:${matiere(c.matiereId).couleur}">${cible.id === seanceId ? "Ta séance" : "Je te propose"} · ${esc(matiere(c.matiereId).nom)}</span>
      <h3 style="margin:4px 0">${esc(c.titre)}</h3><p class="aide">${esc(M.methode(cible).court)} · ${c.genre === "eval" ? "éval." : "à rendre"} ${O.quand(c.date, auj)}</p></div>`;
    html += `<div class="pile" style="margin-top:14px">`;
    for (const act of bl.actions) {
      if (!c && ["defi", "urgente", "cours", "replacer"].includes(act.type)) continue;
      if (act.type === "defi") html += `<a class="btn btn-vert" href="#/seance/${cible.id}?defi=${act.minutes}">${esc(act.libelle)}</a>`;
      if (act.type === "cours" && iaDisponible()) html += `<a class="btn btn-jaune" href="#/ia?mode=expliquer&cible=${c.genre === "eval" ? "eval:" : "devoir:"}${c.obj.id}">Demander à l'IA de m'expliquer</a>`;
      if (act.type === "urgente" || act.type === "cours") html += `<a class="btn btn-vert" href="#/seance/${cible.id}" data-coach="${cible.id}">${esc(act.libelle)}</a>`;
      if (act.type === "pause") html += `<a class="btn btn-jaune" href="#/pause${c ? "?apres=" + cible.id : ""}">${esc(act.libelle)}</a>`;
      if (act.type === "planning") html += `<a class="btn btn-clair" href="#/planning">${esc(act.libelle)}</a>`;
      if (act.type === "replacer") html += `<button class="btn btn-clair" id="replacer">${esc(act.libelle)}</button>`;
    }
    if (!c) html += `<div class="carte vide">Rien n'est prévu aujourd'hui : profite-en pour te reposer !</div>`;
    html += `<a class="btn btn-clair btn-petit" href="#/coach${seanceId ? "?seance=" + seanceId : ""}">C'est autre chose</a></div>
      <p class="aide" style="margin-top:14px;text-align:center">Si quelque chose te pèse vraiment, parles-en à un adulte de confiance : un parent, un professeur, l'infirmière scolaire.</p></div>`;
    app.innerHTML = html;
    app.querySelectorAll("[data-coach]").forEach((a) => a.addEventListener("click", () => { coachSeance = a.dataset.coach; }));
    const rp = app.querySelector("#replacer");
    if (rp) rp.onclick = async () => {
      const r = M.repondre(etat, cible.id, "pasfait"); await sauver();
      aCelebrer = { options: {}, message: r.message + " Repose-toi bien." }; aller("#/");
    };
  }

  // ---------- Bilan du dimanche ----------
  function bilanAFaire(auj) {
    const j = O.versDate(auj).getDay();
    if (j !== 0 && j !== 1) return false;
    const samedi = O.ajouterJours(auj, j === 0 ? -1 : -2);
    if (!etat.seances.some((x) => x.faiteLe && O.ecart(O.ajouterJours(samedi, -6), x.faiteLe) >= 0)) return false; // rien cette semaine
    return !etat.bilans.some((b) => O.ecart(samedi, b.le) >= 0);
  }

  function resumeEfforts(depuis, jusqua) {
    const dans = (d) => d && O.ecart(depuis, d) >= 0 && O.ecart(d, jusqua) >= 0;
    const faites = etat.seances.filter((x) => dans(x.faiteLe) && (x.statut === "comprise" || x.statut === "essayee"));
    const sautees = etat.journal.filter((x) => dans(x.le) && x.resultat === "pasfait").length;
    const jours = new Set(faites.map((x) => x.faiteLe)).size;
    return {
      points: Pts.parCategorie(etat, depuis, O.ajouterJours(jusqua, 1)), seances: faites.length, jours, sautees,
      compris: faites.filter((x) => x.statut === "comprise").length, essaye: faites.filter((x) => x.statut === "essayee").length,
      rituel: etat.rituels.some((r) => dans(r.le)),
      devoirsFinis: etat.devoirs.filter((d) => d.fait && dans(d.pour)).length,
      evals: etat.evaluations.filter((e) => dans(e.date)),
    };
  }

  function htmlDeuxIndicateurs(r) {
    const C = Pts.CATEGORIES;
    const totalPts = Object.values(r.points).reduce((a, b) => a + b, 0);
    return `<div class="carte carte-pad"><h3 class="indic-titre">Mes efforts et mes habitudes</h3>
      <p class="aide" style="margin-bottom:8px">${O.pluriel(r.seances, "séance")} sur ${O.pluriel(r.jours, "jour")}${r.rituel ? " · semaine préparée" : ""}${r.devoirsFinis ? ` · ${O.pluriel(r.devoirsFinis, "devoir")} terminé${r.devoirsFinis > 1 ? "s" : ""}` : ""}</p>
      ${Object.keys(C).map((k) => `<div class="ligne-cat"><span class="pt" style="background:${C[k].couleur}"></span><span class="nom">${C[k].nom}</span><span class="val">${r.points[k] || 0} pts</span></div>`).join("")}
      <p class="aide" style="margin-top:6px">${totalPts} points d'effort cette semaine.</p></div>
      <div class="carte carte-pad" style="margin-top:12px"><h3 class="indic-titre">Mes apprentissages</h3>
      <div class="legende" style="font-size:.88rem"><span><b>${r.compris}</b> compris / fait</span><span><b>${r.essaye}</b> à revoir</span></div>
      ${r.evals.length ? `<p class="aide" style="margin-top:8px">Évaluations : ${r.evals.map((e) => `${esc(e.chapitre)}${e.ressenti ? " (" + { bien: "bien", plutot: "plutôt bien", pas: "difficile" }[e.ressenti] + ")" : ""}`).join(", ")}</p>` : ""}
      <p class="aide" style="margin-top:8px">Des efforts réguliers finissent par se voir dans les résultats, même si ça prend du temps.</p></div>`;
  }

  function ecranBilan() {
    const auj = O.aujourdhui();
    const r = resumeEfforts(O.ajouterJours(auj, -6), auj);
    const Q = [["marche", "Qu'est-ce qui a bien fonctionné cette semaine ?"], ["fier", "De quoi suis-je fier ou fière ?"], ["probleme", "Qu'est-ce qui m'a posé problème ?"],
      ["repartition", "Ai-je bien réparti mes devoirs ?"], ["ameliorer", "Qu'est-ce que je pourrais améliorer la semaine prochaine ?"]];
    app.innerHTML = entete("Mon bilan de la semaine", "les 7 derniers jours", true) + `<div class="etroit">${htmlDeuxIndicateurs(r)}
      <form id="f-bilan" style="margin-top:16px">${Q.map(([k, q]) => `<label class="champ"><span>${q}</span><textarea name="${k}" maxlength="400" style="width:100%;border:1px solid var(--bord);border-radius:var(--rayon-petit);padding:10px;min-height:70px"></textarea></label>`).join("")}
        <label class="champ"><span>Mon objectif pour la semaine prochaine</span><input type="text" name="objectif" maxlength="120" placeholder="Ex. : commencer mes devoirs du lundi dès le samedi"></label>
        <label class="case-texte"><input type="checkbox" name="partage"> Je partage mon bilan avec mes parents</label>
        <p class="aide" style="margin-bottom:12px">Sans cette case, tes réponses restent pour toi : tes parents voient seulement que le bilan est fait.</p>
        <button class="btn btn-vert btn-plein">Enregistrer mon bilan</button></form></div>`;
    app.querySelector("#f-bilan").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, reponses = {};
      for (const [k] of Q) reponses[k] = f[k].value.trim();
      etat.bilans.push({ le: auj, reponses, objectif: f.objectif.value.trim(), partage: f.partage.checked });
      const pt = Pts.gagner(etat, "organisation", 5, "Bilan de la semaine", "bilan-" + auj);
      await sauver();
      aCelebrer = { options: {}, message: "Bilan enregistré. Bravo pour ta semaine !" + (pt ? " +5 points d'organisation." : "") };
      aller("#/");
    });
  }

  // ---------- Progression : efforts, apprentissages, récompenses ----------
  function ecranProgres(params) {
    const vue = (params && params.get("vue")) || "efforts";
    const auj = O.aujourdhui();
    let html = entete("Ma progression", "", false) + `<div class="etroit"><div class="segment" role="tablist">
      <button class="${vue === "efforts" ? "actif" : ""}" data-vue="efforts">Mes efforts</button>
      <button class="${vue === "apprentissages" ? "actif" : ""}" data-vue="apprentissages">Ce que j'apprends</button>
      <button class="${vue === "recompenses" ? "actif" : ""}" data-vue="recompenses">Récompenses</button></div>`;
    if (vue === "efforts") {
      const msgs = (etat.messagesParent || []).slice(-3).reverse();
      if (msgs.length) html += `<div class="carte carte-pad" style="margin-bottom:12px"><b>Messages de tes parents</b>${msgs.map((m) => `<p class="conseil ok">${esc(m.texte || "Bravo !")}${m.points ? ` <b>+${m.points} pts</b>` : ""}</p>`).join("")}</div>`;
      (etat.messagesParent || []).forEach((m) => { m.lu = true; }); sauver();
      const suite = Pts.joursDeSuite(etat, auj);
      html += `<div class="carte carte-pad" style="margin-bottom:12px;text-align:center"><p class="gros-chiffre">${Pts.total(etat)}</p><p class="aide">points d'effort gagnés depuis le début${suite >= 2 ? ` · ${suite} jours de travail d'affilée` : ""}</p></div>`;
      html += htmlDeuxIndicateurs(resumeEfforts(O.ajouterJours(auj, -6), auj));
      html += `<div class="carte carte-pad" style="margin-top:12px"><b>D'où viennent les points ?</b>${Object.values(Pts.CATEGORIES).map((c) => `<p class="aide" style="margin-top:6px"><b style="color:${c.couleur}">${c.nom}</b> : ${c.aide}</p>`).join("")}
        <p class="aide" style="margin-top:8px">On ne perd jamais de points : ni pour une note, ni pour une journée sans travail.</p></div>`;
    }
    if (vue === "apprentissages") {
      const p = M.progression(etat);
      const tot = p.reduce((a, x) => ({ c: a.c + x.compris, e: a.e + x.essaye, s: a.s + x.pasfait }), { c: 0, e: 0, s: 0 });
      html += `<div class="carte carte-pad"><div class="legende" style="font-size:.9rem">
        <span><span class="pt" style="background:var(--vert)"></span><b>${tot.c}</b> compris</span>
        <span><span class="pt" style="background:#7EC8E3"></span><b>${tot.e}</b> à revoir</span>
        <span><span class="pt" style="background:#D8CDB8"></span><b>${tot.s}</b> sautées</span></div>
        <p class="aide" style="margin-top:8px">« À revoir » : les séances où tu as répondu « pas encore, mais j'ai essayé ». C'est normal : c'est comme ça qu'on apprend.</p></div>`;
      if (!p.length) html += `<div class="carte vide" style="margin-top:12px">Ta progression apparaîtra ici après tes premières séances.</div>`;
      for (const x of p) {
        const total = x.compris + x.essaye + x.pasfait || 1;
        html += `<div class="carte carte-pad" style="margin-top:12px;--couleur:${x.matiere.couleur}"><span class="tag" style="font-size:.8rem">${esc(x.matiere.nom)}</span>
          <div class="barre-prog"><i style="width:${100 * x.compris / total}%;background:var(--vert)"></i><i style="width:${100 * x.essaye / total}%;background:#7EC8E3"></i><i style="width:${100 * x.pasfait / total}%;background:#D8CDB8"></i></div>
          <div class="legende"><span><b>${x.compris}</b> compris</span><span><b>${x.essaye}</b> à revoir</span><span><b>${x.pasfait}</b> sautée${x.pasfait > 1 ? "s" : ""}</span></div>
          ${x.aRevoir.length ? `<p class="aide" style="margin-top:10px"><b style="color:var(--encre)">Chapitres à revoir :</b> ${x.aRevoir.map((e) => `<a href="#/eval/${e.id}" style="color:var(--vert)">${esc(e.chapitre)}</a>`).join(", ")}</p>` : ""}</div>`;
      }
    }
    if (vue === "recompenses") {
      const dispo = Pts.disponible(etat);
      html += `<div class="carte carte-pad" style="text-align:center;margin-bottom:12px"><p class="gros-chiffre">${dispo}</p><p class="aide">points disponibles${Pts.enAttente(etat) ? ` (${Pts.enAttente(etat)} en attente de réponse)` : ""}</p></div>`;
      const dem = etat.points.demandes.slice(-5).reverse();
      if (dem.length) html += `<div class="section-titre"><h2>Mes demandes</h2></div><div class="carte">${dem.map((d) => `<div class="ligne"><div class="t"><h3>${esc(d.nom)}</h3><p>${d.cout} pts · ${O.dateCourte(d.le)}${d.mot ? " · « " + esc(d.mot) + " »" : ""}</p></div>
        <span class="statut ${d.statut === "accordee" ? "comprise" : d.statut === "attente" ? "essayee" : "sautee"}">${{ attente: "en attente", accordee: "accordée", reportee: "plus tard" }[d.statut]}</span></div>`).join("")}</div>`;
      const actives = etat.recompenses.filter((r) => r.active);
      if (!actives.length) html += `<div class="carte vide">Tes parents n'ont pas encore choisi de récompenses.</div>`;
      for (const [cat, nom] of Object.entries(Pts.CATS_RECOMPENSES)) {
        const l = actives.filter((r) => r.cat === cat).sort((a, b) => a.cout - b.cout); if (!l.length) continue;
        html += `<div class="section-titre"><h2>${nom}</h2></div><div class="carte">${l.map((r) => `<div class="ligne"><div class="t"><h3>${esc(r.nom)}</h3><p>${r.cout} points${r.condition ? " · " + esc(r.condition) : ""}</p></div>
          <button class="btn ${dispo >= r.cout ? "btn-vert" : "btn-clair"} btn-petit" data-demander="${r.id}" ${dispo >= r.cout ? "" : "disabled"}>${dispo >= r.cout ? "Demander" : `il manque ${r.cout - dispo} pt${r.cout - dispo > 1 ? "s" : ""}`}</button></div>`).join("")}</div>`;
      }
      html += `<p class="aide" style="margin-top:12px;text-align:center">Les récompenses se décident en famille. Elles ne remplacent jamais les moments que tu as déjà.</p>`;
    }
    app.innerHTML = html + `</div>`;
    app.querySelectorAll("[data-vue]").forEach((b) => b.onclick = () => { history.replaceState(null, "", "#/progres?vue=" + b.dataset.vue); afficher(); });
    app.querySelectorAll("[data-demander]").forEach((b) => b.onclick = async () => {
      const r = etat.recompenses.find((x) => x.id === b.dataset.demander);
      if (!(await D.confirmer("Demander cette récompense ?", `${r.nom} (${r.cout} points). Un parent va regarder ta demande.`, "Demander"))) return;
      const res = Pts.demander(etat, r.id); await sauver(); toast(res.message); afficher();
    });
  }

  // ---------- Agenda (.ics) ----------
  async function exporterAgenda(seulementNouveaux) {
    const { texte, ids, nb } = window.Agenda.fabriquer(etat, seulementNouveaux);
    if (!nb) return toast(seulementNouveaux ? "Tout est déjà dans ton agenda." : "Rien à ajouter pour l'instant.");
    const nom = `revisions-${O.aujourdhui()}.ics`;
    const fichier = new File([texte], nom, { type: "text/calendar" });
    let ok = false;
    try {
      if (navigator.canShare && navigator.canShare({ files: [fichier] }) && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        await navigator.share({ files: [fichier], title: "Mes révisions" }); ok = true;
      }
    } catch (e) { if (e.name === "AbortError") return; }
    if (!ok) { telecharger(fichier, nom); ok = true; }
    etat.reglages.exportes = Array.from(new Set([...(etat.reglages.exportes || []), ...ids])).slice(-2000);
    await sauver();
    toast(`${O.pluriel(nb, "rendez-vous")} envoyé${nb > 1 ? "s" : ""} vers ton agenda. Ouvre le fichier et accepte l'ajout.`, 6000);
  }

  function telecharger(blob, nom) {
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = u; a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }

  // ---------- Espace parent ----------
  let essaisRates = 0, bloqueJusqua = 0;

  function ecranParent() {
    if (!etat.parent || !etat.parent.pin) return ecranCreerCode();
    if (!parentOuvert) return ecranCodeParent();
    return ecranEspaceParent();
  }

  const codeValide = (c) => /^\d{4,6}$/.test(c);

  function ecranCreerCode(apresSecours) {
    app.innerHTML = entete("Espace parent", "", false) + `<div class="etroit"><div class="carte carte-pad">
      <h2 style="font-size:1.05rem;margin-bottom:6px">${apresSecours ? "Choisissez un nouveau code" : "Créez le code parent"}</h2>
      <p class="aide" style="margin-bottom:14px">L'espace parent regroupe les réglages, les disponibilités, la sauvegarde et, bientôt, les récompenses.
        Ce code (4 à 6 chiffres) évite que ${esc(etat.prenom)} les modifie. Il reste sur cet appareil.</p>
      <form id="f-code" novalidate>
        <label class="champ"><span>Code parent</span><input class="pin" type="password" inputmode="numeric" maxlength="6" name="c1" autocomplete="new-password"></label>
        <label class="champ"><span>Retapez le code</span><input class="pin" type="password" inputmode="numeric" maxlength="6" name="c2" autocomplete="new-password"></label>
        <p class="aide" id="err" style="color:var(--danger);margin-bottom:10px" hidden></p>
        <button class="btn btn-vert btn-plein">Créer le code</button></form></div></div>`;
    app.querySelector("#f-code").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, err = app.querySelector("#err");
      const montrer = (t) => { err.textContent = t; err.hidden = false; };
      if (!codeValide(f.c1.value)) return montrer("Le code doit faire 4 à 6 chiffres.");
      if (f.c1.value !== f.c2.value) return montrer("Les deux codes ne sont pas identiques.");
      if (!window.Securite.disponible()) return montrer("Ce navigateur ne permet pas de protéger le code. Ouvrez l'application depuis son adresse https.");
      const secours = window.Securite.codeSecours();
      const r = await D.ouvrir({
        titre: "Notez ce code de secours",
        html: `<p class="code-secours">${secours}</p><p class="aide" style="margin-bottom:10px">Il sert uniquement si vous oubliez le code parent. Notez-le sur papier et gardez-le hors de portée de ${esc(etat.prenom)}. Il ne sera plus affiché.</p>`,
        champs: [{ nom: "note", type: "case", libelle: "Je l'ai noté" }],
        boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Continuer", valeur: "ok", style: "vert" }],
        verifier: (v, val) => (v === "ok" && !val.note ? "Cochez « Je l'ai noté » pour continuer." : null),
      });
      if (r.bouton !== "ok") return;
      etat.parent = { pin: await window.Securite.empreinte(f.c1.value), secours: await window.Securite.empreinte(secours.replace("-", "")) };
      await sauver();
      await S.pourTousLesProfils((e) => { e.parent = etat.parent; }); // un seul code parent pour tous les enfants
      parentOuvert = true;
      toast("Code parent créé.");
      afficher();
    });
  }

  function ecranCodeParent() {
    app.innerHTML = entete("Espace parent", "", false) + `<div class="etroit"><div class="carte carte-pad" style="text-align:center">
      <p class="aide" style="margin-bottom:14px">Cet espace est réservé aux parents.</p>
      <form id="f-pin" novalidate>
        <input class="pin pin-grand" type="password" inputmode="numeric" maxlength="6" name="pin" autocomplete="off" aria-label="Code parent" placeholder="••••">
        <p class="aide" id="err" style="color:var(--danger);margin:8px 0" hidden></p>
        <button class="btn btn-vert btn-plein" style="margin-top:12px">Entrer</button></form>
      <button class="btn btn-clair btn-petit" id="oubli" style="margin-top:14px">Code oublié ?</button></div></div>`;
    const champ = app.querySelector("[name=pin]"); setTimeout(() => champ.focus(), 50);
    app.querySelector("#f-pin").addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = app.querySelector("#err");
      if (Date.now() < bloqueJusqua) { err.textContent = "Trop d'essais. Patientez 30 secondes."; err.hidden = false; return; }
      if (await window.Securite.verifier(champ.value, etat.parent.pin)) { essaisRates = 0; parentOuvert = true; afficher(); return; }
      essaisRates++;
      if (essaisRates >= 5) { bloqueJusqua = Date.now() + 30000; essaisRates = 0; }
      err.textContent = "Code incorrect."; err.hidden = false; champ.value = ""; champ.focus();
    });
    app.querySelector("#oubli").onclick = async () => {
      const r = await D.ouvrir({
        titre: "Code oublié", texte: "Tapez le code de secours noté lors de la création du code parent (8 caractères).",
        champs: [{ nom: "code", libelle: "Code de secours", placeholder: "ABCD-EFGH", max: 9 }],
        boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Valider", valeur: "ok", style: "vert" }],
        verifier: async (v, val) => (v === "ok" && !(await window.Securite.verifier(val.code.toUpperCase().replace(/[^A-Z0-9]/g, ""), etat.parent.secours)) ? "Ce code de secours n'est pas le bon." : null),
      });
      if (r.bouton === "ok") ecranCreerCode(true);
    };
  }

  function ecranEspaceParent() {
    const r = etat.reglages, dispo = etat.dispo;
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const installee = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const ORDRE_JOURS = [1, 2, 3, 4, 5, 6, 0];
    const CHOIX_MIN = [0, 20, 30, 40, 60, 80, 100, 120];
    const enfants = S.listeProfils().filter((p) => p.prenom);
    let html = `<header class="entete"><img class="logo" src="icons/sablier.svg" alt=""><h1><span class="sous">réservé aux parents${enfants.length > 1 ? " · réglages de " + esc(etat.prenom) : ""}</span>Espace parent</h1>
      <button class="btn btn-clair btn-petit" id="verrouiller">Verrouiller</button></header><div class="etroit">`;
    if (!installee) html += `<div class="bandeau bandeau-jaune" style="margin-bottom:16px"><div class="t"><b>Installer l'application</b><br>
      <span class="aide">${ios ? "Dans Safari, touchez le bouton Partager (carré avec une flèche), puis « Sur l'écran d'accueil »." : invitationInstall ? "Ajoutez-la à l'écran d'accueil : elle marchera même sans Internet." : "Dans le menu du navigateur, choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil »."}</span>
      ${invitationInstall ? `<div style="margin-top:8px"><button class="btn btn-vert btn-petit" id="installer">Installer</button></div>` : ""}</div></div>`;
    html += `<div class="section-titre"><h2>Les enfants</h2><span>${enfants.length}</span></div><div class="carte">
      ${enfants.map((p) => `<div class="ligne"><span class="qui-initiale petit">${esc(p.prenom.charAt(0).toUpperCase())}</span><div class="t"><h3>${esc(p.prenom)}</h3><p>${esc(p.classe || "")}${p.id === S.profilActif() ? " · réglages affichés ici" : ""}</p></div>
        ${p.id === S.profilActif() ? "" : `<button class="btn btn-clair btn-petit" data-enfant="${p.id}">Voir ses réglages</button>`}</div>`).join("")}
      <div class="ligne"><button class="btn btn-vert btn-petit" id="ajout-enfant">+ Ajouter un enfant</button></div></div>
      <p class="aide" style="margin:6px 2px 0">Chaque enfant a son parcours, ses devoirs, ses points et ses récompenses. Le code parent est le même pour tous.</p>`;
    html += htmlTableauDeBord();

    // Récompenses familiales
    html += `<div class="section-titre"><h2>Récompenses familiales</h2><span>${etat.recompenses.filter((x) => x.active).length} actives</span></div><div class="carte">
      ${etat.recompenses.map((x) => `<div class="ligne recomp ${x.active ? "" : "inactive"}"><div class="t"><span class="tag" style="--couleur:var(--encre-douce)">${Pts.CATS_RECOMPENSES[x.cat] || ""}</span><h3>${esc(x.nom)}</h3>
        <div class="recomp-reglages"><label>Coût <input type="number" min="5" max="999" step="5" value="${x.cout}" data-cout="${x.id}"> pts</label>
        <input type="text" maxlength="80" placeholder="Condition (facultatif)" value="${esc(x.condition || "")}" data-cond="${x.id}"></div></div>
        <button class="mini texte" data-actif="${x.id}">${x.active ? "Désactiver" : "Activer"}</button></div>`).join("")}
      <div class="ligne"><button class="btn btn-clair btn-petit" id="ajout-recomp">+ Ajouter une récompense</button></div></div>
      <p class="aide" style="margin:6px 2px 0">Une récompense ne doit jamais devenir un moyen de pression : l'affection, le repos et les loisirs essentiels ne dépendent pas des points.</p>`;

    // Profil
    html += `<div class="section-titre"><h2>Profil de ${esc(etat.prenom)}</h2></div><div class="carte carte-pad">
      <label class="champ"><span>Prénom</span><input type="text" id="prenom" maxlength="24" value="${esc(etat.prenom)}"></label>
      <div class="champ"><span>Classe</span><div class="puces niveaux" id="classe">${S.CLASSES.map((c) => `<button class="puce sans-point ${etat.profil.classe === c ? "actif" : ""}" data-c="${c}">${c}</button>`).join("")}</div></div>
      <div class="champ" style="margin-bottom:0"><span>Matières affichées</span><p class="aide" style="margin-bottom:8px">Touchez une matière pour l'afficher ou la masquer.</p>
        <div class="puces" id="matieres">${etat.matieres.map((m) => `<button class="puce ${m.cachee ? "masquee" : "actif"}" data-m="${m.id}" style="--couleur:${m.couleur}">${esc(m.nom)}</button>`).join("")}
        <button class="puce sans-point" id="ajout-matiere">+ Autre matière</button></div></div>
      <div class="champ" style="margin:14px 0 0"><span>Carte du parcours</span><div class="choix-theme" id="theme-parcours">
        ${Object.entries(window.Parcours.THEMES).map(([k, t]) => `<button type="button" class="theme ${window.Parcours.themeDe(etat) === t ? "actif" : ""}" data-t="${k}"><img src="${t.vignette}" alt=""><b>${t.nom}</b></button>`).join("")}</div>
        <p class="aide" style="margin-top:6px">Changer de carte ne fait perdre aucun pas.</p></div>
      ${peutParler() ? `<label class="case-texte" style="margin-top:14px"><input type="checkbox" id="ecouter" ${r.ecouter ? "checked" : ""}> Bouton « Écouter » : l'appareil lit la page à voix haute (utile pour les plus jeunes ; rien n'est envoyé sur Internet)</label>` : ""}</div>`;

    // Disponibilités
    html += `<div class="section-titre"><h2>Disponibilités et repos</h2></div><div class="carte carte-pad">
      <p class="aide" style="margin-bottom:12px">Temps de travail maximum pour chaque jour. L'application ne le dépasse pas d'elle-même et n'utilise jamais un jour de repos. Notez les activités (sport, musique…) pour vous en souvenir.</p>
      <div class="dispo">${ORDRE_JOURS.map((j) => `<div class="dispo-jour"><b>${O.JOURS[j][0].toUpperCase() + O.JOURS[j].slice(1)}</b>
        <select data-j="${j}" aria-label="Temps de travail le ${O.JOURS[j]}">${CHOIX_MIN.map((m) => `<option value="${m}" ${(+dispo.jours[j]) === m ? "selected" : ""}>${m === 0 ? "Repos" : m + " min"}</option>`).join("")}</select>
        <input type="text" data-a="${j}" maxlength="40" placeholder="Activité" value="${esc((dispo.activites || {})[j] || "")}"></div>`).join("")}</div>
      <div class="champ" style="margin:14px 0 0"><span>Jours sans travail (vacances, sortie…)</span>
        <div class="rangee-boutons"><input type="date" id="exception" min="${O.aujourdhui()}" style="flex:1;border:1px solid var(--bord);border-radius:var(--rayon-petit);padding:10px;min-height:44px"><button class="btn btn-clair btn-petit" id="ajout-exception" style="flex:none">Ajouter</button></div>
        <div class="puces" style="margin-top:8px">${(dispo.exceptions || []).filter((d) => O.ecart(O.aujourdhui(), d) >= 0).sort().map((d) => `<button class="puce sans-point" data-ex="${d}">${O.dateCourte(d)} ✕</button>`).join("")}</div></div>
      <button class="btn btn-vert btn-plein" id="reorganiser" style="margin-top:16px">Réorganiser les séances à venir</button>
      <p class="aide" style="margin-top:6px">Les nouveaux réglages s'appliquent tout de suite aux nouvelles évaluations et aux nouveaux devoirs. Ce bouton les applique aussi à ce qui est déjà prévu.</p></div>`;

    // Durées
    html += `<div class="section-titre"><h2>Durée des séances</h2></div><div class="carte carte-pad">
      <div class="champ"><span>Séance de révision</span><div class="puces niveaux" id="duree-rev">${[10, 15, 20, 25, 30].map((n) => `<button class="puce sans-point ${r.dureeRevision === n ? "actif" : ""}" data-n="${n}">${n} min</button>`).join("")}</div></div>
      <div class="champ" style="margin-bottom:0"><span>Séance la plus longue pour un devoir</span><div class="puces niveaux" id="duree-max">${[15, 20, 30, 45].map((n) => `<button class="puce sans-point ${r.dureeMaxSeance === n ? "actif" : ""}" data-n="${n}">${n} min</button>`).join("")}</div>
        <p class="aide" style="margin-top:6px">Un devoir plus long est coupé en plusieurs séances. Des séances courtes avec des pauses marchent mieux : 10 à 15 minutes vers 8-9 ans, 20 à 30 minutes au collège.</p></div>
      <div class="champ" style="margin:14px 0 0"><span>Durée des pauses</span><div class="puces niveaux" id="duree-pause">${[3, 5, 10].map((n) => `<button class="puce sans-point ${r.dureePause === n ? "actif" : ""}" data-n="${n}">${n} min</button>`).join("")}</div></div></div>`;

    // Agenda
    html += `<div class="section-titre"><h2>Agenda du téléphone</h2></div><div class="carte carte-pad">
      <label class="champ"><span>Heure des rappels</span><input type="time" id="heure" value="${r.heureRappel}"></label>
      <button class="btn btn-clair btn-petit" id="agenda-tout">Tout renvoyer à l'agenda (nouveau téléphone)</button></div>`;

    // Sauvegarde
    html += `<div class="section-titre"><h2>Sauvegarde</h2><span>${r.derniereSauvegarde ? "dernière : " + O.dateCourte(r.derniereSauvegarde) : "jamais"}</span></div>
      <div class="carte carte-pad"><p class="aide" style="margin-bottom:12px">Les données restent sur cet appareil. La sauvegarde est un fichier protégé par un mot de passe, à garder ailleurs (ordinateur, clé USB, e-mail à vous-même). Sans le mot de passe, personne ne peut l'ouvrir, et il ne peut pas être récupéré s'il est oublié.</p>
      <div class="pile"><button class="btn btn-vert" id="sauver">Sauvegarder</button>
      <label class="btn btn-clair">Restaurer une sauvegarde<input type="file" accept=".json,application/json" id="restaurer" hidden></label></div></div>`;

    const ia = etat.ia, jIA = ia.journal.slice(-40).reverse();
    const NOMS_MODES = { expliquer: "Comprendre", fiche: "Fiche à trous", brevet: "Type brevet", interroger: "Interroge-moi" };
    html += `<div class="section-titre"><h2>Aide de l'IA (Claude)</h2><span>${ia.actif ? "activée" : "désactivée"}</span></div><div class="carte carte-pad">
      <p class="aide" style="margin-bottom:12px">L'IA explique les cours, prépare des fiches à trous, des questions type brevet, et interroge votre enfant. Elle guide sans faire les devoirs. Il faut votre relais Netlify et votre code familial.</p>
      <label class="case-texte"><input type="checkbox" id="ia-actif" ${ia.actif ? "checked" : ""}> Activer l'aide de l'IA</label>
      <div class="champ"><span>Fonctionnement</span><div class="puces niveaux" id="ia-mode">
        <button class="puce sans-point ${ia.mode === "copier" ? "actif" : ""}" data-m="copier">Copier-coller (gratuit)</button>
        <button class="puce sans-point ${ia.mode === "relais" ? "actif" : ""}" data-m="relais">Relais (aide intégrée)</button></div>
        <p class="aide" style="margin-top:6px">${ia.mode === "copier" ? "L'application prépare la demande ; vous la collez dans votre propre Claude, avec votre enfant. Rien n'est envoyé par l'application." : "L'aide s'affiche dans l'application, via votre relais Netlify et votre clé API (payante à l'usage)."}</p></div>
      <div ${ia.mode === "copier" ? "hidden" : ""}>
      <label class="champ"><span>Adresse du relais</span><input type="text" id="ia-url" placeholder="https://mon-relais.netlify.app" value="${esc(ia.url)}" inputmode="url" autocomplete="off"></label>
      <label class="champ"><span>Code familial</span><input type="password" id="ia-code" value="${esc(ia.code)}" autocomplete="new-password"></label>
      <div class="champ"><span>Questions maximum par jour</span><div class="puces niveaux" id="ia-limite">${[15, 30, 50].map((n) => `<button class="puce sans-point ${ia.limiteJour === n ? "actif" : ""}" data-n="${n}">${n}</button>`).join("")}</div></div>
      <button class="btn btn-clair btn-petit" id="ia-test">Tester la connexion</button>
      <p class="aide" id="ia-resultat" style="margin-top:8px"></p></div>
      <details style="margin-top:10px"><summary class="aide" style="cursor:pointer">Questions posées par votre enfant (${ia.journal.length})</summary>
        ${jIA.length ? `<div class="journal-ia">${jIA.map((x) => `<p><span class="aide">${O.dateCourte(x.le)} · ${NOMS_MODES[x.mode] || x.mode}${x.chapitre ? " · " + esc(x.chapitre) : ""}</span><br>${esc(x.question)}</p>`).join("")}</div>
        <button class="btn btn-clair btn-petit" id="ia-effacer" style="margin-top:8px">Effacer l'historique</button>` : `<p class="aide" style="margin-top:6px">Aucune question pour l'instant.</p>`}</details></div>`;
    html += `<div class="section-titre"><h2>Code parent</h2></div><div class="carte carte-pad"><button class="btn btn-clair btn-plein" id="changer-code">Changer le code parent</button></div>`;
    html += `<div class="section-titre"><h2>Confidentialité</h2></div><div class="carte carte-pad aide">
      Aucune donnée n'est collectée. L'application ne se connecte à aucun serveur : le prénom, les devoirs, les cours et les photos restent sur cet appareil. Le code parent protège les réglages au quotidien ; ce n'est pas un coffre-fort.
      En mode copier-coller, l'application n'envoie rien : c'est vous qui collez la demande dans votre propre Claude. En mode relais, seuls le cours et la question sont envoyés, par votre relais, au service Claude (Anthropic) ; jamais le prénom.
      Une application gratuite proposée par l'association Al-Asr.</div>`;
    html += enfants.length > 1 ? `<div class="section-titre"><h2>Retirer ${esc(etat.prenom)}</h2></div><div class="carte carte-pad">
      <p class="aide" style="margin-bottom:10px">Efface le parcours, les devoirs, les cours et les photos de ${esc(etat.prenom)} sur cet appareil. Les autres enfants ne sont pas touchés. Faites d'abord une sauvegarde.</p>
      <button class="btn btn-danger btn-plein" id="effacer">Effacer les données de ${esc(etat.prenom)}</button></div></div>`
      : `<div class="section-titre"><h2>Tout recommencer</h2></div><div class="carte carte-pad">
      <p class="aide" style="margin-bottom:10px">Efface toutes les données de cet appareil. Faites d'abord une sauvegarde.</p>
      <button class="btn btn-danger btn-plein" id="effacer">Effacer toutes les données</button></div></div>`;
    app.innerHTML = html;

    const q = (x) => app.querySelector(x);
    const enregistrer = async (msg) => { await sauver(); if (msg) toast(msg); };
    q("#verrouiller").onclick = () => { parentOuvert = false; if (enfants.length > 1) choixFait = false; aller("#/"); };
    app.querySelectorAll("[data-enfant]").forEach((b) => b.onclick = async () => {
      etat = await S.choisirProfil(b.dataset.enfant); completer(etat); M.nettoyer(etat); await sauver();
      choixFait = true; afficher(); toast("Réglages de " + etat.prenom + ".");
    });
    q("#ajout-enfant").onclick = async () => {
      if (!(await D.confirmer("Ajouter un enfant ?", "Un nouveau profil va être créé sur cet appareil. Votre enfant tapera son prénom, choisira sa classe et sa carte. Le code parent reste le même.", "Créer le profil", "vert"))) return;
      etat = await S.creerProfil(etat.parent); completer(etat); await sauver();
      parentOuvert = false; history.replaceState(null, "", "#/"); afficher();
    };
    q("#theme-parcours").onclick = async (e) => {
      const b = e.target.closest("[data-t]"); if (!b) return;
      etat.parcours = etat.parcours || { coffres: 0, trophees: 0, objectif: null };
      etat.parcours.theme = b.dataset.t; await enregistrer("Carte choisie."); afficher();
    };
    if (q("#ecouter")) q("#ecouter").onchange = (e) => { r.ecouter = e.target.checked; enregistrer(r.ecouter ? "Bouton « Écouter » activé." : "Bouton « Écouter » désactivé."); };
    lierTableauDeBord();
    app.querySelectorAll("[data-cout]").forEach((i) => i.onchange = async () => { const x = etat.recompenses.find((r) => r.id === i.dataset.cout); x.cout = Math.max(5, Math.round(+i.value || x.cout)); await enregistrer("Coût enregistré."); });
    app.querySelectorAll("[data-cond]").forEach((i) => i.onchange = async () => { etat.recompenses.find((r) => r.id === i.dataset.cond).condition = i.value.trim(); await enregistrer("Condition enregistrée."); });
    app.querySelectorAll("[data-actif]").forEach((b) => b.onclick = async () => { const x = etat.recompenses.find((r) => r.id === b.dataset.actif); x.active = !x.active; await enregistrer(); afficher(); });
    q("#ajout-recomp").onclick = async () => {
      const rr = await D.ouvrir({ titre: "Ajouter une récompense", html: `<label class="champ"><span>Catégorie</span><select name="cat" class="select-dialogue">${Object.entries(Pts.CATS_RECOMPENSES).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>`,
        champs: [{ nom: "nom", libelle: "Récompense", max: 60, placeholder: "Ex. : choisir le dessert du dimanche" }, { nom: "cout", libelle: "Coût en points", type: "number", valeur: "40" }],
        boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Ajouter", valeur: "ok", style: "vert" }],
        verifier: (v, val) => (v === "ok" && !val.nom.trim() ? "Écrivez la récompense." : null),
        surOuverture: (f) => { f._cat = f.querySelector("select[name=cat]"); } });
      if (rr.bouton !== "ok") return;
      const cat = document.querySelector(".select-dialogue") ? document.querySelector(".select-dialogue").value : "famille";
      etat.recompenses.push({ id: "r-" + O.id(), cat: rr.valeurs.cat || cat, nom: rr.valeurs.nom.trim(), cout: Math.max(5, Math.round(+rr.valeurs.cout || 40)), active: true, condition: "" });
      await enregistrer("Récompense ajoutée."); afficher();
    };
    if (q("#installer")) q("#installer").onclick = async () => { invitationInstall.prompt(); await invitationInstall.userChoice; invitationInstall = null; afficher(); };
    q("#prenom").onchange = (e) => { const v = e.target.value.trim(); if (v) { etat.prenom = v; enregistrer("Prénom enregistré."); } };
    q("#classe").onclick = async (e) => {
      const b = e.target.closest("[data-c]"); if (!b) return;
      const avant = O.cycle(etat.profil.classe);
      etat.profil.classe = b.dataset.c; S.adapterMatieres(etat);
      if (O.cycle(b.dataset.c) !== avant && O.cycle(b.dataset.c) !== "c") S.reglagesDeDepart(etat);
      await enregistrer("Classe enregistrée."); afficher();
    };
    q("#matieres").onclick = async (e) => {
      const b = e.target.closest("[data-m]");
      if (b) { const m = etat.matieres.find((x) => x.id === b.dataset.m); m.cachee = !m.cachee; m.perso = true; await enregistrer(); afficher(); return; }
      if (e.target.id !== "ajout-matiere") return;
      const rr = await D.ouvrir({ titre: "Ajouter une matière", champs: [{ nom: "nom", libelle: "Nom de la matière", max: 30, placeholder: "Ex. : Latin" }],
        boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Ajouter", valeur: "ok", style: "vert" }],
        verifier: (v, val) => (v === "ok" && !val.nom.trim() ? "Écrivez un nom." : null) });
      if (rr.bouton !== "ok") return;
      const couleurs = ["#8A6FD1", "#C77D3A", "#3A8FB7", "#B5577A", "#5E8C3A", "#7A7A7A"];
      etat.matieres.push({ id: "p" + O.id().slice(0, 6), nom: rr.valeurs.nom.trim(), couleur: couleurs[etat.matieres.length % couleurs.length], perso: true });
      await enregistrer("Matière ajoutée."); afficher();
    };
    app.querySelectorAll("select[data-j]").forEach((sel) => sel.onchange = () => { dispo.jours[sel.dataset.j] = +sel.value; enregistrer("Disponibilité enregistrée."); });
    app.querySelectorAll("input[data-a]").forEach((inp) => inp.onchange = () => { dispo.activites = dispo.activites || {}; dispo.activites[inp.dataset.a] = inp.value.trim(); enregistrer(); });
    q("#ajout-exception").onclick = async () => {
      const v = q("#exception").value; if (!v) return;
      dispo.exceptions = Array.from(new Set([...(dispo.exceptions || []), v])); await enregistrer("Jour sans travail ajouté."); afficher();
    };
    app.querySelectorAll("[data-ex]").forEach((b) => b.onclick = async () => { dispo.exceptions = dispo.exceptions.filter((d) => d !== b.dataset.ex); await enregistrer(); afficher(); });
    q("#reorganiser").onclick = async () => {
      if (!(await D.confirmer("Réorganiser les séances à venir ?", "Les séances prévues seront replacées selon les disponibilités. Les séances déjà faites ne changent pas. Les séances que votre enfant avait déplacées lui-même seront aussi replacées.", "Réorganiser"))) return;
      const auj = O.aujourdhui();
      etat.seances = etat.seances.filter((x) => x.statut !== "prevue");
      for (const ev of M.evalsAVenir(etat, auj)) M.planifier(etat, ev, auj);
      for (const d of etat.devoirs.filter((x) => !x.fait && O.ecart(auj, x.pour) > 0).sort((a, b) => (a.pour < b.pour ? -1 : 1))) M.planifierDevoir(etat, d, auj);
      await enregistrer("Séances réorganisées.");
    };
    const choixDuree = (sel, cle) => q(sel).onclick = async (e) => {
      const b = e.target.closest("[data-n]"); if (!b) return;
      r[cle] = +b.dataset.n; await enregistrer("C'est noté. Ça s'appliquera aux prochaines séances créées."); afficher();
    };
    choixDuree("#duree-rev", "dureeRevision"); choixDuree("#duree-max", "dureeMaxSeance"); choixDuree("#duree-pause", "dureePause");
    q("#heure").onchange = (e) => { if (e.target.value) { r.heureRappel = e.target.value; enregistrer("Heure enregistrée."); } };
    q("#agenda-tout").onclick = () => exporterAgenda(false);
    q("#sauver").onclick = sauvegarder;
    q("#restaurer").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) restaurerFichier(f); };
    q("#changer-code").onclick = () => ecranCreerCode(true);
    q("#ia-mode").onclick = async (e) => { const b = e.target.closest("[data-m]"); if (!b) return; ia.mode = b.dataset.m; await enregistrer(); afficher(); };
    q("#ia-actif").onchange = async (e) => { ia.actif = e.target.checked; await enregistrer(ia.actif ? "Aide de l'IA activée." : "Aide de l'IA désactivée."); };
    q("#ia-url").onchange = async (e) => { ia.url = e.target.value.trim().replace(/\/+$/, ""); await enregistrer("Adresse enregistrée."); };
    q("#ia-code").onchange = async (e) => { ia.code = e.target.value.trim(); await enregistrer("Code familial enregistré."); };
    q("#ia-limite").onclick = async (e) => { const b = e.target.closest("[data-n]"); if (!b) return; ia.limiteJour = +b.dataset.n; await enregistrer(); afficher(); };
    q("#ia-test").onclick = async () => {
      const out = q("#ia-resultat"); out.textContent = "Connexion…";
      try { await appelIA({ mode: "expliquer", classe: etat.profil.classe, matiere: "Test", chapitre: "Test de connexion", cours: {}, messages: [{ role: "user", texte: "Réponds seulement : « Connexion réussie ! »" }] }); out.textContent = "Connexion réussie : l'aide de l'IA est prête."; }
      catch (err) { out.textContent = "Échec : " + err.message; }
    };
    const eff = q("#ia-effacer"); if (eff) eff.onclick = async () => { if (await D.confirmer("Effacer l'historique ?", "La liste des questions posées sera effacée de cet appareil.", "Effacer", "danger")) { ia.journal = []; await enregistrer("Historique effacé."); afficher(); } };
    q("#effacer").onclick = async () => {
      const plusieurs = enfants.length > 1;
      const rr = await D.ouvrir({ titre: plusieurs ? `Effacer les données de ${etat.prenom} ?` : "Effacer toutes les données ?", texte: (plusieurs ? `Le parcours, les devoirs, les cours et les photos de ${etat.prenom} seront supprimés de cet appareil.` : "Le parcours, les devoirs, les cours, les photos et les réglages seront supprimés de cet appareil.") + " Pour confirmer, écrivez EFFACER.",
        champs: [{ nom: "mot", libelle: "", placeholder: "EFFACER" }], boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Effacer", valeur: "ok", style: "danger" }],
        verifier: (v, val) => (v === "ok" && val.mot !== "EFFACER" ? "Écrivez EFFACER en majuscules." : null) });
      if (rr.bouton !== "ok") return;
      parentOuvert = false;
      if (plusieurs) { await S.supprimerProfil(S.profilActif()); etat = await S.lireEtat(); if (etat) completer(etat); choixFait = false; history.replaceState(null, "", "#/"); afficher(); return; }
      await S.toutEffacer(); etat = null; aller("#/"); afficher();
    };
  }

  // ---------- Tableau de bord parent ----------
  const CONSEILS_PARENTS = [
    "Encouragez plutôt que rappeler : « Je vois que tu as commencé, bravo » marche mieux que « Tu as fait tes devoirs ? ».",
    "Valorisez l'effort, pas seulement la note : « Tu as révisé trois jours de suite, c'est ça qui paie. »",
    "Posez des questions plutôt que de donner la réponse : « Qu'est-ce que la consigne te demande ? »",
    "Semaine trop chargée ? Aidez à réorganiser sans tout prendre en main : proposez, laissez choisir.",
    "Évitez les comparaisons avec les frères, sœurs ou camarades : chaque enfant avance à son rythme.",
    "Laissez progressivement l'initiative : demandez « Comment tu veux t'organiser ? » avant de proposer.",
    "Le vendredi, préparez la semaine ensemble ; le dimanche, regardez les efforts avant les résultats.",
  ];
  const NIVEAUX = { 1: "Je découvre : l'application guide chaque étape, le parent participe au rituel.", 2: "J'apprends à m'organiser : l'enfant construit son planning, le parent conseille.", 3: "Je suis autonome : l'enfant s'organise seul, le parent vérifie de temps en temps." };

  function htmlTableauDeBord() {
    const auj = O.aujourdhui();
    const r = resumeEfforts(O.ajouterJours(auj, -6), auj);
    const avant = resumeEfforts(O.ajouterJours(auj, -13), O.ajouterJours(auj, -7));
    const totalSem = Object.values(r.points).reduce((a, b) => a + b, 0), totalAvant = Object.values(avant.points).reduce((a, b) => a + b, 0);
    const jours14 = new Set(etat.seances.filter((x) => x.faiteLe && O.ecart(O.ajouterJours(auj, -13), x.faiteLe) >= 0 && (x.statut === "comprise" || x.statut === "essayee")).map((x) => x.faiteLe)).size;
    const aVenir = etat.devoirs.filter((d) => !d.fait && O.ecart(auj, d.pour) >= 0).length;
    const coach30 = {}; for (const x of etat.coach.filter((x) => O.ecart(O.ajouterJours(auj, -30), x.le) >= 0)) coach30[x.raison] = (coach30[x.raison] || 0) + 1;
    const libelleCoach = (id) => (window.Coach.BLOCAGES.find((b) => b.id === id) || { libelle: id }).libelle;
    const aRevoir = M.progression(etat).flatMap((p) => p.aRevoir.map((e) => `${p.matiere.nom} : ${e.chapitre}`));
    const demandes = etat.points.demandes.filter((d) => d.statut === "attente");
    const bilan = etat.bilans[etat.bilans.length - 1];
    const conseil = CONSEILS_PARENTS[Math.floor(O.versDate(auj).getTime() / 86400000) % CONSEILS_PARENTS.length];
    const C = Pts.CATEGORIES;
    let h = `<div class="section-titre" style="margin-top:4px"><h2>Tableau de bord</h2><span>7 derniers jours</span></div>`;
    if (demandes.length) h += `<div class="carte carte-pad carte-urgente" style="margin-bottom:12px"><b>Demandes de récompense</b>${demandes.map((d) => `<div class="ligne" style="padding:10px 0"><div class="t"><h3>${esc(d.nom)}</h3><p>${d.cout} points · demandé ${O.quand(d.le, auj)}</p></div>
      <div class="outils-seance"><button class="mini texte" data-dem="${d.id}" data-ok="0">Plus tard</button><button class="mini texte accorder" data-dem="${d.id}" data-ok="1">Accorder</button></div></div>`).join("")}</div>`;
    h += `<div class="tdb">
      <div class="carte carte-pad"><b>Régularité</b><p class="gros-chiffre">${r.jours}<small>/7 j</small></p><p class="aide">${jours14} jours de travail sur les 14 derniers · ${O.pluriel(r.seances, "séance")} cette semaine${r.sautees ? ` · ${r.sautees} replacée${r.sautees > 1 ? "s" : ""}` : ""}</p></div>
      <div class="carte carte-pad"><b>Devoirs</b><p class="gros-chiffre">${r.devoirsFinis}<small> faits</small></p><p class="aide">${aVenir} à venir · semaine ${r.rituel ? "préparée" : "pas encore préparée"}</p></div>
    </div>`;
    h += `<div class="carte carte-pad" style="margin-top:12px"><b>Efforts de la semaine</b> <span class="aide">(${totalSem} points${totalAvant ? `, ${totalSem >= totalAvant ? "+" : ""}${totalSem - totalAvant} par rapport à la semaine d'avant` : ""})</span>
      ${Object.keys(C).map((k) => `<div class="ligne-cat"><span class="pt" style="background:${C[k].couleur}"></span><span class="nom">${C[k].nom}</span><span class="val">${r.points[k] || 0}</span></div>`).join("")}
      <p class="aide" style="margin-top:8px">Apprentissages : ${r.compris} séances comprises ou faites, ${r.essaye} à revoir.</p></div>`;
    h += `<div class="carte carte-pad" style="margin-top:12px"><b>Difficultés signalées</b>
      ${Object.keys(coach30).length ? `<p class="aide" style="margin-top:6px">« Je n'ai pas envie de commencer » (30 jours) : ${Object.entries(coach30).map(([k, n]) => `${libelleCoach(k).toLowerCase()} ×${n}`).join(", ")}</p>` : `<p class="aide" style="margin-top:6px">Aucun blocage signalé ce mois-ci.</p>`}
      ${aRevoir.length ? `<p class="aide" style="margin-top:6px">Chapitres à revoir : ${aRevoir.slice(0, 6).map(esc).join(" · ")}</p>` : ""}
      ${bilan ? `<p class="aide" style="margin-top:6px">Dernier bilan : ${O.dateCourte(bilan.le)}${bilan.partage ? "" : " (réponses gardées privées par votre enfant)"}</p>${bilan.partage ? `<div class="bilan-partage">${Object.values(bilan.reponses).filter(Boolean).map((t) => `<p>« ${esc(t)} »</p>`).join("")}${bilan.objectif ? `<p><b>Objectif :</b> ${esc(bilan.objectif)}</p>` : ""}</div>` : ""}` : ""}</div>`;
    h += `<div class="carte carte-pad" style="margin-top:12px"><b>Niveau d'accompagnement</b>
      <div class="puces niveaux" id="niveau" style="margin-top:8px">${[1, 2, 3].map((n) => `<button class="puce sans-point ${etat.reglages.niveau === n ? "actif" : ""}" data-n="${n}">Niveau ${n}</button>`).join("")}</div>
      <p class="aide" style="margin-top:6px">${NIVEAUX[etat.reglages.niveau || 1]}</p></div>`;
    h += `<div class="bandeau bandeau-vert" style="margin-top:12px"><div class="t"><b>Conseil du jour</b><br><span class="aide">${conseil}</span></div></div>
      <button class="btn btn-jaune btn-plein" id="reconnaissance" style="margin-top:12px">Reconnaître un effort particulier</button>`;
    return h;
  }

  function lierTableauDeBord() {
    app.querySelectorAll("[data-dem]").forEach((b) => b.onclick = async () => {
      const ok = b.dataset.ok === "1";
      const rr = await D.ouvrir({ titre: ok ? "Accorder la récompense" : "Reporter la demande", texte: ok ? "Un petit mot pour votre enfant (facultatif) :" : "Expliquez quand ce sera possible (facultatif). Les points restent disponibles.",
        champs: [{ nom: "mot", libelle: "", max: 120, placeholder: ok ? "Bravo, tu l'as bien mérité !" : "Ce week-end, promis." }],
        boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: ok ? "Accorder" : "Reporter", valeur: "ok", style: "vert" }] });
      if (rr.bouton !== "ok") return;
      Pts.repondreDemande(etat, b.dataset.dem, ok, rr.valeurs.mot); await sauver(); toast(ok ? "Récompense accordée." : "Demande reportée."); afficher();
    });
    const niv = app.querySelector("#niveau");
    if (niv) niv.onclick = async (e) => { const b = e.target.closest("[data-n]"); if (!b) return; etat.reglages.niveau = +b.dataset.n; await sauver(); afficher(); };
    const reco = app.querySelector("#reconnaissance");
    if (reco) reco.onclick = async () => {
      const rr = await D.ouvrir({ titre: "Reconnaître un effort", texte: "Un effort particulier mérite d'être dit. Votre message s'affichera pour votre enfant.",
        html: `<label class="champ"><span>Type d'effort</span><select name="cat" class="select-dialogue">${Object.entries(Pts.CATEGORIES).map(([k, c]) => `<option value="${k}">${c.nom}</option>`).join("")}</select></label>`,
        champs: [{ nom: "texte", libelle: "Message", max: 140, placeholder: "Tu as continué même quand c'était dur, je suis fier de toi." }, { nom: "nb", libelle: "Points offerts", type: "number", valeur: "10" }],
        boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Envoyer", valeur: "ok", style: "vert" }],
        verifier: (v, val) => (v === "ok" && !val.texte.trim() ? "Écrivez un message." : null) });
      if (rr.bouton !== "ok") return;
      Pts.reconnaissance(etat, rr.valeurs.cat || "perseverance", Math.min(100, Math.max(1, Math.round(+rr.valeurs.nb || 10))), rr.valeurs.texte.trim());
      await sauver(); toast("Message envoyé."); afficher();
    };
  }

  async function sauvegarder() {
    if (!window.Securite.disponible()) return D.informer("Sauvegarde impossible", "Ce navigateur ne permet pas de chiffrer la sauvegarde. Ouvrez l'application depuis son adresse https.");
    const r = await D.ouvrir({
      titre: "Sauvegarder", texte: "Choisissez un mot de passe (6 caractères minimum). Il sera demandé pour restaurer. Notez-le : s'il est oublié, la sauvegarde ne pourra pas être ouverte.",
      champs: [{ nom: "m1", type: "password", libelle: "Mot de passe" }, { nom: "m2", type: "password", libelle: "Retapez le mot de passe" }, { nom: "photos", type: "case", libelle: "Inclure les photos des cours (fichier plus gros)", valeur: true }],
      boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Créer la sauvegarde", valeur: "ok", style: "vert" }],
      verifier: (v, val) => v !== "ok" ? null : val.m1.length < 6 ? "Le mot de passe doit faire au moins 6 caractères." : val.m1 !== val.m2 ? "Les deux mots de passe ne sont pas identiques." : null,
    });
    if (r.bouton !== "ok") return;
    toast("Création de la sauvegarde…", 2000);
    const blob = await S.fabriquerSauvegarde(etat, r.valeurs.photos, r.valeurs.m1);
    const nom = `sauvegarde-revisions-${O.aujourdhui()}.json`;
    const f = new File([blob], nom, { type: "application/json" });
    let partage = false;
    try { if (navigator.canShare && navigator.canShare({ files: [f] }) && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) { await navigator.share({ files: [f] }); partage = true; } }
    catch (e) { if (e.name === "AbortError") return; }
    if (!partage) telecharger(f, nom);
    etat.reglages.derniereSauvegarde = O.aujourdhui(); await sauver();
    toast(`Sauvegarde créée (${(blob.size / 1048576).toFixed(1).replace(".", ",")} Mo). Rangez-la en lieu sûr.`, 6000);
    afficher();
  }

  async function restaurerFichier(f) {
    try {
      let c = await S.lireSauvegarde(f);
      if (c.chiffre) {
        let ouvert = null;
        const r = await D.ouvrir({
          titre: "Sauvegarde protégée", texte: "Tapez le mot de passe choisi lors de la sauvegarde.",
          champs: [{ nom: "m", type: "password", libelle: "Mot de passe" }],
          boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: "Ouvrir", valeur: "ok", style: "vert" }],
          verifier: async (v, val) => { if (v !== "ok") return null; try { ouvert = await S.ouvrirSauvegarde(c, val.m); return null; } catch (e) { return e.message; } },
        });
        if (r.bouton !== "ok" || !ouvert) return;
        c = ouvert;
      }
      const ok = await D.confirmer("Restaurer cette sauvegarde ?",
        `Jardin de ${c.etat.prenom || "?"}, sauvegardé le ${new Date(c.creeLe).toLocaleDateString("fr-FR")}.\nTout ce qui est actuellement sur cet appareil sera remplacé.` + (c.avecPhotos ? "" : "\nAttention : cette sauvegarde ne contient pas les photos."), "Restaurer");
      if (!ok) return;
      etat = await S.restaurer(c); completer(etat); M.nettoyer(etat); await sauver();
      parentOuvert = false;
      toast("Données restaurées !"); aller("#/"); afficher();
    } catch (err) { D.informer("Restauration impossible", err.message || "La restauration a échoué."); }
  }

  demarrer();
})();
