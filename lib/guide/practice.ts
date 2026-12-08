import type { GuideReply, GuideRequest } from './types'

// PRACTICE MODE. Keyword-matched answers over the sample content, used until
// the Groq key is connected (phase 5). The UI labels these as practice answers.
// Replaced by the real grounded agent; kept for offline development and tests.

const t = (s: string, tokens: string) => ['practice mode', s + ' s', tokens + ' tokens']

function reply(partial: Partial<GuideReply>): GuideReply {
  return { status: 'answered', blocks: [], actions: [], trace: [], mode: 'practice', ...partial }
}

export function practiceAnswer({ q, page }: GuideRequest): GuideReply {
  const s = q.toLowerCase()
  const onCase = page === 'case'

  if (/\b(salary|age|old|religion|phone|married|address|girlfriend|boyfriend|wife|husband|pay)\b/.test(s))
    return reply({
      status: 'declined',
      blocks: [{ text: "That's not something Mayaz has published, so I can't answer it. You can ask him directly.", cites: [] }],
      actions: [{ label: 'Go to contact', kind: 'section', target: 'contact', primary: true }],
      trace: t('0.9', '1,410'),
    })

  if (/walk|diagram|architecture|tour/.test(s)) {
    if (onCase) return reply({ status: 'tour' })
    return reply({
      blocks: [{ text: 'The diagram tour is on the Portfolio agents case study. Want me to take you there?', cites: [] }],
      actions: [{ label: 'Open the case study', kind: 'href', target: '/work/portfolio-agents', primary: true }],
      trace: t('0.8', '1,390'),
    })
  }

  if (onCase) {
    if (/vector|database|retrieval|rag/.test(s))
      return reply({
        blocks: [
          { text: 'With six projects, the whole corpus fits in a few thousand tokens, so a vector database would add moving parts without improving recall.', cites: ['decision.1'] },
          { text: 'Instead a compact index handles broad questions and one full case file handles project questions, which keeps every request under the 8K limit.', cites: ['decision.2', 'problem.2'] },
        ],
        trace: t('1.8', '2,310'),
      })
    if (/fail|wrong|mistake|bug/.test(s))
      return reply({
        blocks: [
          { text: 'The first version sent every full case file at once and was rejected with HTTP 413 at 8,214 tokens.', cites: ['failure.1'] },
          { text: "The model also cited paragraphs that didn't exist, so every citation is now checked, with one retry.", cites: ['failure.2'] },
        ],
        trace: t('1.7', '2,280'),
      })
    if (/measure|result|eval|pass|fast|latency/.test(s))
      return reply({
        blocks: [{ text: '47 of 50 eval cases pass, including all 15 that should be refused. The median answer takes 1.8 seconds and uses about 2,300 tokens.', cites: ['result.1'] }],
        trace: t('1.5', '2,190'),
      })
    if (/\b(cost|costs|price|hosting|team|users)\b/.test(s))
      return reply({ status: 'not_documented', blocks: [{ text: "That isn't documented in this case study, so I won't guess.", cites: [] }], trace: t('1.1', '2,060') })
    if (/problem|why|what does|about this|solve/.test(s))
      return reply({
        blocks: [{ text: "A portfolio makes claims a reader can't check, so Mayaz built agents that answer from his writing and show the source paragraph.", cites: ['problem.1'] }],
        trace: t('1.4', '2,150'),
      })
  }

  if (/best project|first|start with|strongest|look at/.test(s))
    return reply({
      blocks: [{ text: "Start with Portfolio agents. It's a full case study, and it's the system I run on.", cites: ['work.portfolio-agents'] }],
      actions: [{ label: 'Open the case study', kind: 'href', target: '/work/portfolio-agents', primary: true }],
      trace: t('1.3', '1,620'),
    })
  if (/llm|built|build|projects?|work/.test(s))
    return reply({
      blocks: [{ text: 'He builds LLM applications that answer from evidence: grounded question answering over his own writing, and retrieval over lecture PDFs with page citations.', cites: ['work.portfolio-agents', 'work.course-notes-assistant'] }],
      actions: [{ label: 'See all work', kind: 'section', target: 'work' }],
      trace: t('1.6', '1,780'),
    })
  if (/language model|why did|move|switch/.test(s))
    return reply({
      blocks: [{ text: 'He started with classical machine learning and image models, and moved to language models after seeing how often they answer confidently without evidence.', cites: ['about.2'] }],
      trace: t('1.5', '1,640'),
    })
  if (/role|looking|job|intern|want|open to|hire|available/.test(s))
    return reply({
      blocks: [
        { text: "An internship or junior role on retrieval, evaluation or agent tooling, in a team where engineers review each other's work.", cites: ['about.3'] },
        { text: "He's available from June 2027, remote or on-site.", cites: ['intro.open'] },
      ],
      actions: [{ label: 'Contact him', kind: 'section', target: 'contact', primary: true }],
      trace: t('1.4', '1,600'),
    })
  if (/study|degree|university|education|research|experience/.test(s))
    return reply({
      blocks: [{ text: "He's doing a BSc in Software Engineering with a data science major, and works as a research assistant testing detection models in poor visibility.", cites: ['edu.1', 'exp.1'] }],
      trace: t('1.3', '1,560'),
    })
  if (/skill|python|pytorch|backend|stack|tools?/.test(s))
    return reply({
      blocks: [{ text: 'PyTorch and scikit-learn for modelling, pgvector and SQL for retrieval, and Next.js, FastAPI and Supabase for backend work.', cites: ['skills.1', 'skills.3'] }],
      trace: t('1.2', '1,540'),
    })
  if (/contact|email|reach|reply|talk/.test(s))
    return reply({
      blocks: [{ text: 'Email is quickest. He replies within two working days.', cites: ['contact.1'] }],
      actions: [{ label: 'Go to contact', kind: 'section', target: 'contact', primary: true }],
      trace: t('1.1', '1,500'),
    })
  if (/\bcv\b|resume|résumé/.test(s))
    return reply({
      blocks: [{ text: 'His CV is generated from this site, so it always matches.', cites: [] }],
      actions: [{ label: 'Open CV', kind: 'href', target: '/cv', primary: true }],
      trace: t('0.7', '1,380'),
    })
  if (/^(hi|hello|hey)\b/.test(s))
    return reply({ blocks: [{ text: "Hello! Ask me about his projects, skills or what he's looking for.", cites: [] }], trace: t('0.6', '1,350') })

  return reply({
    status: 'not_documented',
    blocks: [{ text: "I couldn't find that in what Mayaz has written, so I won't guess. Try one of the suggestions below.", cites: [] }],
    trace: t('1.0', '1,420'),
  })
}
