/* Le parcours : une carte de jeu où l'élève avance pas à pas jusqu'au trophée.
   Les pas viennent des efforts : séance comprise = 1 pas, devoir terminé = 1 pas de plus,
   éval réussie (fleur) = 2 pas, semaine préparée = 3 pas, jauge d'énergie pleine (10 gouttes) = 5 pas.
   On ne recule jamais. Un coffre tous les 5 pas, le trophée au bout de 40 pas. */
(function (global) {
  "use strict";
  const PAS_PAR_CARTE = 40;
  // Chaque thème a sa série de cartes. Le chemin est dessiné sur l'image, du départ (en bas à gauche) à l'arrivée (en haut à droite).
  const THEMES = {
    aventure: { nom: "L'aventure", vignette: "img/vignette-aventure.jpg", cartes: [
      {
        image: "img/carte-1.jpg", largeur: 1376, hauteur: 768,
        chemin: [[303, 760], [323, 713], [343, 667], [370, 627], [390, 580], [430, 533], [483, 523], [550, 547], [603, 567], [657, 600],
          [703, 620], [750, 627], [823, 633], [889, 602], [950, 563], [939, 524], [889, 502], [839, 485], [789, 469], [756, 458],
          [794, 430], [828, 397], [883, 416], [928, 413], [967, 397], [1028, 386], [1078, 383], [1081, 347], [1040, 335], [994, 330],
          [939, 313], [906, 308], [939, 286], [972, 272], [1017, 263]],
      },
    ] },
    course: { nom: "La course", vignette: "img/vignette-piste.jpg", cartes: [
      {
        image: "img/carte-piste.jpg", largeur: 1376, hauteur: 774,
        chemin: [[206, 695], [329, 673], [461, 654], [568, 638], [625, 613], [613, 576], [543, 553], [444, 535], [362, 506], [321, 465],
          [346, 424], [428, 402], [543, 388], [675, 380], [790, 366], [889, 337], [938, 292], [905, 257], [807, 247], [675, 245],
          [568, 239], [506, 212], [535, 183], [642, 174], [782, 174], [922, 183], [1053, 206], [1111, 193], [1134, 160], [1099, 123],
          [1004, 107], [913, 114], [897, 99], [938, 91], [1053, 86], [1169, 81], [1259, 69]],
      },
    ] },
  };
  const CARTES = THEMES.aventure.cartes;
  const themeDe = (etat) => THEMES[(etat.parcours && etat.parcours.theme) || "aventure"] || THEMES.aventure;

  function pasTotal(etat) {
    const j = etat.jardin || {};
    return (j.feuilles || 0) + 2 * (j.fleurs || 0) + 5 * (j.branches || 0);
  }
  function position(etat) {
    const pas = pasTotal(etat);
    const numero = Math.floor(pas / PAS_PAR_CARTE) + 1;
    const cartes = themeDe(etat).cartes;
    return { pas, numero, ici: pas % PAS_PAR_CARTE, carte: cartes[(numero - 1) % cartes.length] };
  }

  // Coffres (tous les 5 pas) et trophées (tous les 40 pas) atteints depuis la dernière fois.
  function verifier(etat, auj) {
    const P = global.Points;
    etat.parcours = etat.parcours || { coffres: 0, trophees: 0, objectif: null };
    const pas = pasTotal(etat), ev = [];
    const coffres = Math.floor(pas / 5) - Math.floor(pas / PAS_PAR_CARTE); // le 40e pas est le trophée, pas un coffre
    while (etat.parcours.coffres < coffres) {
      etat.parcours.coffres++;
      if (P) P.gagner(etat, "assiduite", 2, "Coffre ouvert sur le parcours", "coffre-" + etat.parcours.coffres, auj);
      ev.push({ type: "coffre" });
    }
    const trophees = Math.floor(pas / PAS_PAR_CARTE);
    while (etat.parcours.trophees < trophees) {
      etat.parcours.trophees++;
      const r = etat.parcours.objectif && (etat.recompenses || []).find((x) => x.id === etat.parcours.objectif);
      if (r && etat.points) etat.points.demandes.push({ id: "dm-" + global.Outils.id(), recompenseId: r.id, nom: r.nom + " (trophée)", cout: 0, le: auj || global.Outils.aujourdhui(), statut: "attente", trophee: true });
      ev.push({ type: "trophee", recompense: r ? r.nom : null });
      etat.parcours.objectif = null;
    }
    return ev;
  }

  // Courbe lisse qui passe par tous les points (Catmull-Rom → Bézier)
  function cheminSVG(pts) {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
    return d;
  }

  // Dessine la carte dans `conteneur`. depuis = position précédente (pour animer l'avancée).
  function dessiner(conteneur, etat, options) {
    options = options || {};
    const pos = position(etat), c = pos.carte;
    conteneur.innerHTML = `<div class="carte-defile"><div class="carte-jeu" style="--ratio:${(c.largeur / c.hauteur).toFixed(4)}">
      <img src="${c.image}" alt="" draggable="false">
      <svg viewBox="0 0 ${c.largeur} ${c.hauteur}" aria-hidden="true">
        <path id="trace" d="${cheminSVG(c.chemin)}" fill="none" stroke="none"/>
        <g class="pas-faits"></g><g class="marqueurs"></g>
        <g class="avatar"><circle r="40" class="halo"/><path d="M0 44 L-12 22 L12 22Z" fill="#1F6B57"/><circle r="27" fill="#fff" stroke="#1F6B57" stroke-width="7"/>
          <circle cy="-6" r="9" fill="#F2C9A0"/><path d="M-14 15 C-12 1 12 1 14 15Z" fill="#1F6B57"/></g>
      </svg></div></div>`;
    const svg = conteneur.querySelector("svg"), trace = svg.querySelector("#trace"), L = trace.getTotalLength();
    const pt = (n) => trace.getPointAtLength(L * n / PAS_PAR_CARTE);
    let pasH = "", marqH = "";
    for (let n = 1; n <= PAS_PAR_CARTE; n++) {
      const p = pt(n), fait = n <= pos.ici;
      if (n % 5 === 0 && n < PAS_PAR_CARTE) marqH += `<g transform="translate(${p.x.toFixed(0)} ${p.y.toFixed(0)})" class="coffre-marque ${fait ? "ouvert" : ""}"><circle r="21"/><text y="7" text-anchor="middle">${fait ? "✓" : n}</text></g>`;
      else if (n < PAS_PAR_CARTE) pasH += `<circle cx="${p.x.toFixed(0)}" cy="${p.y.toFixed(0)}" r="${fait ? 12 : 9}" class="${fait ? "fait" : "afaire"}"/>`;
    }
    svg.querySelector(".pas-faits").innerHTML = pasH;
    svg.querySelector(".marqueurs").innerHTML = marqH;
    const avatar = svg.querySelector(".avatar");
    const placer = (n) => { const p = pt(Math.max(0, n)); avatar.setAttribute("transform", `translate(${p.x.toFixed(0)} ${(p.y - 46).toFixed(0)})`); return p; };
    const defile = conteneur.querySelector(".carte-defile");
    const centrer = (p) => { const r = defile.scrollWidth / c.largeur; defile.scrollLeft = Math.max(0, p.x * r - defile.clientWidth / 2); };
    const depuis = options.depuis != null && options.depuis < pos.pas && Math.floor(options.depuis / PAS_PAR_CARTE) === Math.floor(pos.pas / PAS_PAR_CARTE) ? options.depuis % PAS_PAR_CARTE : null;
    if (depuis != null && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      centrer(placer(depuis));
      let n = depuis;
      const avancer = () => { n = Math.min(pos.ici, n + 0.08); centrer(placer(n)); if (n < pos.ici) requestAnimationFrame(avancer); };
      setTimeout(() => requestAnimationFrame(avancer), 500);
    } else requestAnimationFrame(() => centrer(placer(pos.ici)));
    return pos;
  }

  global.Parcours = { PAS_PAR_CARTE, THEMES, CARTES, themeDe, pasTotal, position, verifier, dessiner };
})(typeof window !== "undefined" ? window : globalThis);
