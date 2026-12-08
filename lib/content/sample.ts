import type { SiteContent } from './types'
import { DEFAULT_CV_URL } from './types'

// SAMPLE CONTENT. Every name, project and number below is a placeholder that
// shows the design. It is replaced by real content from the admin panel.
// The site shows a "sample content" notice while `is_sample` is true.

export const SAMPLE_CONTENT: SiteContent = {
  is_sample: true,
  updated_label: '2 December 2026',
  profile: {
    full_name: 'Md Adnan Hossain Mayaz',
    positioning: 'I build LLM applications that answer from evidence, and I measure whether they do.',
    open_to: 'Open to AI engineering internships and junior roles from June 2027. Based in Dhaka, open to remote.',
    currently: 'measuring how often grounded answers cite the right paragraph.',
    location: 'Dhaka, open to remote',
    email: 'name@example.com',
    reply_time: 'I reply within two working days.',
    github_url: null,
    linkedin_url: null,
    photo_url: null,
    cv_url: DEFAULT_CV_URL,
  },
  about: [
    { id: 'about.1', body: "I'm a software engineering student specialising in data science. Most of what I build sits between a model and a person who needs a straight answer from it." },
    { id: 'about.2', body: 'I started with classical machine learning and image models, then moved to language models when I saw how often they answer confidently without evidence. My recent projects are about making answers traceable to a source.' },
    { id: 'about.3', body: "I'm looking for an internship or junior role where I can work on retrieval, evaluation or agent tooling, alongside engineers who review each other's work." },
    { id: 'about.4', body: 'Outside coursework I take part in programming contests and hackathons, and I write up what failed as carefully as what worked.' },
  ],
  projects: [
    {
      slug: 'portfolio-agents',
      title: 'Portfolio agents',
      kind: 'personal',
      depth: 'case_study',
      year: 2026,
      what: 'Grounded question answering over my own writing',
      stack: ['Next.js', 'Groq', 'Postgres'],
      outcome: '**47 of 50** eval cases pass; median answer 1.8 s',
      role: 'Sole developer',
      lede: "Agents that answer questions about my work using only what I've written, and show the paragraph each answer came from.",
      summary_short: "Visitors can ask questions about my projects and get answers that point to the exact paragraph they used. When my writing doesn't cover something, the guide says so instead of guessing. It runs on a free model budget, so it's built to stay useful when that budget runs out.",
      summary_tech: "Each request gets a pre-built context snapshot under 3K tokens with stable paragraph IDs, answers in JSON, and is rejected if it cites an ID that wasn't sent. Requests pass a size cap, rule-based screening and a token budget kept in Postgres. Recorded replays cover 429s and exhausted budgets. A 50-case eval set runs before every content publish.",
      stats: [
        { label: 'Outcome', value: '47 / 50', note: 'eval cases pass' },
        { label: 'Median answer', value: '1.8 s', note: 'about 2,300 tokens' },
        { label: 'Role', value: 'Sole developer', note: '2026' },
        { label: 'Stack', value: 'Next.js, Groq, Postgres' },
      ],
      links: [],
      has_page: true,
      sections: [
        { key: 'problem', title: 'Problem', paragraphs: [
          { id: 'problem.1', body: "A portfolio makes claims a reader can't check. I wanted visitors to question my work directly and see where each answer came from." },
          { id: 'problem.2', body: 'The constraint was budget: 8K tokens a minute and 200K a day, shared by every visitor. A request bigger than the minute limit is rejected outright.' },
        ] },
        { key: 'decision', title: 'Decision', paragraphs: [
          { id: 'decision.1', body: 'I chose small, pre-built context snapshots over a vector database. With six projects, the whole corpus fits in a few thousand tokens, so retrieval would add moving parts without improving recall.' },
          { id: 'decision.2', body: 'I rejected sending everything in one prompt: it passed 8K tokens and was refused. Two tiers fixed it: a compact index for broad questions and one full case file for project questions.' },
          { id: 'decision.3', body: "Snapshots always sit first in the prompt in the same order, so repeat questions hit the provider's prefix cache." },
        ] },
        { key: 'architecture', title: 'Architecture', paragraphs: [] },
        { key: 'failure', title: 'What failed', paragraphs: [
          { id: 'failure.1', body: 'The first version sent every full case file at once and failed with HTTP 413 at 8,214 tokens. The fix was the compact index described in decision.2.' },
          { id: 'failure.2', body: "The model sometimes cited paragraph IDs that didn't exist. I now validate every citation against the snapshot and retry once before failing plainly." },
        ] },
        { key: 'result', title: 'Result', paragraphs: [
          { id: 'result.1', body: '47 of 50 eval cases pass, including all 15 that should be refused. The median answer takes 1.8 seconds and uses about 2,300 counted tokens.' },
        ] },
      ],
      diagram: {
        title: 'Request path for one guide answer',
        desc: 'A browser sends a question to a Next.js route, which checks size, screens input and checks the token budget, reads a snapshot from Postgres, calls the model on Groq, validates citations and returns the answer. An admin publish rebuilds snapshots.',
        caption: "Figure 1. One answer's path. The model never sees anything that isn't in the snapshot.",
        viewBox: '0 0 680 290',
        nodes: [
          { id: 'browser', label: 'Browser', sub: ['guide, highlights'], x: 10, y: 34, w: 130, h: 64 },
          { id: 'route', label: 'Next.js route', sub: ['cap, screen, budget,', 'validate citations'], x: 210, y: 30, w: 180, h: 72 },
          { id: 'model', label: 'Groq', sub: ['gpt-oss-120b, JSON output'], x: 460, y: 34, w: 200, h: 64 },
          { id: 'db', label: 'Postgres', sub: ['snapshots, runs,', 'budget, replays'], x: 210, y: 176, w: 180, h: 80 },
          { id: 'admin', label: 'Admin publish', sub: ['token meter'], x: 10, y: 186, w: 130, h: 64 },
        ],
        edges: [
          { d: 'M140 66 H206', label: { text: 'question', x: 148, y: 56 } },
          { d: 'M390 66 H456', label: { text: 'prompt', x: 400, y: 56 } },
          { d: 'M298 102 V172', label: { text: 'read snapshot', x: 306, y: 142 } },
          { d: 'M206 218 H140', label: { text: 'rebuild', x: 148, y: 236 } },
        ],
      },
      tour: [
        { node: 'browser', cites: [], text: 'A visitor asks a question here. The page shows what is happening and a short trace when it finishes.' },
        { node: 'route', cites: ['problem.2'], text: 'The route caps the input size, screens it, and checks the shared token budget before spending anything.' },
        { node: 'db', cites: ['decision.1', 'decision.3'], text: 'It reads one pre-built snapshot from Postgres. Snapshots sit first in the prompt so repeat questions hit the cache.' },
        { node: 'model', cites: [], text: 'The model answers in JSON with paragraph IDs. Reasoning effort is low to save tokens.' },
        { node: 'route', cites: ['failure.2'], text: 'Back in the route, every cited ID is checked against the snapshot. A bad citation triggers one retry.' },
        { node: 'admin', cites: [], text: 'When new content is published, snapshots are rebuilt and the token meter blocks anything over budget.' },
      ],
    },
    {
      slug: 'course-notes-assistant', title: 'Course notes assistant', kind: 'course', depth: 'case_study', year: 2025,
      what: 'Retrieval over lecture PDFs with page-level citations', stack: ['Python', 'FastAPI', 'pgvector'],
      outcome: 'Correct on **41 of 50** test questions, up from 29',
      role: '', lede: '', summary_short: '', summary_tech: '', stats: [], links: [], sections: [], has_page: false,
    },
    {
      slug: 'leaf-disease-classifier', title: 'Leaf disease classifier', kind: 'personal', depth: 'short', year: 2025,
      what: 'Image classifier trained on a public plant dataset', stack: ['PyTorch', 'timm'],
      outcome: '**91.4%** top-1 on a held-out set',
      role: '', lede: '', summary_short: '', summary_tech: '', stats: [], links: [], sections: [], has_page: false,
    },
    {
      slug: 'team-task-tracker', title: 'Team task tracker', kind: 'course', depth: 'short', year: 2024,
      what: 'Multi-tenant web app with row-level security', stack: ['React', 'Supabase'],
      outcome: 'Used by **3 student teams** for a semester',
      role: '', lede: '', summary_short: '', summary_tech: '', stats: [], links: [], sections: [], has_page: false,
    },
  ],
  skills: [
    { id: 'skills.1', name: 'Modelling', skills: [{ name: 'LLM evals', project_slug: 'portfolio-agents' }, { name: 'PyTorch', project_slug: null }, { name: 'scikit-learn', project_slug: null }] },
    { id: 'skills.2', name: 'Retrieval and data', skills: [{ name: 'pgvector', project_slug: null }, { name: 'Pandas', project_slug: null }, { name: 'SQL', project_slug: null }] },
    { id: 'skills.3', name: 'Backend', skills: [{ name: 'Next.js', project_slug: 'portfolio-agents' }, { name: 'FastAPI', project_slug: null }, { name: 'Supabase', project_slug: null }] },
    { id: 'skills.4', name: 'Tooling', skills: [{ name: 'Vitest', project_slug: 'portfolio-agents' }, { name: 'Playwright', project_slug: 'portfolio-agents' }, { name: 'Git', project_slug: null }] },
  ],
  education: [
    { id: 'edu.1', when: '2023 to 2027', title: 'BSc in Software Engineering', detail: 'Data science major, University name. Machine learning, data mining, algorithms, databases.' },
  ],
  experience: [
    { id: 'exp.1', when: '2025 to now', title: 'Research assistant, vision lab', detail: 'Testing detection models under poor visibility.' },
    { id: 'exp.2', when: '2025', title: 'Hackathon finalist', detail: 'Second round of a national AI hackathon.' },
    { id: 'exp.3', when: '2024', title: 'Intermediate machine learning certificate', detail: '', verify_url: null },
  ],
}
