/* Petits outils communs : dates (toujours en heure locale), identifiants, échappement. */
(function (global) {
  "use strict";

  const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

  const pad = (n) => String(n).padStart(2, "0");

  // Une date est toujours une chaîne "AAAA-MM-JJ" (jour local), jamais un objet Date stocké.
  function versTexte(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function versDate(t) { const [a, m, j] = t.split("-").map(Number); return new Date(a, m - 1, j, 12); }
  function aujourdhui() {
    if (global.__DATE_TEST__) return global.__DATE_TEST__;
    return versTexte(new Date());
  }
  function ajouterJours(t, n) { const d = versDate(t); d.setDate(d.getDate() + n); return versTexte(d); }
  function ecart(de, a) { return Math.round((versDate(a) - versDate(de)) / 86400000); }

  function dateLongue(t) { const d = versDate(t); return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`; }
  function dateCourte(t) { const d = versDate(t); return `${JOURS_COURTS[d.getDay()]} ${d.getDate()} ${MOIS_COURTS[d.getMonth()]}`; }
  function jourMois(t) { const d = versDate(t); return { jour: d.getDate(), mois: MOIS_COURTS[d.getMonth()] }; }

  // « demain », « vendredi », « mardi 15 déc. »
  function quand(t, ref) {
    ref = ref || aujourdhui();
    const n = ecart(ref, t);
    if (n === 0) return "aujourd'hui";
    if (n === 1) return "demain";
    if (n === -1) return "hier";
    const d = versDate(t);
    if (n > 1 && n < 7) return JOURS[d.getDay()];
    return dateCourte(t);
  }

  function id() {
    if (global.crypto && crypto.randomUUID) return crypto.randomUUID().slice(0, 13);
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function pluriel(n, mot, motPluriel) { return `${n} ${n > 1 ? (motPluriel || mot + "s") : mot}`; }

  // Cycle scolaire : "e" = CE1-CE2, "p" = CM1-CM2, "c" = collège
  function cycle(classe) { return /^CE/.test(classe || "") ? "e" : /^CM/.test(classe || "") ? "p" : "c"; }

  global.Outils = { versTexte, versDate, aujourdhui, ajouterJours, ecart, dateLongue, dateCourte, jourMois, quand, id, esc, pluriel, cycle, JOURS };
})(typeof window !== "undefined" ? window : globalThis);
