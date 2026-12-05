# Verdant — Green claim checker

A small, phone-friendly school-project prototype. In the current demo, taking or uploading **any image** unlocks a built-in Red Bull sample report. The chosen image is only a trigger: the site does not inspect or upload it, so the demo works without an API key or live AI service. The report has source links and separates:

- **Company environmental performance: /5** — overall evidence about company practices and disclosure.
- **Product environmental performance: /10** — evidence about this product across materials, ingredients, production, transport and end of life.

The scores are educational estimates. A product photo cannot prove full lifecycle impact, and the report is explicitly labeled AI-generated and potentially misleading.

## Free deployment

For the current no-backend demo, publish the `public` folder with GitHub Pages or another static host; no API key or service setup is needed. The `worker.js` file is an optional live-AI backend prototype. If you connect it later, use Cloudflare Workers so the API key remains private; GitHub Pages alone cannot run that server-side endpoint.

1. Make a free Cloudflare account and create a Gemini API key in Google AI Studio.
2. Keep the key private. Never put it in `public/index.html`, GitHub, or a screenshot.
3. Install Node.js, then in this folder run `npx wrangler login`.
4. Add the key as a Cloudflare secret: `npx wrangler secret put GEMINI_API_KEY` and paste the key when prompted.
5. Publish the site: `npx wrangler deploy`.
6. To test locally, create `.dev.vars` containing `GEMINI_API_KEY=your-key` and run `npx wrangler dev`. Do not commit `.dev.vars`.
7. Put this folder in a GitHub repository. To make GitHub trigger publishing on every push, connect the repository in Cloudflare Workers Builds; add `npx wrangler deploy` as the deploy command. Configure `GEMINI_API_KEY` as a secret in the Worker settings.

These steps are only needed if you choose to enable the optional live-AI backend. The currently published page uses the built-in report and does not call it.

## What “free” means

The browser UI and Cloudflare Worker can fit free tiers, but quotas and terms can change. Google AI Studio currently offers a free tier for Gemini 2.5 Flash and up to 500 Google Search grounding requests per day on the Gemini 2.5 Flash free tier (shared with Flash-Lite); scans stop when quotas or rate limits are reached. Google says free-tier content may be used to improve its products. The scan requires an internet connection and sends the resized image to Google for analysis. The app does not intentionally save the photo. Do not scan images containing people, addresses, or other private information.

No AI report is guaranteed accurate or complete. Read the listed source links, dates, and original material. A missing source list means the result should be treated as unverified. The scores are not an official certification, legal conclusion, or lifecycle assessment.

## Project files

- `public/index.html` — responsive black-background app, camera/upload, preview and report.
- `worker.js` — keeps the API key on the server, calls Gemini and returns grounded source links.
- `wrangler.jsonc` — serves the static page and routes `/api/report` to the Worker.

## Scoring rubric

**Company /5:** 1 = serious concerns or very weak evidence; 3 = mixed/partial evidence; 5 = strong independently supported performance. **Product /10:** 1 = poor profile or evidence; 5 = mixed; 10 = strong verified evidence across lifecycle stages. Missing data should reduce confidence, not be treated as proof of good or bad performance. Packaging recyclability alone does not determine the product score.
