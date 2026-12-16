// Compares found products to the inspo and labels each one.
import { handle, askGemini, pickModels, extractJson, httpError } from "../lib/gemini.js";

export default function handler(req, res) {
  return handle(req, res, async ({ analysis, notes, candidates }) => {
    if (!analysis || !Array.isArray(candidates)) throw httpError(400, "Missing data.");
    const list = candidates.slice(0, 50).map((c, i) => JSON.stringify({
      id: i, brand: String(c.brand || "").slice(0, 40), title: String(c.title || "").slice(0, 120),
      type: String(c.type || "").slice(0, 40), tags: String(c.tags || "").slice(0, 200),
      desc: String(c.desc || "").slice(0, 220), price: Number(c.price) || 0,
    }));
    if (!list.length) return { results: [] };
    const feats = Array.isArray(analysis.features) ? analysis.features.join(", ") : "";
    const note = typeof notes === "string" && notes.trim() ? ` Notes: ${notes.trim().slice(0, 300)}` : "";

    const { fast } = await pickModels();
    const text = await askGemini({
      model: fast,
      maxTokens: 4000,
      parts: [{ text:
`A shopper wants this garment: ${String(analysis.summary || analysis.item || "").slice(0, 300)} Colour: ${String(analysis.colour || "").slice(0, 40)}. Key features: ${feats}.${note}
Products from Egyptian brands' websites, one JSON per line:
${list.join("\n")}
Judge each from its text. "same": same garment type with ALL key features (it may also come in other colours). "close": same type, misses at most one minor feature. "partial": same type but one key feature differs (e.g. round neck instead of V). "none": a different garment or several differences.
Return JSON only: [{"id":number,"match":"same|close|partial|none","why":"one short sentence; mention colours if the text lists them"}]. Include every id.` }],
    });
    const arr = extractJson(text);
    const results = (Array.isArray(arr) ? arr : [])
      .filter(r => Number.isInteger(r.id) && r.id >= 0 && r.id < list.length && ["same", "close", "partial"].includes(r.match))
      .map(r => ({ id: r.id, match: r.match, why: String(r.why || "").slice(0, 300) }));
    return { results };
  });
}
