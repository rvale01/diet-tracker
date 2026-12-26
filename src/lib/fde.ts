// The FDE (forward deployed engineer) path on the /fde page: four stages, one a quarter, each ending in something
// to show. Ticks are stored per step id (collection `learn`), so step ids never change once published; new steps get
// new ids. Each stage can tick the 2027 goal whose title names it ("FDE … Q1").
import type { Goal, LearnStep } from './types.js';

export interface Step { id: string; title: string; detail: string; link?: string }
export interface Stage {
  n: 1 | 2 | 3 | 4; title: string; months: string; emoji: string;
  /** What exists at the end of the stage. */
  outcome: string;
  steps: Step[];
}

export const STAGES: Stage[] = [
  {
    n: 1, emoji: '🐍', months: 'Jan – Mar', title: 'Backend and Python foundations',
    outcome: 'A small typed Python API with a real database, tests and CI, deployed with logs.',
    steps: [
      { id: 'q1-python', title: 'Python the idiomatic way', detail: 'Types and dataclasses, comprehensions, generators, async/await, virtual envs and uv or pip.', link: 'https://docs.python.org/3/tutorial/' },
      { id: 'q1-api', title: 'Build a REST API with FastAPI', detail: 'Routes, Pydantic validation, errors, auth with tokens, OpenAPI docs.', link: 'https://fastapi.tiangolo.com/tutorial/' },
      { id: 'q1-sql', title: 'SQL properly, on Postgres', detail: 'Joins, group by, window functions, indexes, transactions, migrations.', link: 'https://sqlbolt.com/' },
      { id: 'q1-tests', title: 'Tests and CI', detail: 'pytest with fixtures, a test database, and a GitHub Actions run on every push.', link: 'https://docs.pytest.org/en/stable/getting-started.html' },
      { id: 'q1-ship', title: 'Containerise and deploy it', detail: 'A Dockerfile, environment secrets, logs you can search, a health check.', link: 'https://docs.docker.com/get-started/' },
      { id: 'q1-integrate', title: 'Integrate a third-party API end to end', detail: 'OAuth, webhooks, retries with backoff, rate limits, idempotency.' },
      { id: 'q1-read', title: 'Map a codebase you didn’t write in an hour', detail: 'Pick an open-source service, draw its data flow, and find where you would add a feature.' },
    ],
  },
  {
    n: 2, emoji: '🤖', months: 'Apr – Jun', title: 'Build and deploy an end-to-end LLM app',
    outcome: 'A deployed LLM app with tools, retrieval and evals, used by at least one real person.',
    steps: [
      { id: 'q2-api', title: 'LLM API basics', detail: 'Messages and system prompts, streaming, structured output, token costs.', link: 'https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview' },
      { id: 'q2-agents', title: 'Tool use and a simple agent loop', detail: 'Workflows first, agents only where they pay off; handle tool errors and loops.', link: 'https://www.anthropic.com/engineering/building-effective-agents' },
      { id: 'q2-rag', title: 'Retrieval over messy documents', detail: 'Chunking, embeddings plus keyword search, citations, “I don’t know” answers.' },
      { id: 'q2-evals', title: 'Evals that run on every change', detail: 'A set of 30+ real cases, scored automatically, with a number you watch go up.' },
      { id: 'q2-mcp', title: 'Expose a tool server over MCP', detail: 'Write an MCP server for a real system and connect it to a client.', link: 'https://modelcontextprotocol.io/' },
      { id: 'q2-ship', title: 'Ship it like production', detail: 'Auth, a cost and latency budget, tracing of each call, guardrails, a feedback button.' },
      { id: 'q2-local', title: 'Run a model locally and compare', detail: 'Same task on a local open model and an API model: quality, speed, cost, privacy.' },
    ],
  },
  {
    n: 3, emoji: '🤝', months: 'Jul – Sep', title: 'Demo it like a client project',
    outcome: 'A 10-minute demo and a solution write-up a customer could sign off.',
    steps: [
      { id: 'q3-user', title: 'Find a real user with a real workflow problem', detail: 'Interview them for 30 minutes: what they do today, what it costs, what “better” means.' },
      { id: 'q3-problem', title: 'Write the problem and success metrics first', detail: 'One page: the problem, who it’s for, how you’ll know it worked, what’s out of scope.' },
      { id: 'q3-decompose', title: 'Practise decomposition', detail: 'Break 3 vague business asks into data, workflow and software pieces, out loud, in 30 minutes each.' },
      { id: 'q3-pilot', title: 'Build the pilot on their data and constraints', detail: 'Weekly check-ins, a changelog they can read, and a list of what you learned.' },
      { id: 'q3-writeup', title: 'Write the solution document', detail: 'Context, architecture diagram, trade-offs, risks, rollout and support plan.', link: 'https://www.industrialempathy.com/posts/design-docs-at-google/' },
      { id: 'q3-demo', title: 'Record a 10-minute demo', detail: 'Problem → live product → results; rehearse the “what if it breaks?” questions.' },
      { id: 'q3-case', title: 'Publish it as a case study', detail: 'A short post or README with the before/after, for your portfolio.' },
    ],
  },
  {
    n: 4, emoji: '🎤', months: 'Oct – Dec', title: 'System design and 3 mock interviews',
    outcome: 'Ready for an FDE loop: coding, system design, a decomposition case and behavioural.',
    steps: [
      { id: 'q4-basics', title: 'System design fundamentals', detail: 'Storage choices, caching, queues, consistency, scaling reads and writes.', link: 'https://github.com/donnemartin/system-design-primer' },
      { id: 'q4-classics', title: 'Design 6 classic systems out loud', detail: '45 minutes each, timed, with a diagram: e.g. URL shortener, chat, feed, payments, rate limiter, file sync.' },
      { id: 'q4-ai', title: 'Design 2 AI systems', detail: 'A support agent for 10k users a day, and search over a million documents: cost, evals, latency, failure.' },
      { id: 'q4-stories', title: 'Eight STAR stories', detail: 'Ambiguity, a hard customer, a wrong call you fixed, shipping under pressure, leading without authority.' },
      { id: 'q4-mock1', title: 'Mock interview 1: decomposition case', detail: 'A vague customer problem, scoped into a plan in 45 minutes.', link: 'https://www.tryexponent.com/blog/forward-deployed-engineer-interview-the-definitive-2026-guide-fde' },
      { id: 'q4-mock2', title: 'Mock interview 2: system design', detail: 'With someone who will push on trade-offs.' },
      { id: 'q4-mock3', title: 'Mock interview 3: coding and a customer scenario', detail: 'Practical coding, then explaining a failure to a non-technical stakeholder.' },
      { id: 'q4-apply', title: 'Update your CV and apply', detail: 'Lead with the Q2 app and the Q3 case study; apply to 5 roles you’d actually take.' },
    ],
  },
];

export const ALL_STEPS = STAGES.flatMap((s) => s.steps.map((step) => ({ ...step, stage: s.n })));

export const stageDone = (s: Stage, learn: Record<string, LearnStep>) => s.steps.filter((x) => learn[x.id]?.done).length;

/** The stage for a date: Q1 until the end of March 2027 (and before 2027), …, Q4 from October. */
export function stageNow(today: string): Stage['n'] {
  if (today < '2027-04-01') return 1;
  if (today < '2027-07-01') return 2;
  if (today < '2027-10-01') return 3;
  return 4;
}

/** The 2027 goal for a stage, if there is one: a title with "FDE" and "Q1"…"Q4". */
export function goalForStage(n: number, goals: Goal[]): Goal | null {
  return goals.find((g) => /\bFDE\b/i.test(g.title) && new RegExp(`\\bQ${n}\\b`, 'i').test(g.title)) ?? null;
}

/** "q2-evals", "evals", "Evals that run on every change" -> the step. */
export function findStep(given: string) {
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const g = plain(given);
  if (!g) return null;
  const byId = ALL_STEPS.find((s) => s.id === given.trim().toLowerCase());
  if (byId) return byId;
  const exact = ALL_STEPS.filter((s) => plain(s.title) === g);
  if (exact.length === 1) return exact[0];
  const near = ALL_STEPS.filter((s) => plain(s.title).includes(g) || plain(s.id).includes(g));
  return near.length === 1 ? near[0] : null;
}
