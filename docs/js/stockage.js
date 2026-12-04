/* Stockage sur l'appareil uniquement (IndexedDB). Rien n'est jamais envoyé.
   - "etat"   : toutes les données (prénom, évals, devoirs, séances, jardin…)
   - "photos" : les photos de cours (Blob JPEG), à part pour garder l'état léger */
(function (global) {
  "use strict";
  const NOM_BASE = "jardin-revisions";
  const VERSION_FORMAT = 2;
  let base = null;
  let memoire = { etats: new Map(), photos: new Map() }; // secours si IndexedDB est indisponible
  // Plusieurs enfants sur le même appareil : un état par enfant, rangé sous sa propre clé.
  // Le premier enfant garde la clé historique "principal" (aucune migration de données).
  let profils = { liste: [], actif: "principal" };

  function ouvrir() {
    return new Promise((ok) => {
      if (!global.indexedDB) return ok(null);
      let req;
      try { req = indexedDB.open(NOM_BASE, 1); } catch (e) { return ok(null); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("etat")) db.createObjectStore("etat");
        if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos");
      };
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ok(null);
    });
  }

  function tx(magasin, mode, action) {
    return new Promise((ok, ko) => {
      const t = base.transaction(magasin, mode);
      const m = t.objectStore(magasin);
      const r = action(m);
      t.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error);
    });
  }

  async function demarrer() {
    base = await ouvrir();
    // Demande au navigateur de ne pas effacer les données (utile sur iPhone/iPad).
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* rien */ }
    const p = await lireCle("profils");
    if (p && Array.isArray(p.liste) && p.liste.length) profils = p;
    else {
      const ancien = await lireCle("principal");
      profils = { liste: [{ id: "principal", prenom: (ancien && ancien.prenom) || "", classe: ancien && ancien.profil ? ancien.profil.classe : null }], actif: "principal" };
      await ecrireCle("profils", profils);
    }
    if (!profils.liste.some((x) => x.id === profils.actif)) profils.actif = profils.liste[0].id;
    return !!base;
  }

  function etatVide() {
    return {
      format: VERSION_FORMAT,
      prenom: "",
      creeLe: Outils.aujourdhui(),
      profil: { classe: null },
      parent: null, // { pin: {sel, empreinte}, secours: {sel, empreinte} }
      matieres: MATIERES_DEFAUT.map((m) => ({ ...m })),
      evaluations: [],
      devoirs: [],
      seances: [],
      journal: [],
      jardin: { feuilles: 0, fleurs: 0, branches: 0, gouttes: 0 },
      // Minutes de travail possibles par jour (0 = dimanche … 6 = samedi). 0 = repos.
      dispo: { jours: { 0: 40, 1: 60, 2: 60, 3: 60, 4: 60, 5: 40, 6: 40 }, activites: {}, exceptions: [] },
      reglages: { dureeRevision: 20, dureeMaxSeance: 30, dureePause: 5, heureRappel: "17:30", derniereSauvegarde: null, exportes: [], ecouter: false },
      rituels: [], // dates des « Je prépare ma semaine »
      coach: [], bilans: [], bilansJour: [], messagesParent: [],
    };
  }

  // Matières selon la classe (primaire ou collège). On ne supprime jamais une matière : on la masque.
  const CLASSES = ["CE2", "CM1", "CM2", "6e", "5e", "4e", "3e"];
  const estPrimaire = (classe) => Outils.cycle(classe) !== "c";
  function adapterMatieres(etat) {
    const cy = Outils.cycle(etat.profil && etat.profil.classe);
    for (const d of MATIERES_DEFAUT) {
      let m = etat.matieres.find((x) => x.id === d.id);
      if (!m) { m = { ...d }; etat.matieres.push(m); }
      if (m.perso) continue;
      const pour = d.cycles || "epc";
      m.cachee = !pour.includes(cy);
      if (d.noms) m.nom = cy === "c" ? d.noms.c : d.noms.p;
    }
  }

  // Réglages de départ adaptés à l'âge (appelé à la création du profil)
  function reglagesDeDepart(etat) {
    const cy = Outils.cycle(etat.profil && etat.profil.classe);
    if (cy === "e") {
      Object.assign(etat.reglages, { dureeRevision: 10, dureeMaxSeance: 15, dureePause: 5, ecouter: true });
      etat.dispo.jours = { 0: 0, 1: 20, 2: 20, 3: 20, 4: 20, 5: 10, 6: 10 }; // 2 petites séances au plus par jour
    } else if (cy === "p") {
      Object.assign(etat.reglages, { dureeRevision: 15, dureeMaxSeance: 20, ecouter: true });
      etat.dispo.jours = { 0: 20, 1: 30, 2: 30, 3: 30, 4: 30, 5: 20, 6: 20 };
    }
  }

  // cycles : "e" = CE1-CE2, "p" = CM1-CM2, "c" = collège (absent = toutes les classes)
  const MATIERES_DEFAUT = [
    { id: "fr", nom: "Français", couleur: "#D9694F" },
    { id: "ma", nom: "Maths", couleur: "#3D7CC9" },
    { id: "qm", nom: "Questionner le monde", couleur: "#3E9A55", cycles: "e" },
    { id: "hg", nom: "Histoire-Géo-EMC", noms: { p: "Histoire-Géo", c: "Histoire-Géo-EMC" }, couleur: "#B0832A", cycles: "pc" },
    { id: "an", nom: "Anglais", couleur: "#C4507A" },
    { id: "lv", nom: "LV2", couleur: "#D98A1F", cycles: "c" },
    { id: "sc", nom: "Sciences", couleur: "#3E9A55", cycles: "p" },
    { id: "em", nom: "EMC", couleur: "#8A7A4F", cycles: "ep" },
    { id: "sv", nom: "SVT", couleur: "#3E9A55", cycles: "c" },
    { id: "pc", nom: "Physique-Chimie", couleur: "#7B5CC4", cycles: "c" },
    { id: "te", nom: "Technologie", couleur: "#2E9C98", cycles: "c" },
    { id: "ap", nom: "Arts plastiques", couleur: "#A0619E" },
    { id: "mu", nom: "Musique", couleur: "#5672C9" },
    { id: "ep", nom: "EPS", couleur: "#C9663C" },
  ];

  async function lireCle(cle) {
    if (!base) return memoire.etats.get(cle) || null;
    return tx("etat", "readonly", (m) => m.get(cle));
  }
  async function ecrireCle(cle, valeur) {
    if (!base) { memoire.etats.set(cle, valeur); return; }
    await tx("etat", "readwrite", (m) => m.put(valeur, cle));
  }
  async function effacerCle(cle) {
    if (!base) { memoire.etats.delete(cle); return; }
    await tx("etat", "readwrite", (m) => m.delete(cle));
  }

  const lireEtat = () => lireCle(profils.actif);
  async function ecrireEtat(etat) {
    await ecrireCle(profils.actif, etat);
    const p = profils.liste.find((x) => x.id === profils.actif);
    const classe = etat && etat.profil ? etat.profil.classe : null;
    if (p && etat && (p.prenom !== etat.prenom || p.classe !== classe)) { p.prenom = etat.prenom; p.classe = classe; await ecrireCle("profils", profils); }
  }

  // ---------- Profils (un par enfant) ----------
  const listeProfils = () => profils.liste.map((x) => ({ ...x }));
  const profilActif = () => profils.actif;
  async function choisirProfil(id) {
    if (!profils.liste.some((x) => x.id === id)) return null;
    profils.actif = id; await ecrireCle("profils", profils);
    return lireEtat();
  }
  // Nouveau profil vide (le code parent est partagé : on le recopie).
  async function creerProfil(parent) {
    const id = "enfant-" + Outils.id();
    const etat = etatVide(); etat.parent = parent || null;
    profils.liste.push({ id, prenom: "", classe: null });
    profils.actif = id;
    await ecrireCle(id, etat); await ecrireCle("profils", profils);
    return etat;
  }
  // Supprime un profil et ses photos. Il en reste toujours au moins un.
  async function supprimerProfil(id) {
    const e = await lireCle(id);
    for (const ph of photosDe(e)) await supprimerPhoto(ph);
    await effacerCle(id);
    profils.liste = profils.liste.filter((x) => x.id !== id);
    if (!profils.liste.length) profils.liste.push({ id: "principal", prenom: "", classe: null });
    if (!profils.liste.some((x) => x.id === profils.actif)) profils.actif = profils.liste[0].id;
    await ecrireCle("profils", profils);
  }
  // Profils commencés mais jamais terminés (prénom non saisi) : on les retire s'il y en a d'autres.
  async function retirerProfilsVides() {
    for (const p of profils.liste.slice()) if (!p.prenom && profils.liste.length > 1) {
      const e = await lireCle(p.id);
      if (!e || !e.prenom) await supprimerProfil(p.id);
    }
  }
  // Applique une modification à tous les profils (ex. : nouveau code parent).
  async function pourTousLesProfils(modifier) {
    for (const p of profils.liste) {
      if (p.id === profils.actif) continue;
      const e = await lireCle(p.id);
      if (e) { modifier(e); await ecrireCle(p.id, e); }
    }
  }
  function photosDe(etat) {
    if (!etat) return [];
    return Array.from(new Set((JSON.stringify(etat).match(/"ph-[^"]+"/g) || []).map((x) => x.slice(1, -1))));
  }

  async function ajouterPhoto(blob) {
    const id = "ph-" + Outils.id();
    if (!base) memoire.photos.set(id, blob);
    else await tx("photos", "readwrite", (m) => m.put(blob, id));
    return id;
  }
  async function lirePhoto(id) {
    if (!base) return memoire.photos.get(id) || null;
    return tx("photos", "readonly", (m) => m.get(id));
  }
  async function supprimerPhoto(id) {
    if (!base) { memoire.photos.delete(id); return; }
    await tx("photos", "readwrite", (m) => m.delete(id));
  }
  async function toutesLesPhotos() {
    if (!base) return Array.from(memoire.photos.entries());
    const cles = await tx("photos", "readonly", (m) => m.getAllKeys());
    const res = [];
    for (const k of cles) res.push([k, await lirePhoto(k)]);
    return res;
  }
  async function toutEffacer() {
    profils = { liste: [{ id: "principal", prenom: "", classe: null }], actif: "principal" };
    if (!base) { memoire = { etats: new Map(), photos: new Map() }; return; }
    await tx("etat", "readwrite", (m) => m.clear());
    await tx("photos", "readwrite", (m) => m.clear());
  }

  // ---------- Sauvegarde / restauration (fichier) ----------
  function blobVersTexte(blob) {
    return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  }
  async function texteVersBlob(dataUrl) { return (await fetch(dataUrl)).blob(); }

  async function fabriquerSauvegarde(etat, avecPhotos, motDePasse) {
    const photos = {};
    if (avecPhotos) for (const id of photosDe(etat)) { const blob = await lirePhoto(id); if (blob) photos[id] = await blobVersTexte(blob); }
    const creeLe = new Date().toISOString();
    const contenu = JSON.stringify({ application: "jardin-revisions", format: VERSION_FORMAT, creeLe, avecPhotos: !!avecPhotos, etat, photos });
    if (!motDePasse) return new Blob([contenu], { type: "application/json" });
    // Fichier chiffré : seuls l'application, la date et le fait qu'il soit protégé restent lisibles.
    const paquet = await global.Securite.chiffrer(contenu, motDePasse);
    return new Blob([JSON.stringify({ application: "jardin-revisions", format: VERSION_FORMAT, chiffre: true, creeLe, paquet })], { type: "application/json" });
  }

  // Lit le fichier. S'il est chiffré, renvoie { chiffre: true, … } : il faudra appeler ouvrirSauvegarde avec le mot de passe.
  async function lireSauvegarde(fichier) {
    const texte = await fichier.text();
    let c;
    try { c = JSON.parse(texte); } catch (e) { throw new Error("Ce fichier n'est pas une sauvegarde de l'application."); }
    if (!c || c.application !== "jardin-revisions" || (!c.etat && !c.chiffre)) throw new Error("Ce fichier n'est pas une sauvegarde de l'application.");
    if (c.format > VERSION_FORMAT) throw new Error("Cette sauvegarde vient d'une version plus récente de l'application. Mets l'application à jour.");
    return c;
  }
  async function ouvrirSauvegarde(c, motDePasse) {
    if (!c.chiffre) return c;
    const clair = await global.Securite.dechiffrer(c.paquet, motDePasse);
    const d = JSON.parse(clair);
    if (!d || d.application !== "jardin-revisions" || !d.etat) throw new Error("Sauvegarde abîmée.");
    return d;
  }

  // Remplace les données de l'enfant actif seulement (les autres profils ne sont pas touchés).
  async function restaurer(c) {
    for (const ph of photosDe(await lireEtat())) await supprimerPhoto(ph);
    for (const [id, data] of Object.entries(c.photos || {})) {
      const blob = await texteVersBlob(data);
      if (!base) memoire.photos.set(id, blob); else await tx("photos", "readwrite", (m) => m.put(blob, id));
    }
    // Sauvegarde sans photos : on retire les références vers des photos absentes.
    const presentes = new Set(Object.keys(c.photos || {}));
    for (const liste of [c.etat.evaluations, c.etat.devoirs]) for (const x of liste || []) {
      if (x.cours && x.cours.photos) x.cours.photos = x.cours.photos.filter((p) => presentes.has(p));
    }
    await ecrireEtat(c.etat);
    return c.etat;
  }

  global.Stockage = {
    demarrer, etatVide, lireEtat, ecrireEtat, listeProfils, profilActif, choisirProfil, creerProfil, supprimerProfil, retirerProfilsVides, pourTousLesProfils, reglagesDeDepart, ajouterPhoto, lirePhoto, supprimerPhoto, toutEffacer,
    fabriquerSauvegarde, lireSauvegarde, ouvrirSauvegarde, restaurer, adapterMatieres, CLASSES, estPrimaire, estPersistant: () => !!base, MATIERES_DEFAUT,
  };
})(window);
