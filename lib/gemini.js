// Shared helpers for Gemini requests, access-code checks, and JSON responses.

const API = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function apiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw httpError(500, "The site owner hasn't added GEMINI_API_KEY to the deployment settings.");
  return key;
}

export async function pickModels() {
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  return { vision: model, fast: model };
}

export async function askGemini({ model, parts, maxTokens = 1500 }) {
  const r = await fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey(),
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        maxOutputTokens: maxTokens,
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    }),
  });

  if (!r.ok) {
    let message = "";
    try {
      const data = await r.json();
      message = data?.error?.message || "";
    } catch {}

    if (r.status === 401 || r.status === 403 || /api key/i.test(message)) {
      throw httpError(502, "Gemini rejected the API key. Check GEMINI_API_KEY in your deployment settings.");
    }
    if (r.status === 429 || /quota|rate limit|resource exhausted/i.test(message)) {
      throw httpError(429, "The Gemini free-tier quota or rate limit was reached. Try again later or check your Google AI Studio limits.");
    }
    throw httpError(502, `Gemini returned an error${message ? `: ${message}` : ` (${r.status})`}.`);
  }

  const data = await r.json();
  return (data.candidates?.[0]?.content?.parts || [])
    .map(part => part.text || "")
    .join("");
}

export function extractJson(text) {
  const starts = [text.indexOf("{"), text.indexOf("[")].filter(i => i >= 0);
  if (!starts.length) return null;
  const start = Math.min(...starts);
  const end = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
}

// Optional access code limits who can use the site's shared API quota.
export function checkAccess(req) {
  const code = process.env.ACCESS_CODE;
  if (!code) return;
  if ((req.headers["x-access-code"] || "") !== code) throw httpError(401, "access_code");
}

export async function handle(req, res, fn) {
  try {
    if (req.method !== "POST") throw httpError(405, "Use POST.");
    checkAccess(req);
    const out = await fn(req.body || {});
    res.status(200).json(out);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || "Something went wrong." });
  }
}
