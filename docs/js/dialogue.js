/* Fenêtres de dialogue intégrées (à la place de alert/confirm/prompt, qui marchent mal
   dans une application installée) et petits messages (toast). */
(function (global) {
  "use strict";
  const esc = (t) => global.Outils.esc(t);

  // ouvrir({ titre, texte, html, champs: [{nom, type, libelle, placeholder, valeur}], boutons: [{libelle, valeur, style}] })
  // Renvoie une promesse : { bouton, valeurs } — bouton = null si on ferme.
  function ouvrir(o) {
    return new Promise((fini) => {
      const fond = document.createElement("div");
      fond.className = "modale";
      fond.setAttribute("role", "dialog");
      fond.setAttribute("aria-modal", "true");
      const champs = (o.champs || []).map((c) => c.type === "case"
        ? `<label class="case-texte"><input type="checkbox" name="${c.nom}" ${c.valeur ? "checked" : ""}> ${esc(c.libelle)}</label>`
        : `<label class="champ"><span>${esc(c.libelle || "")}</span><input name="${c.nom}" type="${c.type || "text"}" ${c.type === "password" ? 'autocomplete="new-password"' : 'autocomplete="off"'} ${c.inputmode ? `inputmode="${c.inputmode}"` : ""} ${c.max ? `maxlength="${c.max}"` : ""} placeholder="${esc(c.placeholder || "")}" value="${esc(c.valeur || "")}"></label>`).join("");
      const boutons = (o.boutons || [{ libelle: "OK", valeur: "ok", style: "vert" }]).map((b) =>
        `<button type="${b.valeur === (o.valider || "ok") ? "submit" : "button"}" class="btn btn-${b.style || "clair"}" data-v="${b.valeur}">${esc(b.libelle)}</button>`).join("");
      fond.innerHTML = `<form class="modale-boite" novalidate>
        ${o.titre ? `<h2>${esc(o.titre)}</h2>` : ""}
        ${o.texte ? `<p class="aide" style="margin-bottom:12px;white-space:pre-line">${esc(o.texte)}</p>` : ""}
        ${o.html || ""}${champs}
        <p class="erreur-dialogue" hidden></p>
        <div class="rangee-boutons" style="margin-top:8px">${boutons}</div></form>`;
      document.body.appendChild(fond);
      const form = fond.querySelector("form");
      const premier = form.querySelector("input");
      setTimeout(() => (premier || form.querySelector("button[type=submit]") || form.querySelector("button")).focus(), 50);
      const valeurs = () => { const v = {}; form.querySelectorAll("input[name], select[name], textarea[name]").forEach((i) => { if (i.type === "radio") { if (i.checked) v[i.name] = i.value; return; } v[i.name] = i.type === "checkbox" ? i.checked : i.value; }); return v; };
      const fermer = (bouton) => { fond.remove(); document.removeEventListener("keydown", echap); fini({ bouton, valeurs: valeurs() }); };
      const echap = (e) => { if (e.key === "Escape") fermer(null); };
      document.addEventListener("keydown", echap);
      async function choisir(v) {
        if (o.verifier && v !== "annuler" && v !== null) {
          const err = await o.verifier(v, valeurs());
          if (err) { const p = form.querySelector(".erreur-dialogue"); p.textContent = err; p.hidden = false; return; }
        }
        fermer(v);
      }
      form.addEventListener("submit", (e) => { e.preventDefault(); choisir(o.valider || "ok"); });
      form.addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b && b.type !== "submit") choisir(b.dataset.v); });
      if (o.surOuverture) o.surOuverture(form);
    });
  }

  async function confirmer(titre, texte, libelleOui, style) {
    const r = await ouvrir({ titre, texte, boutons: [{ libelle: "Annuler", valeur: "annuler" }, { libelle: libelleOui || "Oui", valeur: "ok", style: style || "vert" }] });
    return r.bouton === "ok";
  }
  function informer(titre, texte) { return ouvrir({ titre, texte, boutons: [{ libelle: "OK", valeur: "ok", style: "vert" }] }); }

  function toast(message, duree) {
    document.querySelectorAll(".toast").forEach((t) => t.remove());
    const t = document.createElement("div");
    t.className = "toast"; t.setAttribute("role", "status"); t.textContent = message;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), duree || 4500);
  }

  global.Dialogue = { ouvrir, confirmer, informer, toast };
})(window);
