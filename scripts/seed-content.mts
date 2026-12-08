// Writes Mayaz's real portfolio content into Supabase (replacing the sample).
// Facts come from his resume (updated 8 Dec 2026) and the code and READMEs of
// his public GitHub repos. Nothing here is invented; unknowns are left out.
// Usage: npx tsx --env-file=.env.local scripts/seed-content.mts
// Keeps the uploaded photo. Uses the server secret key (bypasses RLS).

import { createClient } from '@supabase/supabase-js'

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })

const profile = {
  id: 1,
  full_name: 'Md Adnan Hossain Mayaz',
  positioning: 'I build secure, data-driven web, backend and AI applications, from RAG assistants to desktop LLM tools.',
  open_to: 'Open to software engineering and AI roles. Graduating in December 2026. Based in Dhaka, Bangladesh, open to remote.',
  currently: 'finishing my thesis on object detection in adverse weather with synthetic data.',
  location: 'Dhaka, Bangladesh, open to remote',
  email: 'mdadnanhossainmayaz@gmail.com',
  reply_time: "Send a message and I'll get back to you by email.",
  github_url: 'https://github.com/mayazad',
  linkedin_url: 'https://www.linkedin.com/in/md-mayaz-ad/',
}

const about = [
  { key: 'about.1', body: "I'm a software engineering student at Daffodil International University in Dhaka, majoring in data science, with a CGPA of 3.76 out of 4.00. I graduate in December 2026." },
  { key: 'about.2', body: "I like building tools that people actually use: Buddy AI, a RAG assistant that answers university questions, a floating AI study notebook, an app that settles the bills in a shared student house, and Zad, the guide on this site, which answers only from what I've written." },
  { key: 'about.3', body: "For my thesis I trained YOLO to detect objects in rain, fog and other bad weather. I generated more than 250 synthetic images to extend a real dataset, reached 0.68 mAP, and used Eigen-CAM to explain what the model was looking at." },
  { key: 'about.4', body: "Outside class I'm an active member of the DIU Data Science Club, and I was on the organizing team of the 5th National Data Science Summit in 2026." },
  { key: 'about.5', body: "I'm looking for software engineering and AI roles where I can bring Python, JavaScript, FastAPI and data analysis to products that need to be secure and scale." },
]

type Para = { key: string; section: string; body: string }
type P = {
  slug: string; title: string; kind: string; depth: 'case_study' | 'short'; year: number; what: string; stack: string[]; outcome: string
  role: string; lede: string; summary_short: string; summary_tech: string; stats: { label: string; value: string; note?: string }[]
  links: { label: string; href: string }[]; has_page: boolean; paragraphs: Para[]; diagram?: unknown; tour?: unknown
}

// Only the repos pinned on github.com/mayazad, in his pinned order.
const projects: P[] = [
  {
    slug: 'campus-buddy', title: 'Campus Buddy', kind: 'personal', depth: 'short', year: 2026,
    what: 'An AI campus companion whose RAG assistant answers academic and admission questions', stack: ['Laravel', 'Groq', 'Pinecone', 'Tesseract OCR'],
    outcome: 'Live on **Render**: a RAG assistant over university data and study notes',
    role: '', lede: 'An AI campus companion for students, alumni and visitors, starting with Daffodil International University. Live on Render.',
    summary_short: 'Campus Buddy brings university life into one place. Its assistant, Buddy AI, answers academic and admission questions from university data and study materials, and can search and summarize your notes.',
    summary_tech: 'A Laravel app with a retrieval-augmented (RAG) assistant on the Groq API. PDFs and scanned notes go through a Tesseract OCR ingestion pipeline and are stored as vector embeddings in Pinecone for search and summarization.',
    stats: [{ label: 'Status', value: 'Live' }, { label: 'AI', value: 'RAG', note: 'Groq and Pinecone' }, { label: 'Hosting', value: 'Render' }],
    links: [{ label: 'Live site', href: 'https://campus-buddy-3r5i.onrender.com/' }, { label: 'Source', href: 'https://github.com/mayazad/campus-buddy' }], has_page: true,
    paragraphs: [
      { key: 'problem.1', section: 'problem', body: 'Students juggle routines, deadlines, notes and career contacts across many places, newcomers have questions nobody answers quickly, and alumni are hard to reach.' },
      { key: 'decision.1', section: 'decision', body: 'Buddy AI is a RAG chat assistant: it answers academic and admission questions by retrieving from university data and study materials instead of relying on what the model remembers.' },
      { key: 'decision.2', section: 'decision', body: 'An ingestion pipeline turns PDFs and scanned notes into text with Tesseract OCR, then stores them as vector embeddings in Pinecone so they can be searched and summarized.' },
      { key: 'decision.3', section: 'decision', body: 'Around the assistant, the app has sign-up and login, a student dashboard and a question bank, built with Laravel, Blade and Tailwind.' },
      { key: 'result.1', section: 'result', body: 'Campus Buddy is deployed live on Render, where Buddy AI serves university queries.' },
    ],
  },
  {
    slug: 'floatbook', title: 'FloatBook', kind: 'personal', depth: 'short', year: 2026,
    what: 'An always-on-top AI notebook for studying that collapses to a small orb, for macOS and Windows', stack: ['Electron', 'Groq', 'Express', 'JavaScript'],
    outcome: 'Free download for **macOS** and **Windows**',
    role: '', lede: 'An always-on-top AI notebook for macOS and Windows that shrinks to a small orb and opens when you need it.',
    summary_short: 'FloatBook keeps notes and an AI tutor one click away while studying. It can explain a highlighted word, summarise a screenshot and autocomplete notes.',
    summary_tech: 'An Electron app with separate main, preload and renderer processes. It calls the Groq API with fetch, using gpt-oss-120b for text and a Qwen vision model for screenshots. Two API keys rotate automatically when one hits a rate limit (HTTP 429).',
    stats: [{ label: 'Platforms', value: 'macOS, Windows', note: 'Apple Silicon, Intel and 64-bit Windows' }, { label: 'Text model', value: 'gpt-oss-120b' }, { label: 'Price', value: 'Free' }],
    links: [{ label: 'Download', href: 'https://mayazad.github.io/floatBOOK/' }, { label: 'Source', href: 'https://github.com/mayazad/floatBOOK' }], has_page: true,
    paragraphs: [
      { key: 'problem.1', section: 'problem', body: 'Switching between a notes app, a browser and an AI chat breaks focus while studying. FloatBook stays on top of other windows and collapses to an orb when it is not needed.' },
      { key: 'decision.1', section: 'decision', body: 'Notes are used as context for the AI chat, so answers relate to what is being studied. Slash commands, #tags and chat memory for each session keep it quick to use.' },
      { key: 'decision.2', section: 'decision', body: 'Highlighting a word asks the AI to explain it, a screenshot can be summarised by a vision model, and AI suggestions are accepted with Tab.' },
      { key: 'decision.3', section: 'decision', body: 'To stay usable on free API limits, the app rotates between two Groq keys when one returns HTTP 429.' },
      { key: 'decision.4', section: 'decision', body: 'The released app does not use a proxy yet: it calls Groq directly from its main process. To move secret API keys out of the desktop app, I have built an Express proxy, deployed on Vercel, that makes the AI calls on the app\'s behalf using the Gemini API; switching the app over to it is the next step.' },
      { key: 'result.1', section: 'result', body: 'FloatBook is free to download from its own site, with builds for Apple Silicon and Intel Macs (macOS 11 or later) and 64-bit Windows 10 or later. No account is needed.' },
      { key: 'architecture.1', section: 'architecture', body: 'The renderer (the notebook and orb) talks to the main process only through a preload context bridge, and the main process makes the calls to the Groq API.' },
    ],
    diagram: {
      title: "FloatBook's process structure",
      desc: 'The renderer window sends requests through a preload context bridge to the Electron main process, which calls the Groq API: gpt-oss-120b for text and a vision model for screenshots. The main process switches API keys when one is rate limited.',
      caption: 'Figure 1. How a question from the notebook reaches the model.',
      viewBox: '0 0 680 290',
      nodes: [
        { id: 'renderer', label: 'Renderer', sub: ['notebook, orb, chat'], x: 10, y: 34, w: 140, h: 64 },
        { id: 'preload', label: 'Preload bridge', sub: ['context bridge'], x: 210, y: 34, w: 170, h: 64 },
        { id: 'main', label: 'Main process', sub: ['window, API calls,', 'key rotation on 429'], x: 210, y: 176, w: 170, h: 80 },
        { id: 'groq', label: 'Groq API', sub: ['gpt-oss-120b (text)', 'vision model'], x: 460, y: 176, w: 200, h: 80 },
      ],
      edges: [
        { d: 'M150 66 H206', label: { text: 'request', x: 156, y: 56 } },
        { d: 'M295 98 V172', label: { text: 'IPC', x: 303, y: 140 } },
        { d: 'M380 216 H456', label: { text: 'fetch', x: 400, y: 206 } },
      ],
    },
    tour: [
      { node: 'renderer', cites: ['problem.1'], text: 'You write notes in a window that stays on top, or collapse it to a small orb.' },
      { node: 'preload', cites: ['architecture.1'], text: 'The window can only reach the rest of the app through a preload context bridge.' },
      { node: 'main', cites: ['decision.3'], text: 'The main process makes the API calls, and switches to the second key when one is rate limited.' },
      { node: 'groq', cites: ['decision.2'], text: 'gpt-oss-120b answers text questions; a vision model reads screenshots.' },
    ],
  },
  {
    slug: 'adverse-weather-detection', title: 'Object detection in adverse weather', kind: 'research', depth: 'case_study', year: 2026,
    what: 'Undergraduate thesis: YOLO object detection in bad weather, trained with synthetic data', stack: ['PyTorch', 'YOLO', 'Roboflow', 'Eigen-CAM'],
    outcome: '**0.68 mAP** on real and synthetic data, with better detection of occluded objects',
    role: 'Undergraduate thesis', lede: 'My undergraduate thesis: teaching a YOLO detector to see in rain, fog and other adverse weather by extending a real dataset with synthetic images.',
    summary_short: 'Detectors trained on clear-weather images miss things in bad weather. I extended the real DAWN dataset with more than 250 synthetic adverse-weather images, trained YOLO on both, and reached 0.68 mAP.',
    summary_tech: 'Synthetic images were generated with Gemini and annotated in Roboflow, then combined with the real DAWN dataset to train a YOLO model in PyTorch. Results were measured with mAP, and Eigen-CAM heatmaps show which parts of each image drove the detections.',
    stats: [{ label: 'mAP', value: '0.68', note: 'real and synthetic data' }, { label: 'Synthetic images', value: '250+', note: 'Gemini-generated, annotated in Roboflow' }, { label: 'Real data', value: 'DAWN' }],
    links: [], has_page: true,
    paragraphs: [
      { key: 'problem.1', section: 'problem', body: 'Rain, fog and other adverse weather hide and blur objects, and real labelled images of those conditions are limited, so detectors trained mostly on clear-weather images struggle when it matters.' },
      { key: 'decision.1', section: 'decision', body: 'To get more training data than the real DAWN dataset offers, I generated more than 250 synthetic adverse-weather images with Gemini and annotated them in Roboflow.' },
      { key: 'decision.2', section: 'decision', body: 'I trained YOLO on the real and synthetic images combined, so the model sees a wider range of weather and occlusion than the real set alone provides.' },
      { key: 'architecture.1', section: 'architecture', body: 'The pipeline: real DAWN images and annotated synthetic images feed one YOLO training run in PyTorch; the trained model is then evaluated with mAP and inspected with Eigen-CAM.' },
      { key: 'result.1', section: 'result', body: 'The model reached 0.68 mAP on combined real and synthetic data, with better detection of occluded objects.' },
      { key: 'result.2', section: 'result', body: 'I used Eigen-CAM to explain the model\'s decisions, showing which parts of each image it relied on for a detection.' },
    ],
    diagram: {
      title: 'Thesis training pipeline',
      desc: 'Real adverse-weather images from the DAWN dataset and 250+ synthetic images generated with Gemini and annotated in Roboflow are combined to train a YOLO model in PyTorch, which is evaluated with mAP and explained with Eigen-CAM.',
      caption: 'Figure 1. From real and synthetic images to an explained detector.',
      viewBox: '0 0 680 290',
      nodes: [
        { id: 'real', label: 'DAWN dataset', sub: ['real adverse-weather', 'photos'], x: 10, y: 20, w: 160, h: 70 },
        { id: 'synth', label: 'Synthetic images', sub: ['250+ made with Gemini'], x: 10, y: 196, w: 160, h: 64 },
        { id: 'roboflow', label: 'Roboflow', sub: ['annotation'], x: 230, y: 104, w: 150, h: 64 },
        { id: 'train', label: 'YOLO training', sub: ['PyTorch', 'real + synthetic'], x: 450, y: 98, w: 200, h: 76 },
        { id: 'eval', label: 'Evaluation', sub: ['0.68 mAP', 'Eigen-CAM heatmaps'], x: 450, y: 206, w: 200, h: 76 },
      ],
      edges: [
        { d: 'M170 55 H550 V94', label: { text: 'real', x: 300, y: 47 } },
        { d: 'M170 228 H305 V172', label: { text: 'label', x: 216, y: 220 } },
        { d: 'M380 136 H446', label: { text: 'train', x: 394, y: 128 } },
        { d: 'M550 174 V202', label: { text: 'test', x: 558, y: 192 } },
      ],
    },
    tour: [
      { node: 'real', cites: ['problem.1'], text: 'It starts with DAWN, a real dataset of photos taken in bad weather.' },
      { node: 'synth', cites: ['decision.1'], text: 'Real data is limited, so I generated more than 250 synthetic adverse-weather images with Gemini.' },
      { node: 'roboflow', cites: ['decision.1'], text: 'Each synthetic image was annotated in Roboflow so it could be used for training.' },
      { node: 'train', cites: ['decision.2'], text: 'YOLO was trained in PyTorch on the real and synthetic images together.' },
      { node: 'eval', cites: ['result.1', 'result.2'], text: 'The result: 0.68 mAP, better detection of occluded objects, and Eigen-CAM heatmaps that show what the model looked at.' },
    ],
  },
  {
    slug: 'super-meal', title: 'Super Meal', kind: 'personal', depth: 'short', year: 2026,
    what: 'Meal costs, utility bills and monthly balances for a shared student house', stack: ['Next.js', 'Supabase', 'TypeScript'],
    outcome: 'Live; monthly summaries export to **PNG** and **.xlsx**',
    role: 'Designed and built solo', lede: 'An app for running a shared student house: meal costs, utility bills and monthly balances in one place.',
    summary_short: 'Members log groceries and meals, pay utilities and see who owes what each month. Each month has a read-only public summary that can be exported.',
    summary_tech: 'Next.js 16 and TypeScript on Supabase, with row-level security on every table, Auth and Realtime. Recharts for charts, PNG export with html-to-image and a four-tab .xlsx export.',
    stats: [{ label: 'Status', value: 'Live' }, { label: 'Exports', value: 'PNG, .xlsx' }, { label: 'Role', value: 'Solo' }],
    links: [{ label: 'Live site', href: 'https://super-meal-lite.vercel.app' }, { label: 'Source', href: 'https://github.com/mayazad/super-meal' }], has_page: true,
    paragraphs: [
      { key: 'problem.1', section: 'problem', body: 'Splitting meal and utility costs in a shared house usually happens in a notebook or a spreadsheet, and small mistakes cause arguments.' },
      { key: 'decision.1', section: 'decision', body: 'A grocery purchase automatically creates a meal deposit for whoever paid, so the ledger cannot drift from what was actually spent.' },
      { key: 'decision.2', section: 'decision', body: 'The daily meal ledger uses upserts and Supabase Realtime, and the utility grid updates optimistically and rolls back if a save fails.' },
      { key: 'decision.3', section: 'decision', body: 'Months can be locked once settled, and a 12-month overview shows how costs change.' },
    ],
  },
  {
    slug: 'pomodoro-timer', title: 'Pomodoro Timer', kind: 'personal', depth: 'short', year: 2025,
    what: 'A desktop Pomodoro timer with progress tracking and weekly charts', stack: ['Python', 'Tkinter', 'Matplotlib'],
    outcome: 'Daily progress in **CSV**, weekly charts in Matplotlib',
    role: 'Solo', lede: 'A Pomodoro timer for the desktop, built with Python and Tkinter, that keeps a record of focused time.',
    summary_short: 'Name each focus session, track daily progress, and see the week in a chart. It has a dark mode and plays a sound when a session ends.',
    summary_tech: 'Python 3.9+ with Tkinter for the interface, sessions logged to CSV, and weekly charts drawn with Matplotlib.',
    stats: [{ label: 'Language', value: 'Python' }, { label: 'Data', value: 'CSV log' }],
    links: [{ label: 'Source', href: 'https://github.com/mayazad/pomodoro-python-ad' }], has_page: true,
    paragraphs: [
      { key: 'problem.1', section: 'problem', body: 'A timer alone does not show whether focus time is adding up. I wanted one that keeps a record and shows the week at a glance.' },
      { key: 'decision.1', section: 'decision', body: 'Every session can be named and is logged to a CSV file, which keeps the data simple to read or analyse elsewhere.' },
      { key: 'decision.2', section: 'decision', body: 'Weekly charts are drawn with Matplotlib from the same log, and a dark mode toggle makes it comfortable at night.' },
    ],
  },
  {
    slug: 'adnans-blog', title: "Adnan's Blog", kind: 'personal', depth: 'short', year: 2026,
    what: 'A personal blog platform with a rich-text editor, comments and moderation', stack: ['Next.js', 'Supabase', 'Tiptap'],
    outcome: 'Live; comments and reactions with admin moderation',
    role: '', lede: 'A personal blog platform with a rich-text editor, comments, reactions and an admin area for moderation.',
    summary_short: 'Posts are written in a rich-text editor and read with a progress bar and table of contents. Readers can comment and react, and comments are moderated.',
    summary_tech: 'Next.js 16 with Server Actions and server-side rendering, Supabase with row-level security, the Tiptap editor and CSS Modules.',
    stats: [{ label: 'Status', value: 'Live' }, { label: 'Editor', value: 'Tiptap' }],
    links: [{ label: 'Live site', href: 'https://adnans-blog.vercel.app' }, { label: 'Source', href: 'https://github.com/mayazad/adnans-blog' }], has_page: true,
    paragraphs: [
      { key: 'problem.1', section: 'problem', body: 'I wanted a place to publish my own writing that I control, with the reading and moderation features of a larger platform.' },
      { key: 'decision.1', section: 'decision', body: 'Posts are written in Tiptap, a rich-text editor, and pages are rendered on the server with Next.js Server Actions for changes.' },
      { key: 'decision.2', section: 'decision', body: 'Readers can comment and react; an admin area moderates comments, and Supabase row-level security protects the data.' },
      { key: 'decision.3', section: 'decision', body: 'Long posts get a reading progress bar and a table of contents.' },
    ],
  },
]

const skills = [
  { key: 'skills.1', name: 'AI and machine learning', skills: [
    { name: 'LLMs and RAG', project_slug: 'campus-buddy' }, { name: 'PyTorch', project_slug: 'adverse-weather-detection' }, { name: 'YOLO', project_slug: 'adverse-weather-detection' },
    { name: 'TensorFlow', project_slug: null }, { name: 'scikit-learn', project_slug: null }, { name: 'LangChain', project_slug: null }, { name: 'LangGraph', project_slug: null },
    { name: 'Roboflow', project_slug: 'adverse-weather-detection' }, { name: 'pandas', project_slug: null }, { name: 'Matplotlib', project_slug: 'pomodoro-timer' } ] },
  { key: 'skills.2', name: 'Backend and data', skills: [
    { name: 'FastAPI', project_slug: null }, { name: 'REST APIs', project_slug: null }, { name: 'Express', project_slug: 'floatbook' }, { name: 'Laravel', project_slug: 'campus-buddy' },
    { name: 'Pinecone (vector DB)', project_slug: 'campus-buddy' }, { name: 'Supabase and Postgres', project_slug: 'super-meal' }, { name: 'SQL', project_slug: null } ] },
  { key: 'skills.3', name: 'Frontend and apps', skills: [
    { name: 'Next.js', project_slug: 'super-meal' }, { name: 'React', project_slug: 'adnans-blog' }, { name: 'Tailwind CSS', project_slug: 'campus-buddy' }, { name: 'Electron', project_slug: 'floatbook' } ] },
  { key: 'skills.4', name: 'Programming languages', skills: [
    { name: 'Python', project_slug: 'adverse-weather-detection' }, { name: 'JavaScript', project_slug: 'floatbook' }, { name: 'TypeScript', project_slug: 'super-meal' }, { name: 'PHP', project_slug: 'campus-buddy' }, { name: 'Java', project_slug: null }, { name: 'C and C++', project_slug: null } ] },
  { key: 'skills.5', name: 'Tools and spoken languages', skills: [
    { name: 'Git', project_slug: null }, { name: 'Bangla (native)', project_slug: null }, { name: 'English (professional)', project_slug: null } ] },
]

const education = [
  { key: 'edu.1', when_label: '2023 to Dec 2026 (expected)', title: 'BSc in Software Engineering, data science major', detail: 'Daffodil International University, Dhaka. CGPA 3.76 of 4.00. Coursework includes data structures and algorithms, object-oriented programming, database systems, software requirements and design, software testing and QA, web engineering, computer networks, artificial intelligence, machine learning, data mining and deep learning.', verify_url: '' },
  { key: 'edu.2', when_label: '2018 to 2020', title: 'Higher Secondary Certificate, Science', detail: 'Govt. Rajendra College, Faridpur. GPA 5.00 of 5.00.', verify_url: '' },
]
const experience = [
  { key: 'exp.1', when_label: '2026', title: 'Undergraduate thesis: object detection in adverse weather', detail: 'Extended the real DAWN dataset with 250+ synthetic images and trained YOLO to 0.68 mAP, with Eigen-CAM explanations.', verify_url: '' },
  { key: 'exp.2', when_label: 'Jul 2026', title: 'Organizing team, 5th National Data Science Summit', detail: 'DIU Data Science Lab. Helped run a national summit on "AI in Entrepreneurship": event planning, participant and guest coordination, and on-day operations. Awarded a Certificate of Appreciation by the Head of the Department of Software Engineering.', verify_url: 'https://drive.google.com/file/d/1Qap1SBdhDY4crV5GzUZsogqZZdWLvFjJ/view?usp=sharing' },
  { key: 'exp.3', when_label: '2026', title: 'Finalist, DIU AI Project Competition', detail: 'Reached the final round.', verify_url: '' },
  { key: 'exp.4', when_label: '2025', title: 'Solvio AI Hackathon, round 2', detail: 'Qualified for the second round.', verify_url: '' },
  { key: 'exp.5', when_label: '2024 to present', title: 'Active member, DIU Data Science Club and Data Science Lab', detail: 'Department of Software Engineering. Data science and AI workshops, seminars and tech sessions, and volunteering at club events.', verify_url: '' },
  { key: 'exp.6', when_label: '2023', title: 'ICPC programming contest', detail: 'Participant.', verify_url: '' },
  { key: 'exp.7', when_label: 'Certificate', title: 'Data Science and Machine Learning with Python (Ostad)', detail: '', verify_url: 'https://ostad.app/share/certificate/c36207-md-adnan-hossain-mayaz' },
  { key: 'exp.8', when_label: 'Certificate', title: 'Intro to Deep Learning (Kaggle)', detail: '', verify_url: 'https://www.kaggle.com/learn/certification/mayazad/intro-to-deep-learning' },
  { key: 'exp.9', when_label: 'Certificate', title: 'Intermediate Machine Learning (Kaggle)', detail: '', verify_url: '' },
]

async function must<T>(label: string, p: PromiseLike<{ error: { message: string } | null; data?: T | null }>) {
  const r = await p
  if (r.error) throw new Error(`${label}: ${r.error.message}`)
  return r.data as T
}

const existing = await must<{ photo_url: string | null } | null>('read profile', sb.from('profile').select('photo_url').eq('id', 1).maybeSingle())
await must('profile', sb.from('profile').upsert({ ...profile, photo_url: existing?.photo_url ?? null, updated_at: new Date().toISOString() }))
// The replace_* functions check is_admin(), which the secret key is not; write the tables directly.
await must('about delete', sb.from('about_paragraphs').delete().neq('key', ''))
await must('about insert', sb.from('about_paragraphs').insert(about.map((a, i) => ({ ...a, position: i }))))
await must('projects delete', sb.from('projects').delete().neq('slug', ''))
for (const [i, p] of projects.entries()) {
  const { paragraphs, ...row } = p
  const inserted = await must<{ id: string }>('project ' + p.slug, sb.from('projects').insert({ ...row, diagram: row.diagram ?? null, tour: row.tour ?? null, published: true, position: i }).select('id').single())
  await must('paragraphs ' + p.slug, sb.from('project_paragraphs').insert(paragraphs.map((x, j) => ({ ...x, project_id: inserted.id, position: j }))))
}
await must('skills delete', sb.from('skill_groups').delete().neq('key', ''))
await must('skills insert', sb.from('skill_groups').insert(skills.map((g, i) => ({ ...g, position: i }))))
await must('timeline delete', sb.from('timeline_entries').delete().neq('key', ''))
await must('timeline insert', sb.from('timeline_entries').insert([
  ...education.map((e, i) => ({ ...e, kind: 'education', verify_url: e.verify_url || null, position: i })),
  ...experience.map((e, i) => ({ ...e, kind: 'experience', verify_url: e.verify_url || null, position: i })),
]))
await must('meta', sb.from('content_meta').update({ show_sample_notice: false, updated_at: new Date().toISOString() }).eq('id', 1))
// Old cached guide answers were for the sample content.
await sb.from('guide_answers').delete().neq('key', '')
console.log(`Done: profile, ${about.length} about paragraphs, ${projects.length} projects, ${skills.length} skill groups, ${education.length + experience.length} timeline entries. Photo kept: ${Boolean(existing?.photo_url)}`)
