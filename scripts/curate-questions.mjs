// Builds the question bank the app actually uses (src/questions/bank.json)
// from the raw spreadsheet snapshot (src/questions/questions.json).
//
// Why a separate step: the raw snapshot is crowd-sourced. It has the same
// question typed 30 different ways, behavioral questions filed as product
// sense, interview loops pasted into one cell, and company names in several
// spellings. `pnpm import:questions` refreshes the raw snapshot; this script
// re-applies the same cleanup every time, so a refresh never undoes it.
//
// Hand-made decisions live in src/questions/curation/*.json:
//   additions.json  new questions written or collected for this bank
//   rewrites.json   id -> { prompt?, category? } fixes for vague prompts
//   exclusions.json id -> reason, for drops the rules below can't catch
//
// Run: pnpm curate:questions

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.join(ROOT, "src/questions/questions.json");
const CURATION = path.join(ROOT, "src/questions/curation");
const OUTPUT = path.join(ROOT, "src/questions/bank.json");
const REPORT = path.join(ROOT, "docs/question-bank-audit.md");

// ---------- Company names ----------

const COMPANY_ALIASES = {
  facebook: "Meta",
  fb: "Meta",
  meta: "Meta",
  "meta (facebook)": "Meta",
  google: "Google",
  doordash: "DoorDash",
  linkedin: "LinkedIn",
  ebay: "eBay",
  paypal: "PayPal",
  tiktok: "TikTok",
  docusign: "DocuSign",
  sofi: "SoFi",
  affirm: "Affirm",
  adobe: "Adobe",
  lyft: "Lyft",
};

export function canonicalCompany(company) {
  if (!company) return undefined;
  const trimmed = company.trim().replace(/\s+/g, " ");
  if (!trimmed) return undefined;
  const key = trimmed.toLowerCase();
  if (COMPANY_ALIASES[key]) return COMPANY_ALIASES[key];
  // Fix SHOUTING or all-lowercase spellings; leave mixed case alone.
  if (trimmed === trimmed.toUpperCase() || trimmed === trimmed.toLowerCase()) {
    return trimmed
      .toLowerCase()
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
  return trimmed;
}

// ---------- Categories ----------

const DESIGN_VERB = /^(\W*)(design|build|create|imagine|invent|come up with|what (product|app) would you (build|design))\b/i;
const IMPROVE =
  /\b(improve|improving|improvement|better|redesign|re-design|revamp|fix|enhance|what features would you add|what would you change|increase (engagement|usage|retention|adoption)|grow)\b/i;
const STRATEGY =
  /\b(should (we|you|they|it|[a-z]+)|strategy|strategic|enter(ing)? (the|a|into)|go[- ]to[- ]market|bring (this|it) to market|acquir\w*|invest\w*|monetiz\w*|expand(ing)? (into|to)|compete|competitor|competitive|threat|why (did|does|would|do you think)|business model|pricing|next (5|five|10|ten) years|vision|roadmap|prioriti[sz]e|partner\w*)\b/i;

export function classifyPs(prompt) {
  const text = prompt.trim();
  if (DESIGN_VERB.test(text)) return "Design a product";
  if (IMPROVE.test(text)) return "Improve a product";
  if (STRATEGY.test(text)) return "Product strategy";
  return "Design a product";
}

export function classifyAt(prompt) {
  const text = prompt.toLowerCase();
  if (/trade.?off|choose between|pick between|decide between|\bvs\.?\b|versus|pros? (and|&) cons|cannibali[sz]|one of (these|two)|which (one|project|feature) would you/.test(text))
    return "Tradeoffs";
  if (/a\/b|\bab test|experiment|test whether|holdout|test results?|should (we|you) (launch|ship|roll)|launch decision/.test(text))
    return "Experimentation";
  if (/\b(drop|dropped|drops|declin\w*|decreas\w*|went down|is down|are down|fell|fall(ing)?|spike\w*|went up|root cause|diagnos\w*|investigate|what happened|lower than|reduced|plummet\w*|dipped)\b/.test(text))
    return "Diagnosis";
  if (/\bgoals?\b|\btargets?\b|\bokrs?\b/.test(text)) return "Goal setting";
  if (/metric|measure|success|north star|\bkpis?\b|health/.test(text)) return "Metrics";
  return "Analytical reasoning";
}

export function classify(mode, prompt) {
  return mode === "ps" ? classifyPs(prompt) : classifyAt(prompt);
}

// ---------- Rule-based drops ----------

const NOT_A_QUESTION = /^(preparing|behavioral|behavioural|first round|second round|onsite|phone screen|n\/?a|tbd|fav(ou?rite)? product|favou?rite product|\d{1,2}\/\d{1,2}\/\d{2,4})\.?$/i;
const BEHAVIORAL =
  /tell me about (a time|yourself|the most|how you)|why do you want|why (meta|google|this company)\??$|career|your (biggest )?weakness|conflict with|how do you prioriti[sz]e competing|most impactful project/i;
const NUMBERED_ITEMS = /^\W*1[.)]\s[\s\S]*\s2[.)]\s/;

export function ruleExclusion(question) {
  const prompt = question.prompt.trim();
  const words = prompt.split(/\s+/).filter(Boolean);
  if (NOT_A_QUESTION.test(prompt) || words.length < 2)
    return "Not an interview question (a label, date, or placeholder).";
  if (NUMBERED_ITEMS.test(prompt))
    return "Several interview questions pasted into one entry.";
  if (BEHAVIORAL.test(prompt))
    return "Behavioral question, not product sense or analytical thinking.";
  return undefined;
}

// ---------- Near-duplicate detection ----------

// Words that carry no topic: interview boilerplate and the dominant
// company context. "PM at Meta, design a product for group travel" and
// "Group travel" both reduce to {group, travel}.
const STOPWORDS = new Set(
  (
    "a an the and or of for to in on at by with from as is are be you your you're youre we our i i'm im me my it its this that these those " +
    "pm pms product products manager app apps application feature features solution solutions service platform tool experience " +
    "design build create make imagine new would will could should how what why which do does did can let's lets please " +
    "set setting define defining goal goals metric metrics success successful measure measuring kpi kpis " +
    "meta facebook fb company startup someone people users user " +
    "improve improving improvement"
  ).split(/\s+/),
);

export function topicTokens(prompt) {
  return new Set(
    prompt
      .toLowerCase()
      .replace(/[’']/g, "'")
      .replace(/[^a-z0-9' ]+/g, " ")
      .split(/\s+/)
      .map((word) => word.replace(/'s$/, ""))
      .map((word) => (word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word))
      .filter((word) => word && !STOPWORDS.has(word)),
  );
}

function jaccard(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / (a.size + b.size - shared);
}

// Higher is a better representative of a duplicate cluster.
export function clarityScore(question) {
  const prompt = question.prompt.trim();
  const words = prompt.split(/\s+/).length;
  let score = 0;
  if (words >= 7 && words <= 35) score += 4;
  else if (words >= 5) score += 2;
  if (/[?.]$/.test(prompt)) score += 1;
  if (/^[A-Z]/.test(prompt)) score += 1;
  if (prompt === prompt.toUpperCase()) score -= 3;
  if (question.company) score += 1;
  if (/\b(design|build|improve|how would you|what would you|should|measure|set goals|why)\b/i.test(prompt)) score += 2;
  return score;
}

export const DUPLICATE_THRESHOLD = 0.75;

export function findDuplicateClusters(questions, threshold = DUPLICATE_THRESHOLD) {
  const parent = questions.map((_, index) => index);
  const find = (index) => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  };
  const tokens = questions.map((question) => topicTokens(question.prompt));
  for (let i = 0; i < questions.length; i += 1) {
    for (let j = i + 1; j < questions.length; j += 1) {
      if (questions[i].mode !== questions[j].mode) continue;
      if (jaccard(tokens[i], tokens[j]) >= threshold) parent[find(j)] = find(i);
    }
  }
  const clusters = new Map();
  questions.forEach((question, index) => {
    const root = find(index);
    if (!clusters.has(root)) clusters.set(root, []);
    clusters.get(root).push(question);
  });
  return [...clusters.values()].filter((cluster) => cluster.length > 1);
}

// ---------- Pipeline ----------

// Picks one spelling per company: aliases first, then the most common
// spelling among case-insensitive matches ("Swiggy - India Food tech" and
// "Swiggy - India Food Tech" become one).
function companyNamer(questions) {
  const spellings = new Map();
  for (const question of questions) {
    const name = canonicalCompany(question.company);
    if (!name) continue;
    const key = name.toLowerCase();
    if (!spellings.has(key)) spellings.set(key, new Map());
    const counts = spellings.get(key);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const chosen = new Map(
    [...spellings].map(([key, counts]) => [
      key,
      [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
    ]),
  );
  return (company) => {
    const name = canonicalCompany(company);
    return name ? chosen.get(name.toLowerCase()) ?? name : undefined;
  };
}

export function curate(raw, { additions = [], rewrites = {}, exclusions = {} } = {}) {
  const dropped = [];
  const kept = [];
  const nameCompany = companyNamer([...raw, ...additions]);

  for (const original of raw) {
    const rewrite = rewrites[original.id] ?? {};
    const question = {
      ...original,
      prompt: (rewrite.prompt ?? original.prompt).trim(),
      company: nameCompany(original.company),
    };
    if (!question.company) delete question.company;
    question.category = rewrite.category ?? classify(question.mode, question.prompt);
    if (rewrite.prompt) question.originalPrompt = original.prompt;

    const reason = exclusions[original.id] ?? (rewrite.prompt ? undefined : ruleExclusion(question));
    if (reason) dropped.push({ question, reason });
    else kept.push(question);
  }

  const duplicates = [];
  const duplicateIds = new Set();
  for (const cluster of findDuplicateClusters(kept)) {
    const [best, ...rest] = [...cluster].sort(
      (a, b) => clarityScore(b) - clarityScore(a) || a.id.localeCompare(b.id),
    );
    duplicates.push({ kept: best, dropped: rest });
    for (const question of rest) {
      duplicateIds.add(question.id);
      dropped.push({ question, reason: `Near-duplicate of ${best.id}.` });
    }
  }

  const fromSheet = kept.filter((question) => !duplicateIds.has(question.id));
  const added = additions.map((question) => ({
    ...question,
    company: nameCompany(question.company),
    category: question.category ?? classify(question.mode, question.prompt),
  }));
  for (const question of added) if (!question.company) delete question.company;

  const ids = new Set(fromSheet.map((question) => question.id));
  for (const question of added) {
    if (ids.has(question.id)) throw new Error(`Duplicate question id ${question.id}`);
    ids.add(question.id);
  }

  const bank = [...fromSheet, ...added].sort((a, b) => a.id.localeCompare(b.id));
  return { bank, dropped, duplicates };
}

// ---------- Report ----------

function countBy(items, key) {
  const counts = new Map();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function table(rows, headers) {
  return [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.join(" | ")} |`),
  ].join("\n");
}

function escapeCell(text) {
  return text.replace(/\|/g, "\\|").replace(/\s+/g, " ").slice(0, 140);
}

export function buildReport(raw, { bank, dropped, duplicates }) {
  const categories = (list, mode) =>
    countBy(list.filter((question) => question.mode === mode), (question) => question.category);
  const rawCats = (mode) => new Map(countBy(raw.filter((q) => q.mode === mode), (q) => q.category));
  const bankCats = (mode) => new Map(categories(bank, mode));
  const catRows = (mode) => {
    const before = rawCats(mode);
    const after = bankCats(mode);
    const names = [...new Set([...before.keys(), ...after.keys()])].sort(
      (a, b) => (after.get(b) ?? 0) - (after.get(a) ?? 0),
    );
    return names.map((name) => [name, String(before.get(name) ?? 0), String(after.get(name) ?? 0)]);
  };
  const reasons = countBy(dropped, (entry) =>
    entry.reason.startsWith("Near-duplicate") ? "Near-duplicate of a clearer version" : entry.reason,
  );
  const biggest = [...duplicates]
    .sort((a, b) => b.dropped.length - a.dropped.length)
    .slice(0, 15)
    .map((cluster) => [String(cluster.dropped.length + 1), escapeCell(cluster.kept.prompt)]);
  const rawCompanies = new Set(raw.map((q) => q.company).filter(Boolean)).size;
  const bankCompanies = new Set(bank.map((q) => q.company).filter(Boolean)).size;
  const added = bank.filter((question) => question.sourceCategory === "Curated");
  const rewritten = bank.filter((question) => question.originalPrompt);

  return `# Question bank audit

Generated by \`pnpm curate:questions\`. Do not edit by hand.

## Totals

${table(
    [
      ["Raw snapshot (spreadsheet)", String(raw.length)],
      ["Dropped", String(dropped.length)],
      ["Rewritten for clarity", String(rewritten.length)],
      ["Added (curated)", String(added.length)],
      ["Bank used by the app", String(bank.length)],
      ["Distinct companies (raw to bank)", `${rawCompanies} to ${bankCompanies}`],
    ],
    ["", "Count"],
  )}

## Why questions were dropped

${table(reasons.map(([reason, count]) => [reason, String(count)]), ["Reason", "Count"])}

## Product sense categories (raw to bank)

${table(catRows("ps"), ["Category", "Raw", "Bank"])}

## Analytical thinking categories (raw to bank)

${table(catRows("at"), ["Category", "Raw", "Bank"])}

Raw counts use the importer's old keyword rules. Bank counts use the stricter rules in \`scripts/curate-questions.mjs\`.

## Largest duplicate clusters

The version kept is shown. The count includes it.

${table(biggest, ["Copies", "Kept version"])}
`;
}

// ---------- Main ----------

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

async function main() {
  const raw = await readJson(RAW);
  const curation = {
    additions: await readJson(path.join(CURATION, "additions.json"), []),
    rewrites: await readJson(path.join(CURATION, "rewrites.json"), {}),
    exclusions: await readJson(path.join(CURATION, "exclusions.json"), {}),
  };
  const result = curate(raw, curation);
  await writeFile(OUTPUT, `${JSON.stringify(result.bank, null, 2)}\n`);
  await writeFile(REPORT, buildReport(raw, result));
  const ps = result.bank.filter((question) => question.mode === "ps").length;
  console.log(
    `Bank: ${result.bank.length} questions (${ps} PS, ${result.bank.length - ps} AT). Dropped ${result.dropped.length}.`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
