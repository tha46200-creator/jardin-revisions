/* Fichier agenda (.ics) : l'agenda du téléphone se charge des rappels. */
(function (global) {
  "use strict";
  const O = global.Outils;

  function echapper(t) {
    return String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  // Les lignes d'un .ics ne doivent pas dépasser 75 octets.
  function plier(ligne) {
    const enc = new TextEncoder();
    if (enc.encode(ligne).length <= 75) return ligne;
    const morceaux = [];
    let courant = "", taille = 0, limite = 75;
    for (const c of ligne) {
      const t = enc.encode(c).length;
      if (taille + t > limite) { morceaux.push(courant); courant = ""; taille = 0; limite = 74; }
      courant += c; taille += t;
    }
    morceaux.push(courant);
    return morceaux.join("\r\n ");
  }
  const dt = (date, heure) => date.replace(/-/g, "") + "T" + heure.replace(":", "") + "00";
  function plusMinutes(heure, min) {
    const [h, m] = heure.split(":").map(Number);
    const t = h * 60 + m + min;
    return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  }
  function horodatage() { return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""); }

  function evenement({ uid, debut, fin, journee, titre, description, alarme }) {
    const l = ["BEGIN:VEVENT", `UID:${uid}@jardin-revisions`, `DTSTAMP:${horodatage()}`];
    if (journee) { l.push(`DTSTART;VALUE=DATE:${debut.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${O.ajouterJours(debut, 1).replace(/-/g, "")}`); }
    else l.push(`DTSTART:${debut}`, `DTEND:${fin}`);
    l.push(`SUMMARY:${echapper(titre)}`);
    if (description) l.push(`DESCRIPTION:${echapper(description)}`);
    if (alarme != null) l.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${echapper(titre)}`, `TRIGGER:-PT${alarme}M`, "END:VALARM");
    l.push("END:VEVENT");
    return l;
  }

  // Renvoie { texte, ids, nb } ; seulementNouveaux : ignore ce qui a déjà été ajouté.
  function fabriquer(etat, seulementNouveaux) {
    const auj = O.aujourdhui();
    const heure = etat.reglages.heureRappel || "17:30";
    const deja = new Set(seulementNouveaux ? etat.reglages.exportes || [] : []);
    const nomMat = (id) => (etat.matieres.find((m) => m.id === id) || { nom: "" }).nom;
    let lignes = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Al-Asr//Jardin de revisions//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Révisions"];
    const ids = [];
    // Séances prévues (révisions et étapes de devoirs), à l'heure choisie, 20 minutes
    for (const s of etat.seances) {
      if (s.statut !== "prevue" || O.ecart(auj, s.date) < 0) continue;
      const cle = `s-${s.id}-${s.date}`;
      if (deja.has(cle)) continue;
      const c = global.Moteur.cible(etat, s);
      if (!c) continue;
      const m = global.Moteur.methode(s);
      const devoir = c.genre === "devoir";
      lignes = lignes.concat(evenement({
        uid: cle, debut: dt(s.date, heure), fin: dt(s.date, plusMinutes(heure, 20)),
        titre: `${devoir ? "Devoir" : "Révision"} ${nomMat(c.matiereId)} : ${c.titre}`,
        description: `${m.titre} (20 min). ${devoir ? "À rendre" : "Éval"} ${O.dateLongue(c.date)}.`, alarme: 0,
      }));
      ids.push(cle);
    }
    // Rappel 2 jours avant pour les devoirs qui n'ont pas de séance
    for (const d of etat.devoirs) {
      if (d.fait || etat.seances.some((s) => s.devoirId === d.id && s.statut === "prevue")) continue;
      if (O.ecart(auj, d.pour) < 0) continue;
      let jour = O.ajouterJours(d.pour, -2);
      if (O.ecart(auj, jour) < 0) jour = auj;
      const cle = `d-${d.id}-${d.pour}`;
      if (deja.has(cle)) continue;
      lignes = lignes.concat(evenement({
        uid: cle, debut: dt(jour, heure), fin: dt(jour, plusMinutes(heure, 10)),
        titre: `Devoir ${nomMat(d.matiereId)} pour ${O.dateCourte(d.pour)}`, description: d.quoi, alarme: 0,
      }));
      ids.push(cle);
    }
    // Les évaluations elles-mêmes (journée entière, sans alarme)
    for (const ev of etat.evaluations) {
      if (O.ecart(auj, ev.date) < 0) continue;
      const cle = `e-${ev.id}-${ev.date}`;
      if (deja.has(cle)) continue;
      lignes = lignes.concat(evenement({ uid: cle, debut: ev.date, journee: true, titre: `Éval ${nomMat(ev.matiereId)} : ${ev.chapitre}` }));
      ids.push(cle);
    }
    lignes.push("END:VCALENDAR");
    return { texte: lignes.map(plier).join("\r\n") + "\r\n", ids, nb: ids.length };
  }

  global.Agenda = { fabriquer };
})(window);
