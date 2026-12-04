/* Code parent et chiffrement des sauvegardes (Web Crypto, tout se passe sur l'appareil). */
(function (global) {
  "use strict";
  const enc = new TextEncoder(), dec = new TextDecoder();
  const ITERATIONS = 250000;

  const versB64 = (buf) => { let s = ""; const o = new Uint8Array(buf); for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000)); return btoa(s); };
  const depuisB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  const aleatoire = (n) => crypto.getRandomValues(new Uint8Array(n));

  function disponible() { return !!(global.crypto && crypto.subtle); }

  async function cleDerivee(secret, sel, usage, iterations) {
    const base = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveBits", "deriveKey"]);
    if (usage === "bits") return crypto.subtle.deriveBits({ name: "PBKDF2", salt: sel, iterations, hash: "SHA-256" }, base, 256);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: sel, iterations, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, [usage]);
  }

  // ----- Code PIN parent : on ne garde qu'une empreinte, jamais le code lui-même -----
  async function empreinte(code, selB64) {
    const sel = selB64 ? depuisB64(selB64) : aleatoire(16);
    const bits = await cleDerivee(code, sel, "bits", 100000);
    return { sel: versB64(sel), empreinte: versB64(bits) };
  }
  async function verifier(code, enregistre) {
    if (!enregistre) return false;
    const e = await empreinte(code, enregistre.sel);
    return e.empreinte === enregistre.empreinte;
  }
  // Code de secours lisible (sans lettres ambiguës), à noter sur papier.
  function codeSecours() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const o = aleatoire(8);
    let s = "";
    for (let i = 0; i < 8; i++) s += alphabet[o[i] % alphabet.length] + (i === 3 ? "-" : "");
    return s;
  }

  // ----- Sauvegarde chiffrée (AES-GCM 256, clé tirée du mot de passe) -----
  async function chiffrer(texte, motDePasse) {
    const sel = aleatoire(16), iv = aleatoire(12);
    const cle = await cleDerivee(motDePasse, sel, "encrypt", ITERATIONS);
    const donnees = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cle, enc.encode(texte));
    return { algo: "AES-GCM-256/PBKDF2-SHA256", iterations: ITERATIONS, sel: versB64(sel), iv: versB64(iv), donnees: versB64(donnees) };
  }
  async function dechiffrer(paquet, motDePasse) {
    const cle = await cleDerivee(motDePasse, depuisB64(paquet.sel), "decrypt", paquet.iterations || ITERATIONS);
    try {
      const clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv: depuisB64(paquet.iv) }, cle, depuisB64(paquet.donnees));
      return dec.decode(clair);
    } catch (e) { throw new Error("Mot de passe incorrect."); }
  }

  global.Securite = { disponible, empreinte, verifier, codeSecours, chiffrer, dechiffrer };
})(window);
