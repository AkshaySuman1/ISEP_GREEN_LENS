const MAX_IMAGE_CHARS = 4_000_000;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/report") return env.ASSETS.fetch(request);
    if (request.method !== "POST") return json({ error: "Use POST to request a report." }, 405);
    if (!env.GEMINI_API_KEY) return json({ error: "AI service is not configured. Add the Gemini API key to the hosting settings." }, 503);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Request body must be valid JSON." }, 400); }
    if (typeof body.image !== "string" || body.image.length > MAX_IMAGE_CHARS) return json({ error: "Image is missing or too large. Try a smaller photo." }, 413);
    const mimeType = ["image/jpeg", "image/png", "image/webp"].includes(body.mimeType) ? body.mimeType : null;
    if (!mimeType) return json({ error: "Use a JPEG, PNG or WebP image." }, 400);

    const prompt = `You are a careful environmental-claims research assistant for a school project. Inspect this product photo, identify the brand and exact product only when visible, and use Google Search to find current, reputable sources about the product and parent company. Prefer primary company sustainability disclosures and independently reported, dated sources, including relevant recent news. Do not treat marketing claims as proof. Distinguish allegations, company statements, and independently verified facts. Do not say a company is guilty of greenwashing unless reliable evidence establishes that; explain uncertainty and give balanced context.

Return ONLY valid JSON with exactly these fields: {
 "product":"short identification and confidence",
 "verdict":"2-3 sentence cautious overall assessment; use labels such as Mixed evidence, Limited evidence, or Better supported",
 "company_score": integer 1 through 5,
 "product_score": integer 1 through 10,
 "findings":["3-5 concise factual findings with dates and source organization names where possible"],
 "unknowns":["2-4 important things the public evidence does not establish"],
 "sources":[{"title":"source title","url":"full URL","date":"publication or access date if available"}]
}

Scoring rubric: company score /5 estimates how strong the company's overall environmental performance and disclosure appear in available evidence (1 = serious concerns or very weak evidence; 3 = mixed/partial; 5 = strong independently supported performance). Product score /10 estimates the environmental profile of this specific product across ingredients/materials, packaging, manufacturing, distribution and end of life (1 = very poor evidence/profile; 5 = mixed; 10 = strong verified evidence across lifecycle). Do not award high scores just for recyclable packaging or a future target. If evidence is scarce, say so and keep scores conservative. Clearly state that scores are educational estimates, not a lifecycle assessment or certification. Include only sources you actually retrieved; no invented URLs. Keep the report concise and school-friendly.`;
    const payload = {
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data: body.image } }] }],
      tools: [{ google_search: {} }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
    };
    let upstream;
    try {
      upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify(payload)
      });
    } catch { return json({ error: "Could not reach the AI service. Please try again." }, 502); }
    if (!upstream.ok) {
      const errorText = await upstream.text();
      console.error("Gemini request failed", upstream.status, errorText.slice(0, 500));
      return json({ error: upstream.status === 429 ? "The free AI quota is temporarily used up. Try later." : "The AI service could not complete this scan. Try again later." }, upstream.status === 429 ? 429 : 502);
    }
    const result = await upstream.json();
    const candidate = result.candidates?.[0];
    const text = candidate?.content?.parts?.map(p => p.text || "").join("");
    if (!text) return json({ error: "The AI returned no report. Try a clearer product photo." }, 502);
    let report;
    try { report = JSON.parse(text); } catch { return json({ error: "The AI report was not in a readable format. Try again." }, 502); }
    const chunks = candidate.groundingMetadata?.groundingChunks || [];
    const grounded = chunks.map(c => c.web).filter(w => w?.uri).map(w => ({ title: w.title || w.uri, url: w.uri }));
    const modelSources = Array.isArray(report.sources) ? report.sources : [];
    const sourceMap = new Map();
    for (const s of [...grounded, ...modelSources]) {
      try { const u = new URL(s.url); if (u.protocol === "https:" || u.protocol === "http:") sourceMap.set(u.href, { title: String(s.title || u.hostname).slice(0, 180), url: u.href, date: String(s.date || "").slice(0, 40) }); } catch {}
    }
    return json({
      product: String(report.product || "Identification uncertain").slice(0, 500),
      verdict: String(report.verdict || "Evidence is insufficient to make a confident assessment.").slice(0, 1200),
      company_score: clamp(report.company_score, 1, 5),
      product_score: clamp(report.product_score, 1, 10),
      findings: cleanList(report.findings, 7),
      unknowns: cleanList(report.unknowns, 5),
      sources: [...sourceMap.values()].slice(0, 10)
    });
  }
};

function clamp(n, min, max) { const value = Number(n); return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : min; }
function cleanList(value, max) { return Array.isArray(value) ? value.slice(0, max).map(x => String(x).slice(0, 500)) : []; }
function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } }); }
