import { describe, expect, it } from "vitest";
import bank from "./bank.json";
import additions from "./curation/additions.json";
import rewrites from "./curation/rewrites.json";
import exclusions from "./curation/exclusions.json";
import rawQuestions from "./questions.json";
import {
  canonicalCompany,
  classifyAt,
  classifyPs,
  curate,
  findDuplicateClusters,
  ruleExclusion,
} from "../../scripts/curate-questions.mjs";
import type { Question } from "./types";

const base = { sourceCategory: "Product Sense", sourceUrl: "https://example.com" };
const ps = (id: string, prompt: string, company?: string): Question => ({
  id,
  prompt,
  mode: "ps",
  category: "",
  ...base,
  ...(company ? { company } : {}),
});

describe("canonicalCompany", () => {
  it("merges spellings of the same company", () => {
    expect(canonicalCompany("facebook")).toBe("Meta");
    expect(canonicalCompany("META")).toBe("Meta");
    expect(canonicalCompany("Doordash")).toBe("DoorDash");
    expect(canonicalCompany("AIRBNB")).toBe("Airbnb");
    expect(canonicalCompany("  ")).toBeUndefined();
  });

  it("leaves deliberate mixed case alone", () => {
    expect(canonicalCompany("HubSpot")).toBe("HubSpot");
  });
});

describe("classification", () => {
  it("sorts product sense questions by what they ask", () => {
    expect(classifyPs("Design a toaster.")).toBe("Design a product");
    expect(classifyPs("How would you improve Google Maps?")).toBe("Improve a product");
    expect(classifyPs("Should Netflix enter live sports?")).toBe("Product strategy");
    expect(classifyPs("Build a product to compete with Google Photos")).toBe("Design a product");
  });

  it("sorts analytical questions by what they ask", () => {
    expect(classifyAt("Sign-ups dropped 10% last week. Why?")).toBe("Diagnosis");
    expect(classifyAt("An A/B test lifts clicks but hurts retention. Ship it?")).toBe("Experimentation");
    expect(classifyAt("Reels is growing but cannibalizing Feed. What do you do?")).toBe("Tradeoffs");
    expect(classifyAt("Set goals for Facebook Events")).toBe("Goal setting");
    expect(classifyAt("How would you measure success for Zoom?")).toBe("Metrics");
  });
});

describe("ruleExclusion", () => {
  it("drops non-questions, behavioral questions, and pasted interview loops", () => {
    expect(ruleExclusion(ps("a", "Behavioral"))).toMatch(/Not an interview question/);
    expect(ruleExclusion(ps("b", "10/27/2021"))).toMatch(/Not an interview question/);
    expect(ruleExclusion(ps("c", "Tell me about a time you missed a deadline"))).toMatch(/Behavioral/);
    expect(ruleExclusion(ps("d", "1. Favorite product 2. Design a bike"))).toMatch(/Several/);
  });

  it("keeps a single case that lists its own steps", () => {
    expect(
      ruleExclusion(ps("e", "You're the PM for Reels. 1. Why build it? 2. Set goals. 3. Measure success.")),
    ).toBeUndefined();
  });
});

describe("findDuplicateClusters", () => {
  it("groups rewordings of the same question", () => {
    const clusters = findDuplicateClusters([
      ps("a", "PM at Meta, design a product for group travel"),
      ps("b", "Group travel"),
      ps("c", "Design a product for gardening"),
    ]);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].map((question: Question) => question.id).sort()).toEqual(["a", "b"]);
  });

  it("keeps questions about different products apart", () => {
    expect(
      findDuplicateClusters([
        ps("a", "How would you improve Google Maps?"),
        ps("b", "How would you improve Spotify?"),
      ]),
    ).toHaveLength(0);
  });
});

describe("curate", () => {
  it("keeps the clearest version of a duplicate and applies rewrites", () => {
    const { bank: result, dropped } = curate(
      [
        ps("a", "group travel", "facebook"),
        ps("b", "You're a PM at Meta. Design a product for group travel.", "Meta"),
        ps("c", "Improve Netflix"),
      ],
      { rewrites: { c: { prompt: "You're the PM for Netflix. How would you improve it?" } } },
    );
    expect(result.map((question: Question) => question.id)).toEqual(["b", "c"]);
    expect(dropped[0].reason).toBe("Near-duplicate of b.");
    expect(result[1].originalPrompt).toBe("Improve Netflix");
    expect(result[1].category).toBe("Improve a product");
  });
});

describe("committed bank", () => {
  const questions = bank as Question[];

  it("is up to date with the raw snapshot and curation files", () => {
    const { bank: rebuilt } = curate(rawQuestions as Question[], {
      additions: additions as Question[],
      rewrites,
      exclusions,
    });
    expect(rebuilt).toEqual(questions);
  });

  it("has unique ids and no near-duplicates", () => {
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length);
    expect(findDuplicateClusters(questions)).toHaveLength(0);
  });

  it("has enough questions in every category to practice", () => {
    const counts = new Map<string, number>();
    for (const question of questions) {
      const key = `${question.mode}:${question.category}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [key, count] of counts) expect(count, key).toBeGreaterThanOrEqual(20);
  });

  it("uses one spelling per company", () => {
    const companies = [...new Set(questions.map((question) => question.company).filter(Boolean))];
    const lower = companies.map((company) => company!.toLowerCase());
    expect(new Set(lower).size).toBe(companies.length);
    expect(companies).not.toContain("Facebook");
  });
});
