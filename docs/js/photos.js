/* Photos de cours : choix, recadrage (pour enlever nom / classe / collège), compression. */
(function (global) {
  "use strict";
  const TAILLE_MAX = 1600;   // côté le plus long, en pixels
  const QUALITE = 0.78;

  async function chargerImage(fichier) {
    let src;
    try { src = await createImageBitmap(fichier, { imageOrientation: "from-image" }); }
    catch (e) {
      src = await new Promise((ok, ko) => {
        const img = new Image();
        img.onload = () => ok(img); img.onerror = () => ko(new Error("Image illisible"));
        img.src = URL.createObjectURL(fichier);
      });
    }
    const w = src.width, h = src.height;
    const r = Math.min(1, 2400 / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * r); c.height = Math.round(h * r);
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  function pivoter(canvas) {
    const c = document.createElement("canvas");
    c.width = canvas.height; c.height = canvas.width;
    const ctx = c.getContext("2d");
    ctx.translate(c.width, 0); ctx.rotate(Math.PI / 2);
    ctx.drawImage(canvas, 0, 0);
    return c;
  }

  function versBlob(canvas, cadre) {
    const { x, y, l, h } = cadre;
    const r = Math.min(1, TAILLE_MAX / Math.max(l, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(l * r)); c.height = Math.max(1, Math.round(h * r));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(canvas, x, y, l, h, 0, 0, c.width, c.height);
    return new Promise((ok) => c.toBlob(ok, "image/jpeg", QUALITE));
  }

  // Ouvre l'éditeur ; renvoie un Blob JPEG, ou null si annulé.
  function editer(fichier) {
    return new Promise(async (fini) => {
      let canvas;
      try { canvas = await chargerImage(fichier); }
      catch (e) { global.Dialogue.informer("Photo illisible", "Cette image n'a pas pu être ouverte."); return fini(null); }

      const fond = document.createElement("div");
      fond.className = "modale editeur-photo";
      fond.innerHTML = `
        <div class="modale-boite">
          <h2>Recadrer la photo</h2>
          <p class="aide">Garde seulement le cours. Enlève ton nom, ta classe et le nom du collège s'ils apparaissent.</p>
          <div class="zone-photo"><img alt="Photo du cours"><div class="cadre"><i data-c="hg"></i><i data-c="hd"></i><i data-c="bg"></i><i data-c="bd"></i></div></div>
          <div class="rangee-boutons">
            <button class="btn btn-clair" data-a="pivoter">Pivoter</button>
            <button class="btn btn-clair" data-a="annuler">Annuler</button>
            <button class="btn btn-vert" data-a="ok">Enregistrer</button>
          </div>
        </div>`;
      document.body.appendChild(fond);
      const img = fond.querySelector("img");
      const cadreEl = fond.querySelector(".cadre");
      let cadre; // en pixels affichés : {x, y, l, h}

      function afficher() {
        img.src = canvas.toDataURL("image/jpeg", 0.85);
        img.onload = () => {
          cadre = { x: 0, y: 0, l: img.clientWidth, h: img.clientHeight };
          dessinerCadre();
        };
      }
      function dessinerCadre() {
        Object.assign(cadreEl.style, { left: cadre.x + "px", top: cadre.y + "px", width: cadre.l + "px", height: cadre.h + "px" });
      }

      // Déplacement des coins (doigt ou souris)
      let prise = null;
      cadreEl.addEventListener("pointerdown", (e) => {
        const c = e.target.dataset.c || "tout";
        prise = { c, x0: e.clientX, y0: e.clientY, depart: { ...cadre } };
        cadreEl.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      cadreEl.addEventListener("pointermove", (e) => {
        if (!prise) return;
        const dx = e.clientX - prise.x0, dy = e.clientY - prise.y0;
        const W = img.clientWidth, H = img.clientHeight, MIN = 40;
        let { x, y, l, h } = prise.depart;
        if (prise.c === "tout") { x = Math.min(Math.max(0, x + dx), W - l); y = Math.min(Math.max(0, y + dy), H - h); }
        if (prise.c[1] === "g") { const nx = Math.min(Math.max(0, x + dx), x + l - MIN); l += x - nx; x = nx; }
        if (prise.c[1] === "d") { l = Math.min(Math.max(MIN, l + dx), W - x); }
        if (prise.c[0] === "h") { const ny = Math.min(Math.max(0, y + dy), y + h - MIN); h += y - ny; y = ny; }
        if (prise.c[0] === "b") { h = Math.min(Math.max(MIN, h + dy), H - y); }
        cadre = { x, y, l, h };
        dessinerCadre();
      });
      const lacher = () => { prise = null; };
      cadreEl.addEventListener("pointerup", lacher);
      cadreEl.addEventListener("pointercancel", lacher);

      fond.addEventListener("click", async (e) => {
        const a = e.target.dataset && e.target.dataset.a;
        if (!a) return;
        if (a === "pivoter") { canvas = pivoter(canvas); afficher(); }
        if (a === "annuler") { fond.remove(); fini(null); }
        if (a === "ok") {
          const r = canvas.width / img.clientWidth;
          const blob = await versBlob(canvas, { x: cadre.x * r, y: cadre.y * r, l: cadre.l * r, h: cadre.h * r });
          fond.remove(); fini(blob);
        }
      });
      afficher();
    });
  }

  // Petite liste d'URL d'images, libérées quand on change d'écran.
  const urls = [];
  async function url(id) {
    const blob = await global.Stockage.lirePhoto(id);
    if (!blob) return null;
    const u = URL.createObjectURL(blob); urls.push(u); return u;
  }
  function liberer() { while (urls.length) URL.revokeObjectURL(urls.pop()); }

  global.Photos = { editer, url, liberer };
})(window);
