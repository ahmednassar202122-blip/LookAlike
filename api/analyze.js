// Reads the inspo photo and decides what to search for.
import { handle, askGemini, pickModels, extractJson, httpError } from "../lib/gemini.js";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export default function handler(req, res) {
  return handle(req, res, async ({ image, mediaType, notes, queries = 2 }) => {
    if (typeof image !== "string" || !image) throw httpError(400, "No photo was sent.");
    if (!TYPES.includes(mediaType)) throw httpError(400, "Please use a JPG, PNG or WebP photo.");
    if (image.length > 5_000_000) throw httpError(413, "That photo is too large. Try a smaller screenshot.");
    const n = Math.min(4, Math.max(1, Number(queries) || 2));
    const note = typeof notes === "string" && notes.trim() ? `Shopper notes: ${notes.trim().slice(0, 300)}\n` : "";

    const { vision } = await pickModels();
    const text = await askGemini({
      model: vision,
      maxTokens: 600,
      parts: [
        { inlineData: { mimeType: mediaType, data: image } },
        { text:
`You are helping someone shop Egyptian local clothing brands. Look at the photo and describe the main garment they want.
${note}Return JSON only, no other text:
{"item":"short garment name, e.g. long-sleeve top","summary":"one sentence on the garment's key look","colour":"main colour","features":["3-5 defining features, e.g. V-neck, flared sleeves, fitted waist"],"queries":["${n} short shop-search phrases of 1-3 words a brand would put in a product title, most specific first"]}` },
      ],
    });
    const an = extractJson(text);
    if (!an || !Array.isArray(an.queries)) throw httpError(502, "Couldn't understand the photo. Try a clearer one.");
    an.queries = an.queries.filter(q => typeof q === "string" && q.trim()).slice(0, n);
    an.features = Array.isArray(an.features) ? an.features.slice(0, 6).map(String) : [];
    return an;
  });
}
