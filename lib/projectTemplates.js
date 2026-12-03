export const PROJECT_TEMPLATES = [
  {
    id: "default",
    name: "Standard 3-Phase Board",
    description: "Classic Planning, Execution, and Review workflow.",
    phases: ["Phase 1: Planning", "Phase 2: Execution", "Phase 3: Review"],
    starterTasks: [],
  },
  {
    id: "software-sprint",
    name: "Software Sprint",
    description: "Agile engineering board with Backlog, In Progress, QA, and Done.",
    phases: ["Backlog", "In Progress", "Code Review & QA", "Completed"],
    starterTasks: [
      {
        title: "Define sprint scope & API contracts",
        status: "Backlog",
        priority: "HIGH",
      },
      {
        title: "Set up CI/CD & staging environment checks",
        status: "Backlog",
        priority: "MEDIUM",
      },
    ],
  },
  {
    id: "hackathon",
    name: "Hackathon Build",
    description: "Fast 48-hour build flow from Ideation to Demo Pitch.",
    phases: ["Ideation & Design", "Core Build", "Integration & Polish", "Demo Ready"],
    starterTasks: [
      {
        title: "Finalize problem statement & architecture",
        status: "Ideation & Design",
        priority: "HIGH",
      },
      {
        title: "Build end-to-end working prototype",
        status: "Core Build",
        priority: "HIGH",
      },
      {
        title: "Record demo walkthrough & prepare pitch deck",
        status: "Demo Ready",
        priority: "MEDIUM",
      },
    ],
  },
  {
    id: "research-launch",
    name: "Research & Publication",
    description: "Structured workflow for literature review, experiments, and submission.",
    phases: ["Literature Review", "Experiments & Data", "Drafting & Revision", "Submitted"],
    starterTasks: [
      {
        title: "Collect baseline papers & datasets",
        status: "Literature Review",
        priority: "HIGH",
      },
      {
        title: "Run evaluation metrics & ablation tables",
        status: "Experiments & Data",
        priority: "HIGH",
      },
    ],
  },
];

export function getTemplateById(templateId) {
  return (
    PROJECT_TEMPLATES.find((t) => t.id === templateId) || PROJECT_TEMPLATES[0]
  );
}