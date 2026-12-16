# Local Lookalike

Upload an outfit inspiration photo to search Egyptian local clothing brands for similar products under your budget. The site uses Gemini to describe the photo and compare product listings. It searches stores that expose Shopify product search or catalogues; some stores may not be searchable.

## Deploy it

1. Import this private GitHub repository into a Vercel project. Keep the default settings; the included `vercel.json` configures the API functions.
2. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey). Review Google's current Gemini API free-tier availability, rate limits, and data-use terms; these can vary and change.
3. In the Vercel project, open **Settings → Environment Variables** and set:
   - `GEMINI_API_KEY` — your Google AI Studio key. Keep it private; the site sends it only from server-side functions.
   - `ACCESS_CODE` — recommended for a shareable site; choose a password and give it only to your friend. Without one, anyone with the link can use the project's shared Gemini quota.
   - `GEMINI_MODEL` — optional; defaults to `gemini-2.5-flash`. Change it only to a model available to your API key.
4. Deploy the project and share its Vercel URL and access code with your friend.

Vercel and Gemini may have free usage limits. Free-tier availability and quotas are not guaranteed, and a free tier may stop responding when its limits are reached. Check the current terms and limits before sharing the site widely. If you enable billing for the Google Cloud project, usage beyond free quotas may be chargeable. Photos and product details are sent to Gemini for analysis; don't upload sensitive images.

## Use the site

Upload or paste an outfit photo, set a maximum price in EGP, optionally add notes, and select **Find matches**. You can add or remove brand websites in the page; the list is stored in your browser. Results include product links, prices, and similarity labels.

## Change the site

- Edit the default brand list in `public/index.html` (`DEFAULT_BRANDS`).
- Change an access code or API key in Vercel's **Environment Variables**, then redeploy.
- Review deployment errors in Vercel's project logs.

## Project structure

- `public/index.html` — the website.
- `api/analyze.js` — sends the photo to Gemini and asks for garment search phrases.
- `api/search.js` — searches a store's Shopify search or product catalogue.
- `api/judge.js` — asks Gemini to label candidate products as same, close, or similar.
- `lib/gemini.js` — server-side Gemini requests and optional access-code check.
