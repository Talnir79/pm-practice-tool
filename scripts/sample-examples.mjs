// Asks a running copy of the app for Example mode answers to a fixed set of
// questions (one per category) and saves each as Markdown, ready to grade
// against the pass/fail tables in docs/question-bank.md.
//
// Usage: start the app with `pnpm dev` (GEMINI_API_KEY set), then run
//   node scripts/sample-examples.mjs [baseUrl]
// Each question uses one Gemini request.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs/example-samples");
const BASE_URL = process.argv[2] ?? "http://localhost:3000";

const SAMPLES = [
  { mode: "ps", category: "Design a product", question: "Design a product that helps people reduce food waste at home." },
  { mode: "ps", category: "Improve a product", question: "How would you improve Spotify for people who listen mostly to podcasts?" },
  { mode: "ps", category: "Product strategy", question: "Netflix is considering live sports. Should it go all in? Make a recommendation." },
  { mode: "at", category: "Goal setting", question: "You are a Meta PM for AI chat. How would you define success and set goals for it?" },
  { mode: "at", category: "Metrics", question: "How would you measure whether an AI coding assistant actually makes engineers more productive?" },
  { mode: "at", category: "Diagnosis", question: "Checkout conversion on an e-commerce site dropped 5% overnight. Walk through your diagnosis." },
  { mode: "at", category: "Experimentation", question: "An A/B test of a new onboarding flow lifts sign-ups 6% but lowers week-four retention 2%. Do you ship it?" },
  { mode: "at", category: "Tradeoffs", question: "An AI feature delights power users but costs ten times more per query than your current product. How do you decide whether to keep it?" },
];

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function toMarkdown(sample, sections) {
  const body = sections
    .map(
      (section, index) => `## ${index + 1}. ${section.title}

**Conclusion:** ${section.conclusion}

${section.sectionAnswer}

- Assumptions: ${section.assumptions.join("; ")}
- Decision criteria: ${section.decisionCriteria.join("; ")}
- Tradeoffs: ${section.tradeoffs.join("; ")}
`,
    )
    .join("\n");
  return `# ${sample.question}

Mode: ${sample.mode}. Category: ${sample.category}. Generated ${new Date().toISOString()}.

${body}
## Grade

Grade against the ${sample.mode === "ps" ? "product sense" : sample.category === "Diagnosis" ? "diagnosis" : "goals and metrics"} table in docs/question-bank.md.
`;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  for (const sample of SAMPLES) {
    const response = await fetch(`${BASE_URL}/api/example`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "generate", mode: sample.mode, question: sample.question }),
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error(`${sample.category}: ${json.error ?? response.status}`);
      if (response.status === 429) break;
      continue;
    }
    const file = path.join(OUT, `${sample.mode}-${slug(sample.category)}.md`);
    await writeFile(file, toMarkdown(sample, json.data.sections));
    console.log(`Saved ${path.relative(ROOT, file)} (provider: ${json.providerMode})`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
