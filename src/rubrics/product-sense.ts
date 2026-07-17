import type { InterviewRubric } from "./types";

export const PS_RUBRIC: InterviewRubric = {
  mode: "ps",
  label: "Product Sense",
  sources: [
    {
      label: "Ben Erez Product Sense framework",
      url: "https://docs.google.com/spreadsheets/d/1-jdZAVtLuk8dUnf9peUKlNkguSOuAk5VdMPTmgr9Kns/edit?gid=0#gid=0",
    },
    {
      label: "Lenny / Ben Erez Product Sense guide",
      url: "https://www.lennysnewsletter.com/p/the-definitive-guide-to-mastering",
    },
  ],
  dimensions: [
    {
      id: "communication",
      label: "Structure & waypointing",
      description: "Owns a clear, easy-to-follow interview structure.",
      signals: ["Thinking pauses", "Section signposts", "Concise check-ins"],
    },
    {
      id: "assumptions",
      label: "Assumptions & game plan",
      description: "Sets useful scope without prematurely narrowing the solution.",
      signals: ["Role and context", "Geography", "Platform constraints", "Game plan"],
    },
    {
      id: "motivation",
      label: "Product motivation",
      description: "Connects user value, company strategy, and a guiding mission.",
      signals: ["Human need", "Strategic context", "Mission statement"],
    },
    {
      id: "segmentation",
      label: "Segmentation",
      description: "Surveys the ecosystem and prioritizes a distinct behavioral segment.",
      signals: ["Ecosystem players", "Mutually exclusive segments", "Priority rationale", "Persona"],
    },
    {
      id: "problem",
      label: "Prioritized user problem",
      description: "Finds specific obstacles and prioritizes one by frequency and severity.",
      signals: ["Journey context", "People problems", "Frequency", "Severity", "Mission link"],
    },
    {
      id: "solution",
      label: "Solution prioritization",
      description: "Creates distinct solutions and makes a reasoned impact-effort choice.",
      signals: ["Distinct ideas", "Impact", "Effort", "Problem fit"],
    },
    {
      id: "v1",
      label: "Practical v1",
      description: "Scopes a feasible first release with distribution, risks, and tradeoffs.",
      signals: ["Concrete experience", "De-scoping", "Go-to-market", "Risks", "Mitigations"],
    },
  ],
};
