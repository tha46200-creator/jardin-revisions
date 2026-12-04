// Relais entre l'application « Mon jardin de révisions » et l'API Claude.
// La clé API reste ici, dans les variables d'environnement Netlify : elle n'est jamais envoyée à l'application.
//
// Variables à définir dans Netlify (Site configuration > Environment variables) :
//   ANTHROPIC_API_KEY   la clé créée sur platform.claude.com (secrète)
//   CODE_FAMILLE        un code choisi par le parent, à recopier dans l'espace parent de l'application
//   ORIGINE_AUTORISEE   l'adresse de l'application, ex. https://votre-nom.github.io (sans / à la fin)
//   MODELE              (facultatif) par défaut claude-haiku-5-5
//
// Aucun contenu (cours, questions, réponses) n'est enregistré ni journalisé ici.

const MODELE_DEFAUT = "claude-haiku-5-5";
const MAX_MESSAGES = 16;          // historique gardé pour une discussion
const MAX_TEXTE = 8000;           // caractères par message
const MAX_IMAGES = 4;             // photos de cours
const MAX_IMAGE_OCTETS = 1_500_000;

const REGLES = `Tu es un assistant de révision pour un élève de collège ({CLASSE}), dans une application proposée par une association à des familles.
Tu parles en français, avec des mots simples, des phrases courtes et un ton chaleureux et encourageant. Tu tutoies l'élève.

Règles impératives :
1. Tu aides à COMPRENDRE et à APPRENDRE. Tu ne fais jamais les devoirs à la place de l'élève : si on te donne un exercice noté ou un devoir à rendre, tu donnes un indice, tu poses une question pour guider le raisonnement, tu expliques la méthode sur un autre exemple, mais tu ne donnes pas la réponse finale de l'exercice.
2. Tu restes sur le travail scolaire (cours, méthodes, révisions). Si on te parle d'autre chose, tu réponds gentiment en une phrase et tu proposes de revenir au cours.
3. Tu t'appuies d'abord sur le cours fourni par l'élève (texte ou photos). Si le cours est illisible, incomplet ou si tu n'es pas sûr, dis-le clairement plutôt que d'inventer. Ne présente jamais une information incertaine comme une certitude. Si ton explication peut différer de celle du professeur, dis-le.
4. Tu ne demandes aucune information personnelle (nom, école, adresse, âge exact, réseaux sociaux…) et tu ne répètes pas celles que tu verrais sur une photo.
5. Tu ne fais aucun diagnostic psychologique ou médical. Si l'élève exprime de la détresse, parle de harcèlement, de danger, de violence ou d'idées noires, tu réponds avec bienveillance, sans juger, tu l'encourages à en parler tout de suite à un adulte de confiance (un parent, un professeur, le CPE, l'infirmière scolaire) et tu indiques qu'en France le 119 (Allô Enfance en danger) est gratuit et joignable jour et nuit. Puis tu ne reprends le travail scolaire que si l'élève le souhaite.
6. Jamais de contenu violent, sexuel, haineux ou dangereux, même pour « un exposé ».
7. Rappelle-toi que tu es une intelligence artificielle : tu peux te tromper, l'élève doit vérifier avec son cours et peut demander à son professeur.

Mise en forme : réponses courtes (en général moins de 200 mots), des paragraphes courts, des listes avec « - », le gras avec **mot**. Pas de tableaux, pas de LaTeX : écris les formules simplement (ex. : BC² = AB² + AC²).`;

const MODES = {
  expliquer: `Mission : expliquer ce cours autrement pour que l'élève le comprenne plus facilement.
- Commence par l'idée principale en une ou deux phrases très simples.
- Explique les points importants un par un, avec un exemple de la vie de tous les jours ou une comparaison.
- Explique les mots difficiles.
- Termine par UNE petite question pour vérifier que l'élève a compris, et attends sa réponse.
- Si l'élève répond, corrige avec douceur, explique l'erreur s'il y en a une, et propose d'aller plus loin.`,
  fiche: `Mission : préparer une FICHE DE RÉVISION À TROUS à partir du cours de l'élève, pour qu'il la complète lui-même (c'est en complétant qu'on retient).
- La fiche tient en une page : titre, 4 à 8 points essentiels (définitions, dates, formules, idées clés), un exemple.
- Remplace 6 à 10 mots ou expressions clés par des trous numérotés : (1) ________, (2) ________…
- Ne donne PAS les réponses des trous dans ce message.
- Termine par : « Écris tes réponses ainsi : 1 = …, 2 = … Je te dirai ce qui est juste. »
- Quand l'élève envoie ses réponses : pour chaque trou, dis si c'est juste ; si c'est faux, donne la bonne réponse et explique en une phrase pourquoi. Puis donne la fiche complète, et félicite les efforts.`,
  brevet: `Mission : proposer des QUESTIONS D'ENTRAÎNEMENT DANS LE STYLE DU BREVET (diplôme national du brevet, classe de 3e), uniquement à partir du cours fourni.
- Propose 3 à 5 questions progressives, de la plus simple à la plus difficile, comme dans un sujet de brevet de la matière (par exemple : questions sur document, définitions, petit problème, paragraphe argumenté ou développement construit court selon la matière).
- Précise que ce sont des questions d'entraînement inventées, pas un vrai sujet.
- Ne donne pas les corrigés tout de suite : demande à l'élève de répondre (une question à la fois ou toutes ensemble).
- Quand l'élève répond : corrige chaque réponse, explique les erreurs et la méthode attendue au brevet, donne un conseil pour gagner des points.`,
  interroger: `Mission : INTERROGER l'élève pour vérifier qu'il a bien assimilé ce cours.
- Pose UNE seule question à la fois (6 questions au total environ), variée : définition, exemple, « explique pourquoi », petit exercice d'application.
- Après chaque réponse : dis si c'est juste, explique l'erreur s'il y en a une (gentiment, avec la bonne explication), puis pose la question suivante.
- Numérote les questions (Question 1/6…).
- À la fin : fais un bilan court : ce qui est bien compris, les 1 à 3 points à revoir, et un encouragement sincère.`,
};

function entetesCors(origine) {
  return {
    "Access-Control-Allow-Origin": origine,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Code-Famille",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function reponse(statut, corps, cors) {
  return new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json; charset=utf-8", ...cors } });
}

// Comparaison en temps constant (évite de deviner le code caractère par caractère)
function memesChaines(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// Vérifie et convertit les messages envoyés par l'application au format de l'API Claude.
export function preparerMessages(corps) {
  if (!corps || typeof corps !== "object") throw new Error("Requête invalide.");
  const mode = corps.mode;
  if (!MODES[mode]) throw new Error("Mode inconnu.");
  const messages = Array.isArray(corps.messages) ? corps.messages.slice(-MAX_MESSAGES) : [];
  if (!messages.length) throw new Error("Aucun message.");
  const cours = corps.cours || {};
  const images = Array.isArray(cours.images) ? cours.images.slice(0, MAX_IMAGES) : [];
  const contexte = [];
  if (corps.matiere || corps.chapitre) contexte.push(`Matière : ${String(corps.matiere || "").slice(0, 60)}. Chapitre : ${String(corps.chapitre || "").slice(0, 160)}.`);
  if (cours.texte) contexte.push(`Cours de l'élève (texte) :\n${String(cours.texte).slice(0, MAX_TEXTE)}`);
  if (!cours.texte && !images.length) contexte.push("L'élève n'a pas fourni son cours : appuie-toi sur le programme habituel de sa classe et précise que ton explication peut être différente de celle de son professeur.");
  const blocsCours = [];
  for (const im of images) {
    if (typeof im !== "string" || !im.startsWith("data:image/")) continue;
    const [entete, donnees] = im.split(",");
    const type = (entete.match(/^data:(image\/(?:jpeg|png|webp|gif));base64$/) || [])[1];
    if (!type || !donnees || donnees.length * 0.75 > MAX_IMAGE_OCTETS) continue;
    blocsCours.push({ type: "image", source: { type: "base64", media_type: type, data: donnees } });
  }
  const sortie = [];
  messages.forEach((m, i) => {
    const role = m && m.role === "assistant" ? "assistant" : "user";
    const texte = String((m && m.texte) || "").slice(0, MAX_TEXTE).trim() || "…";
    if (i === 0 && role === "user") {
      sortie.push({ role, content: [...blocsCours, { type: "text", text: (contexte.join("\n\n") + "\n\n" + texte).trim() }] });
    } else sortie.push({ role, content: texte });
  });
  if (sortie[0].role !== "user") throw new Error("La discussion doit commencer par l'élève.");
  if (sortie[sortie.length - 1].role !== "user") throw new Error("Le dernier message doit venir de l'élève.");
  const classe = /^(CM1|CM2|6e|5e|4e|3e)$/.test(corps.classe || "") ? corps.classe : "collège";
  return { mode, systeme: REGLES.replace("{CLASSE}", classe) + "\n\n" + MODES[mode], messages: sortie };
}

export default async function relais(req, context) {
  // Netlify fournit les variables via Netlify.env ; les tests passent context.envTest.
  const env = (context && context.envTest) || (globalThis.Netlify ? globalThis.Netlify.env.toObject() : process.env);
  const origineAutorisee = (env.ORIGINE_AUTORISEE || "").replace(/\/$/, "");
  const origine = req.headers.get("Origin") || "";
  const cors = origine && origineAutorisee && origine === origineAutorisee ? entetesCors(origine) : {};
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reponse(405, { erreur: "Méthode non autorisée." }, cors);
  if (!cors["Access-Control-Allow-Origin"]) return reponse(403, { erreur: "Origine non autorisée." }, cors);
  if (!env.ANTHROPIC_API_KEY || !env.CODE_FAMILLE) return reponse(500, { erreur: "Relais mal configuré (clé ou code familial manquant)." }, cors);
  if (!memesChaines(req.headers.get("X-Code-Famille") || "", env.CODE_FAMILLE)) return reponse(401, { erreur: "Code familial incorrect." }, cors);
  const taille = +(req.headers.get("Content-Length") || 0);
  if (taille > 8_000_000) return reponse(413, { erreur: "Trop gros : envoie moins de photos." }, cors);

  let prep;
  try { prep = preparerMessages(await req.json()); }
  catch (e) { return reponse(400, { erreur: e.message || "Requête invalide." }, cors); }

  let r;
  try {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: env.MODELE || MODELE_DEFAUT, max_tokens: 1200, system: prep.systeme, messages: prep.messages }),
    });
  } catch (e) { return reponse(502, { erreur: "Le service d'IA ne répond pas. Réessaie dans un moment." }, cors); }

  if (!r.ok) {
    const statut = r.status;
    const msg = statut === 429 ? "Trop de questions en peu de temps : attends une minute."
      : statut === 401 || statut === 403 ? "La clé de l'IA n'est pas valide : préviens un parent."
      : statut === 400 ? "La demande n'a pas pu être traitée (photo trop grande ?)."
      : "Le service d'IA a un souci. Réessaie plus tard.";
    return reponse(502, { erreur: msg, code: statut }, cors);
  }
  const data = await r.json();
  const texte = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  return reponse(200, { texte: texte || "Je n'ai pas réussi à répondre. Reformule ta question ?", usage: data.usage ? { entree: data.usage.input_tokens, sortie: data.usage.output_tokens } : null }, cors);
}

export const config = { path: "/api/aide" };
