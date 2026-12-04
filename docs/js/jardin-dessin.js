/* Dessin de l'arbre et du seau (SVG), à partir de l'état du jardin.
   etat = { feuilles, fleurs, branches, gouttes } */
(function (global) {
  "use strict";

  // Branches possibles : [départ x, y, contrôle x, y, fin x, y, épaisseur]
  // Les 3 premières existent dès le début ; chaque arrosage en ajoute une.
  const BRANCHES = [
    [180, 172, 148, 152, 108, 128, 9],
    [180, 162, 214, 142, 256, 120, 9],
    [180, 128, 183, 98, 178, 62, 8],
    [180, 205, 140, 196, 94, 180, 8],
    [180, 198, 222, 188, 268, 172, 8],
    [180, 142, 156, 110, 138, 80, 6],
    [180, 136, 206, 108, 224, 76, 6],
    [180, 222, 136, 222, 78, 214, 6],
    [180, 218, 228, 220, 286, 208, 6],
    [108, 128, 92, 106, 84, 88, 4],
    [256, 120, 274, 98, 284, 82, 4],
    [94, 180, 72, 166, 54, 158, 4],
    [268, 172, 292, 160, 310, 150, 4],
    [178, 62, 162, 46, 150, 36, 4],
    [178, 62, 198, 46, 212, 36, 4],
  ];
  const MAX_BRANCHES = BRANCHES.length;
  const FEUILLES_PAR_BRANCHE = 10;
  const VERTS = ["#3E8E66", "#5FA67A", "#7CBF8A", "#2F7A57"];
  const PETALES = ["#F7A8C4", "#FFD54A", "#F49D84", "#C9A7EB"];

  function hasard(graine) {
    let t = graine + 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function point(b, t) {
    const [sx, sy, cx, cy, ex, ey] = b;
    const u = 1 - t;
    return {
      x: u * u * sx + 2 * u * t * cx + t * t * ex,
      y: u * u * sy + 2 * u * t * cy + t * t * ey,
      dx: 2 * u * (cx - sx) + 2 * t * (ex - cx),
      dy: 2 * u * (cy - sy) + 2 * t * (ey - cy),
    };
  }

  // Emplacements des feuilles sur une branche (toujours les mêmes).
  function emplacementsFeuilles(i) {
    const b = BRANCHES[i], res = [];
    for (let k = 0; k < FEUILLES_PAR_BRANCHE; k++) {
      const t = 0.32 + (k / (FEUILLES_PAR_BRANCHE - 1)) * 0.68;
      const p = point(b, Math.min(t, 1));
      const angleBranche = Math.atan2(p.dy, p.dx) * 180 / Math.PI;
      const cote = k % 2 === 0 ? -1 : 1;
      const r = hasard(i * 97 + k * 13);
      const angle = k === FEUILLES_PAR_BRANCHE - 1 ? angleBranche : angleBranche + cote * (40 + r * 30);
      res.push({ x: p.x, y: p.y, angle, taille: 1.05 + r * 0.35, couleur: VERTS[(i + k) % VERTS.length] });
    }
    return res;
  }

  function feuille(e, neuve) {
    const s = e.taille;
    return `<g transform="translate(${e.x.toFixed(1)} ${e.y.toFixed(1)}) rotate(${e.angle.toFixed(0)}) scale(${s.toFixed(2)})"><path class="${neuve ? "feuille-neuve" : ""}" fill="${e.couleur}" d="M0 0 C4 -7 13 -7 18 0 C13 7 4 7 0 0Z"/></g>`;
  }

  function fleur(x, y, couleur, r, neuve) {
    let p = "";
    for (let a = 0; a < 5; a++) {
      const ang = (a * 72) * Math.PI / 180;
      p += `<circle cx="${(x + Math.cos(ang) * r).toFixed(1)}" cy="${(y + Math.sin(ang) * r).toFixed(1)}" r="${(r * 0.85).toFixed(1)}" fill="${couleur}"/>`;
    }
    return `<g${neuve ? ' class="fleur-neuve"' : ""}>${p}<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 0.7).toFixed(1)}" fill="#F2A900"/></g>`;
  }

  function touffe(x, y, couleur) {
    return `<path fill="none" stroke="${couleur}" stroke-width="2.4" stroke-linecap="round" d="M${x} ${y} q-3 -9 -7 -12 M${x} ${y} q0 -10 1 -15 M${x} ${y} q4 -8 8 -11"/>`;
  }

  function arbre(etat, options) {
    options = options || {};
    const nbBranches = Math.min(MAX_BRANCHES, 3 + (etat.branches || 0));
    const nbFeuilles = etat.feuilles || 0;
    const nbFleurs = etat.fleurs || 0;
    let svg = `<svg class="scene" viewBox="0 0 360 290" role="img" aria-label="Ton arbre : ${nbFeuilles} feuilles, ${nbFleurs} fleurs, ${etat.branches || 0} nouvelles branches, ${etat.gouttes || 0} gouttes sur 10 dans le seau">`;
    // fond sobre : une simple ligne de sol (le thème final viendra plus tard)
    svg += `<rect width="360" height="290" fill="var(--fond-scene, #FBF7EF)"/>`;
    svg += `<ellipse cx="180" cy="266" rx="150" ry="14" fill="var(--sol, #E4EDE7)"/>`;
    svg += `<path d="M30 266 L330 266" stroke="var(--trait-sol, #C9D9CF)" stroke-width="2" stroke-linecap="round"/>`;
    // tronc
    svg += `<path fill="#8B6B4A" d="M168 266 C 172 220, 172 170, 176 128 L 184 128 C 188 170, 188 220, 194 262 C 186 258, 176 258, 168 262Z"/>`;
    svg += `<path fill="none" stroke="#7A5C3E" stroke-width="2" stroke-linecap="round" d="M178 230 q4 -10 1 -22 M182 190 q-3 -8 0 -16"/>`;
    // branches
    for (let i = 0; i < nbBranches; i++) {
      const [sx, sy, cx, cy, ex, ey, ep] = BRANCHES[i];
      const neuve = options.brancheNeuve && i === nbBranches - 1;
      svg += `<path ${neuve ? 'class="feuille-neuve"' : ""} fill="none" stroke="#8B6B4A" stroke-width="${ep}" stroke-linecap="round" d="M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}"/>`;
    }
    // feuilles : réparties tour à tour sur les branches visibles
    const places = [];
    const parBranche = [];
    for (let i = 0; i < nbBranches; i++) parBranche.push(emplacementsFeuilles(i));
    for (let k = 0; k < FEUILLES_PAR_BRANCHE; k++)
      for (let i = 0; i < nbBranches; i++) places.push(parBranche[i][FEUILLES_PAR_BRANCHE - 1 - k]);
    const surArbre = Math.min(nbFeuilles, places.length);
    for (let n = 0; n < surArbre; n++) svg += feuille(places[n], options.feuilleNeuve && n === surArbre - 1);
    // fleurs : au bout des branches, puis au milieu
    const placesFleurs = [];
    for (let i = 0; i < nbBranches; i++) { const p = point(BRANCHES[i], 1); placesFleurs.push([p.x, p.y - 4]); }
    for (let i = 0; i < nbBranches; i++) { const p = point(BRANCHES[i], 0.62); placesFleurs.push([p.x, p.y - 7]); }
    const fleursArbre = Math.min(nbFleurs, placesFleurs.length);
    for (let n = 0; n < fleursArbre; n++) svg += fleur(placesFleurs[n][0], placesFleurs[n][1], PETALES[n % PETALES.length], 4.2, options.fleurNeuve && n === fleursArbre - 1);
    // quand l'arbre est plein, le jardin s'étend dans l'herbe
    const enPlus = Math.min(nbFeuilles - surArbre, 40);
    for (let n = 0; n < enPlus; n++) {
      const x = 14 + ((n * 37) % 332), y = 270 + (n % 3) * 6;
      svg += touffe(x, y, VERTS[n % VERTS.length]);
    }
    const fleursHerbe = Math.min(nbFleurs - fleursArbre, 20);
    for (let n = 0; n < fleursHerbe; n++) svg += fleur(24 + ((n * 53) % 312), 268 + (n % 2) * 9, PETALES[n % PETALES.length], 3.4);
    // le seau, posé dans l'herbe à droite
    const g = Math.max(0, Math.min(10, etat.gouttes || 0));
    svg += seau(g).replace("<svg ", '<svg x="296" y="214" width="52" height="52" ');
    svg += `<text x="322" y="282" text-anchor="middle" font-family="Poppins, sans-serif" font-size="11" font-weight="700" fill="#1F6B57">${g} / 10</text>`;
    svg += `</svg>`;
    return svg;
  }

  function seau(gouttes, max) {
    max = max || 10;
    const niveau = Math.max(0, Math.min(1, gouttes / max));
    const hautEau = 38 * niveau;
    return `<svg viewBox="0 0 60 60" aria-hidden="true">
      <defs><clipPath id="seau-int"><path d="M12 18 L48 18 L44 54 L16 54Z"/></clipPath></defs>
      <path d="M16 18 C 16 4, 44 4, 44 18" fill="none" stroke="#7D8C87" stroke-width="2.5"/>
      <path d="M12 18 L48 18 L44 54 L16 54Z" fill="#fff"/>
      <rect clip-path="url(#seau-int)" x="0" y="${(54 - hautEau).toFixed(1)}" width="60" height="${hautEau.toFixed(1)}" fill="#7EC8E3"/>
      <path d="M12 18 L48 18 L44 54 L16 54Z" fill="none" stroke="#1F6B57" stroke-width="3" stroke-linejoin="round"/>
      <rect x="9" y="15" width="42" height="5" rx="2.5" fill="#1F6B57"/>
    </svg>`;
  }

  global.JardinDessin = { arbre, seau, MAX_BRANCHES, FEUILLES_PAR_BRANCHE };
})(window);
