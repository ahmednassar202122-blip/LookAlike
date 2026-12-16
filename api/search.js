// Searches one brand's Shopify store for products matching the search phrases.
import { handle, httpError } from "../lib/gemini.js";

const UA = "Mozilla/5.0 (compatible; LocalLookalike/1.0)";
const strip = s => String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

function validSite(site) {
  const s = String(site || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) || /localhost|\.local$|^\d+\.\d+\.\d+\.\d+$/.test(s)) return null;
  return s;
}

async function getJson(url) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// Shopify's own search (fast, ranks well).
async function suggest(site, q) {
  const url = `https://${site}/search/suggest.json?q=${encodeURIComponent(q)}` +
    "&resources[type]=product&resources[limit]=10&resources[options][fields]=title,product_type,tag,body,variants.title";
  const j = await getJson(url);
  const list = j?.resources?.results?.products;
  if (!Array.isArray(list)) throw new Error("no_suggest");
  return list.map(p => ({
    title: String(p.title || ""),
    type: String(p.type || ""),
    tags: Array.isArray(p.tags) ? p.tags.slice(0, 12).join(", ") : "",
    desc: strip(p.body).slice(0, 220),
    price: Number(p.price_min ?? p.price ?? 0),
    was: Number(p.compare_at_price_min || 0) || null,
    available: p.available !== false,
    image: typeof p.image === "string" ? p.image : p.featured_image?.url || null,
    url: `https://${site}${String(p.url || "").split("?")[0]}`,
  }));
}

// Fallback: read the whole catalogue and filter by words.
async function catalogue(site, queries) {
  const words = queries.map(q => q.toLowerCase().split(/[\s-]+/).filter(w => w.length > 2));
  const out = [];
  for (let page = 1; page <= 4; page++) {
    const j = await getJson(`https://${site}/products.json?limit=250&page=${page}`);
    const prods = j?.products || [];
    for (const p of prods) {
      const text = `${p.title} ${p.product_type} ${(p.tags || []).join(" ")} ${strip(p.body_html)}`.toLowerCase().replace(/-/g, " ");
      if (!words.some(ws => ws.length && ws.every(w => text.includes(w)))) continue;
      const prices = (p.variants || []).map(v => Number(v.price)).filter(n => n > 0);
      const was = (p.variants || []).map(v => Number(v.compare_at_price)).filter(n => n > 0);
      out.push({
        title: p.title, type: p.product_type || "", tags: (p.tags || []).slice(0, 12).join(", "),
        desc: strip(p.body_html).slice(0, 220),
        price: prices.length ? Math.min(...prices) : 0, was: was.length ? Math.min(...was) : null,
        available: (p.variants || []).some(v => v.available),
        image: p.images?.[0]?.src || null,
        url: `https://${site}/products/${p.handle}`,
      });
    }
    if (prods.length < 250) break;
  }
  return out;
}

export default function handler(req, res) {
  return handle(req, res, async ({ site, queries }) => {
    const s = validSite(site);
    if (!s) throw httpError(400, "That isn't a valid website address.");
    const qs = (Array.isArray(queries) ? queries : []).filter(q => typeof q === "string" && q.trim()).slice(0, 4);
    if (!qs.length) throw httpError(400, "No search phrases.");

    let products = [], ok = false;
    for (const q of qs) {
      try { products.push(...await suggest(s, q)); ok = true; } catch { /* try the fallback below */ }
    }
    if (!ok) {
      try { products = await catalogue(s, qs); ok = true; } catch { /* store can't be read */ }
    }
    if (!ok) throw httpError(502, "couldn't_read_store");
    const seen = new Set();
    products = products.filter(p => p.url && !seen.has(p.url) && seen.add(p.url));
    return { site: s, products };
  });
}
