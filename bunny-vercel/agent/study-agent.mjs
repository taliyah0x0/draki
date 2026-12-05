// Bunny Focus — study agent
// Runs on a boat.dev cloud computer while you focus. It uses Context.dev to find
// and read several sources about your topic, then writes a quiz for your break.
//
// The server function starts it like:  node study-agent.mjs <base64 JSON>
//   JSON: { topic, url?, ctxKey?, maxSources? }
// Output protocol (one per line on stdout):
//   STEP <text>        progress shown on the phone
//   RESULT <json>      the finished study pack (last line)
//   FAIL <text>        could not build a pack

const API = process.env.CTX_API_BASE || "https://api.context.dev/v1";

const step = (t) => console.log("STEP " + t);

async function ctx(path, body, key, ms = 45000) {
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), ms);
  try {
    const headers = { "Content-Type": "application/json" };
    if (key) headers.Authorization = "Bearer " + key;
    const r = await fetch(API + "/" + path, { method: "POST", headers, body: JSON.stringify(body), signal: ctl.signal });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error((j && j.message) || "Context.dev " + path + " answered " + r.status);
    return j;
  } finally {
    clearTimeout(tm);
  }
}

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
function rankUrl(u) {
  if (/wikipedia\.org/.test(u)) return 0;
  if (/\.edu\b|khanacademy|britannica|openstax|libretexts|nationalgeographic|bbc\.co\.uk\/bitesize|nasa\.gov|nih\.gov|\.gov\b/.test(u)) return 1;
  if (/youtube|reddit|quora|tiktok|instagram|facebook|pinterest|amazon|x\.com|twitter/.test(u)) return 9;
  return 5;
}

/* ---------- quiz extraction (same rules as the phone's offline mode) ---------- */
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (t, f = "i") => new RegExp("(^|[^A-Za-z0-9])(" + reEsc(t) + ")(?=[^A-Za-z0-9]|$)", f);
const hasWord = (s, t) => wordRe(t).test(s);
function strip(s) {
  return s.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[(\d+|[a-z]|citation needed|edit)\]/gi, "").replace(/<[^>]+>/g, " ")
    .replace(/[*`]|(^|\s)_|_(\s|$)/g, "$1$2").replace(/\s+/g, " ").trim();
}
const STOP = /^(The|A|An|In|On|At|It|Its|This|These|Those|They|Their|There|However|For|When|While|As|By|From|With|During|After|Before|Although|Some|Many|Most|Also|But|And|Or|If|Because|Since|Such|Each|Both|One|Two|Three|We|You|He|She|His|Her|Our|What|Which|Who|How|Why|Where|Then|Thus|Other|All|More|Not|No|See|Retrieved|Archived|January|February|March|April|May|June|July|August|September|October|November|December)$/;
const BADHEAD = /^(see also|references|external links|further reading|notes|contents|overview|introduction|bibliography|sources|citations|navigation|footnotes|works cited|summary|related|share|comments)$/i;
const COMMON = /^(because|between|through|however|another|without|including|important|different|example|several|usually|called|become|within|around|people|number|during|process|system|levels|amounts|always|something|although|therefore|whether|rather|should|would|could|before|after|either|others|really|things|thing|general|certain|various|toward|towards|itself|themselves|further|described|considered|produced|used|known|first|second|third)$/;

export function extractPack(raw, topic) {
  const lines = raw.split(/\n+/), heads = [], bolds = [], paras = [];
  for (let L of lines) {
    L = L.trim(); if (!L) continue;
    const h = L.match(/^#{1,4}\s+(.+)/); if (h) { heads.push(strip(h[1])); continue; }
    if (/^\|/.test(L) || /^[-*_]{3,}$/.test(L)) continue;
    (L.match(/\*\*([^*]{3,40})\*\*/g) || []).forEach((b) => bolds.push(strip(b)));
    paras.push(strip(L.replace(/^[-*+]\s+|^\d+[.)]\s+/, "")));
  }
  const text = paras.filter((p) => p.split(" ").length > 5).join(" ");
  const sents = (text.match(/[^.!?]+[.!?]+(\s|$)/g) || []).map((s) => s.trim())
    .filter((s) => s.length >= 50 && s.length <= 240 && /^[A-Z"(]/.test(s) && !/https?:|www\.|\||©|cookie|subscribe|sign in|log in|click|newsletter|ISBN|doi:|Retrieved|\bpp?\. \d/i.test(s));
  let terms = [...bolds, ...heads].map((t) => t.replace(/[:.]$/, "").trim());
  for (const s of sents) {
    const m = s.match(/^(?:The |A |An )?([A-Za-z][A-Za-z0-9\-' ]{2,38}?)\s(?:is|are|refers to|means|was|were)\s/);
    if (m && m[1].split(" ").length <= 4 && !STOP.test(m[1].split(" ")[0])) terms.push(m[1]);
  }
  const caps = {};
  (text.match(/\b[A-Z][a-z]{2,}(?:\s+(?:of\s+)?[A-Z][a-z]+){0,2}\b/g) || []).forEach((c) => { if (!STOP.test(c.split(" ")[0])) caps[c] = (caps[c] || 0) + 1; });
  Object.entries(caps).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 16).forEach(([c]) => terms.push(c));
  const lc = {};
  (text.toLowerCase().match(/\b[a-z][a-z-]{5,}\b/g) || []).forEach((w) => { lc[w] = (lc[w] || 0) + 1; });
  Object.entries(lc).filter(([w, n]) => n >= 3 && !COMMON.test(w)).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([w]) => terms.push(w));
  const seen = new Set();
  terms = terms.filter((t) => {
    if (!t || t.length < 3 || t.length > 40 || t.split(" ").length > 4 || BADHEAD.test(t) || STOP.test(t)) return false;
    const k = t.toLowerCase(), tp = topic.toLowerCase().replace(/^the /, ""); if (seen.has(k) || k === tp || k.replace(/^the /, "") === tp) return false;
    seen.add(k); return sents.some((s) => hasWord(s, t));
  });
  const score = (s) => (/\b(is|are|refers to|means|called|known as|consists of|produces|causes|converts|occurs|results in|defined as)\b/.test(s) ? 2 : 0)
    + (/^(It|This|These|They|He|She|That|Such|Its|Their)\b/.test(s) ? -4 : 0) + (s.length < 160 ? 1 : 0);
  const ranked = sents.map((s) => ({ s, v: score(s) })).sort((a, b) => b.v - a.v);
  const cards = [], usedA = new Set(), usedS = new Set();
  for (const { s, v } of ranked) {
    if (cards.length >= 10) break; if (v < 0 || usedS.has(s)) continue;
    const t = terms.filter((t) => hasWord(s, t) && !usedA.has(t.toLowerCase())).sort((a, b) => b.length - a.length)[0];
    if (!t) continue;
    const others = terms.filter((o) => o.toLowerCase() !== t.toLowerCase() && !hasWord(s, o) && !hasWord(o, t) && !hasWord(t, o));
    if (others.length < 3) continue;
    const near = others.sort((a, b) => Math.abs(a.length - t.length) - Math.abs(b.length - t.length)).slice(0, 6);
    cards.push({ q: s.replace(new RegExp(wordRe(t).source, "gi"), "$1_____"), a: t, wrong: shuffle(near).slice(0, 3) });
    usedA.add(t.toLowerCase()); usedS.add(s);
  }
  const facts = ranked.filter((x) => x.v >= 1).slice(0, 8).map((x) => x.s);
  return { terms: terms.slice(0, 14), facts, cards };
}

/* ---------- the agent ---------- */
export async function run(input) {
  const topic = String(input.topic || "").trim().slice(0, 80);
  const key = input.ctxKey || "";
  const maxSources = Math.min(Math.max(+input.maxSources || 3, 1), 5);
  if (!topic && !input.url) throw new Error("No topic given");
  const name = topic || host(input.url);

  // 1. pick sources
  const sources = [];
  if (input.url) sources.push({ url: /^https?:\/\//i.test(input.url) ? input.url : "https://" + input.url, title: "" });
  if (sources.length < maxSources && topic) {
    step(`Searching the web for "${name}"`);
    const s = await ctx("web/search", { query: `${topic} explained` }, key);
    const results = ((s && s.results) || []).filter((r) => r && r.url && rankUrl(r.url) < 9)
      .sort((a, b) => rankUrl(a.url) - rankUrl(b.url));
    const hosts = new Set(sources.map((x) => host(x.url)));
    for (const r of results) {
      if (sources.length >= maxSources) break;
      if (hosts.has(host(r.url))) continue;
      hosts.add(host(r.url)); sources.push({ url: r.url, title: r.title || "" });
    }
    step(`Found ${sources.length} good source${sources.length === 1 ? "" : "s"}`);
  }
  if (!sources.length) throw new Error("No usable sources found");

  // 2. read them
  const pages = [];
  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    step(`Reading ${i + 1} of ${sources.length}: ${src.title || host(src.url)}`);
    try {
      const sc = await ctx("web/scrape", { url: src.url, formats: { markdown: true }, sharedParams: { mainContentOnly: true } }, key);
      const md = sc && sc.markdown && sc.markdown.data;
      if (!src.title && sc && sc.metadata && sc.metadata.title) src.title = sc.metadata.title;
      if (md && md.length > 400) pages.push({ src, md });
    } catch (e) {
      step(`Skipped ${host(src.url)} (${e.message})`);
    }
  }
  if (!pages.length) throw new Error("Couldn't read any of the sources");

  // 3. write the quiz
  step("Writing quiz questions");
  let cards = [], facts = [], terms = [], via = "Boat + Context.dev";
  if (key) {
    try {
      const j = await ctx("web/answers", {
        mode: "fast",
        task: `Read these pages: ${pages.map((p) => p.src.url).join(", ")}. Create a study pack for a student studying "${name}". Give 8 key facts (one short sentence each), 10 key terms, and 8 multiple-choice quiz questions based on those pages, each with one correct answer and 3 plausible wrong answers of similar length.`,
        json_format: { facts: [""], terms: [""], quiz: [{ question: "", answer: "", wrong: ["", "", ""] }] },
        timeoutOpts: { milliseconds: 40000, behavior: "return-partial" },
      }, key, 60000);
      const c = j && j.json_content;
      if (c && Array.isArray(c.quiz)) {
        cards = c.quiz.filter((q) => q && q.question && q.answer && Array.isArray(q.wrong) && q.wrong.filter(Boolean).length >= 2)
          .map((q) => ({ q: q.question, a: q.answer, wrong: q.wrong.filter(Boolean).slice(0, 3) }));
        facts = (c.facts || []).filter(Boolean); terms = (c.terms || []).filter(Boolean);
        if (cards.length >= 3) via = "Boat + Context.dev Answers";
      }
    } catch (e) {
      step("AI questions unavailable, writing them from the pages instead");
    }
  }
  if (cards.length < 3) {
    cards = []; facts = []; terms = [];
    const seenQ = new Set(), seenT = new Set();
    for (const p of pages) {
      const e = extractPack(p.md, name);
      for (const c of e.cards) if (!seenQ.has(c.a.toLowerCase())) { seenQ.add(c.a.toLowerCase()); cards.push({ ...c, src: p.src.url }); }
      for (const t of e.terms) if (!seenT.has(t.toLowerCase())) { seenT.add(t.toLowerCase()); terms.push(t); }
      facts.push(...e.facts.slice(0, 4));
    }
  }
  if (cards.length < 3) throw new Error("Not enough clear facts in those sources for a quiz");

  return {
    topic: name, via,
    terms: terms.slice(0, 16), facts: facts.slice(0, 10), cards: shuffle(cards).slice(0, 12),
    sources: pages.map((p) => ({ url: p.src.url, title: p.src.title || host(p.src.url) })),
    finishedAt: new Date().toISOString(),
  };
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());
if (isMain && process.argv[2]) {
  (async () => {
    try {
      const input = JSON.parse(Buffer.from(process.argv[2], "base64").toString("utf8"));
      const pack = await run(input);
      console.log("RESULT " + JSON.stringify(pack));
    } catch (e) {
      console.log("FAIL " + (e && e.message ? e.message : String(e)));
      process.exitCode = 1;
    }
  })();
}
