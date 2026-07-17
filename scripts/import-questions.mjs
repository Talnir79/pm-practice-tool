import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE_URL =
  "https://docs.google.com/spreadsheets/d/1rz10oEeLx-eGnilahKczYPhGfCUzIEKL-xRnjoQ-SX4/edit?gid=1024620532#gid=1024620532";
const CSV_URL =
  "https://docs.google.com/spreadsheets/d/1rz10oEeLx-eGnilahKczYPhGfCUzIEKL-xRnjoQ-SX4/export?format=csv&gid=1024620532";
const HTML_URL =
  "https://docs.google.com/spreadsheets/d/1rz10oEeLx-eGnilahKczYPhGfCUzIEKL-xRnjoQ-SX4/gviz/tq?tqx=out:html&gid=1024620532";
const OUTPUT = path.resolve("src/questions/questions.json");
const TEMP_OUTPUT = path.resolve("src/questions/questions.tmp.json");

const EXPECTED_HEADERS = [
  "Timestamp",
  "Company",
  "What was the interview question?",
  "Question Type (e.g. Product, Strategy)",
];

const decodeHtml = (value) =>
  value
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, " ")
    .trim();

function parseHtmlTable(html) {
  return [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
    [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) =>
      decodeHtml(cell[1]),
    ),
  );
}

function parseCsv(csv) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index];
    const next = csv[index + 1];
    if (char === '"' && quoted && next === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(value.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }
  if (value || row.length) {
    row.push(value.trim());
    rows.push(row);
  }
  return rows;
}

function normalizeMode(sourceCategory) {
  const normalized = sourceCategory.toLowerCase().replace(/\s+/g, " ").trim();
  if (
    normalized.includes("product sense") ||
    normalized.includes("product design") ||
    ["product", "design", "sense"].includes(normalized)
  ) {
    return "ps";
  }
  if (
    normalized.includes("analytical") ||
    normalized.includes("analytics") ||
    normalized.includes("execution") ||
    normalized.includes("metric") ||
    normalized.includes("a/b testing")
  ) {
    return "at";
  }
  return undefined;
}

function normalizeCategory(mode, prompt) {
  const text = prompt.toLowerCase();
  if (mode === "ps") {
    if (/\bimprove|improvement/.test(text)) return "Improve a product";
    if (/\bdesign|\bbuild|\bcreate/.test(text)) return "Design a product";
    return "Product strategy";
  }
  if (/drop|declin|decreas|went down|root cause|diagnos/.test(text)) return "Diagnosis";
  if (/trade.?off|choose between|pros? (and|&) cons?/.test(text)) return "Tradeoffs";
  if (/a\/b|experiment|test whether/.test(text)) return "Experimentation";
  if (/\bgoal|set a target/.test(text)) return "Goal setting";
  if (/metric|measure|success|north star/.test(text)) return "Metrics";
  return "Analytical reasoning";
}

function stableId(mode, prompt) {
  const digest = createHash("sha1")
    .update(`${mode}:${prompt.toLowerCase().replace(/\s+/g, " ").trim()}`)
    .digest("hex")
    .slice(0, 12);
  return `${mode}-${digest}`;
}

async function loadRows() {
  if (process.env.QUESTION_SOURCE_FILE) {
    const content = await readFile(process.env.QUESTION_SOURCE_FILE, "utf8");
    return process.env.QUESTION_SOURCE_FILE.endsWith(".csv")
      ? parseCsv(content)
      : parseHtmlTable(content);
  }

  const csvResponse = await fetch(CSV_URL, { redirect: "follow" });
  if (csvResponse.ok) return parseCsv(await csvResponse.text());

  const htmlResponse = await fetch(HTML_URL, { redirect: "follow" });
  if (!htmlResponse.ok) {
    throw new Error(
      `Question refresh failed: CSV returned ${csvResponse.status} and HTML export returned ${htmlResponse.status}. The existing snapshot was kept.`,
    );
  }
  return parseHtmlTable(await htmlResponse.text());
}

async function main() {
  const rows = await loadRows();
  const headers = rows[0] ?? [];
  for (const header of EXPECTED_HEADERS) {
    if (!headers.includes(header)) {
      throw new Error(
        `Question refresh stopped: missing expected header "${header}". The existing snapshot was kept.`,
      );
    }
  }

  const unique = new Map();
  for (const row of rows.slice(1)) {
    const company = row[1]?.trim();
    const prompt = row[2]?.trim().replace(/\s+/g, " ");
    const sourceCategory = row[3]?.trim();
    if (!prompt || !sourceCategory) continue;
    const mode = normalizeMode(sourceCategory);
    if (!mode) continue;
    const id = stableId(mode, prompt);
    if (!unique.has(id)) {
      unique.set(id, {
        id,
        prompt,
        mode,
        category: normalizeCategory(mode, prompt),
        sourceCategory,
        ...(company ? { company } : {}),
        sourceUrl: SOURCE_URL,
      });
    }
  }

  const questions = [...unique.values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const ps = questions.filter((question) => question.mode === "ps").length;
  const at = questions.length - ps;
  if (ps < 10 || at < 10) {
    throw new Error(
      `Question refresh stopped: only ${ps} PS and ${at} AT questions were recognized. The existing snapshot was kept.`,
    );
  }

  await writeFile(TEMP_OUTPUT, `${JSON.stringify(questions, null, 2)}\n`);
  await rename(TEMP_OUTPUT, OUTPUT);
  console.log(`Imported ${questions.length} questions (${ps} PS, ${at} AT).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
