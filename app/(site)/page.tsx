import Image from 'next/image'
import Link from 'next/link'
import { Avatar } from '@/components/guide/Avatar'
import { GuideButton } from '@/components/guide/GuideButton'
import { ZadCard } from '@/components/guide/zad/ZadCard'
import { ZadIcon } from '@/components/guide/zad/ZadIcon'
import { Bold } from '@/components/site/Bold'
import { ContactForm } from '@/components/site/ContactForm'
import { getContent, getSettings } from '@/lib/content'
import { stripBold } from '@/components/site/Bold'
import { SITE_URL } from '@/lib/site'

export const metadata = { alternates: { canonical: '/' } }

export default async function Home() {
  const [{ profile, about, projects, skills, education, experience }, settings] = await Promise.all([getContent(), getSettings()])
  const zad = settings.guide_character === 'zad'
  const firstName = profile.full_name.trim().split(' ').pop()
  // Structured data so search engines know who this site is about.
  const school = education.find((e) => /university/i.test(e.title + ' ' + e.detail))
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.full_name,
    alternateName: 'Mayaz',
    url: SITE_URL,
    description: profile.positioning,
    jobTitle: 'Software and AI engineering student',
    ...(profile.email && { email: `mailto:${profile.email}` }),
    ...(profile.photo_url && { image: profile.photo_url }),
    ...(profile.location && { homeLocation: { '@type': 'Place', name: profile.location.replace(/,?\s*open to remote.*$/i, '') } }),
    ...(school && { alumniOf: { '@type': 'CollegeOrUniversity', name: /daffodil/i.test(school.title + school.detail) ? 'Daffodil International University' : school.title } }),
    knowsAbout: skills.flatMap((g) => g.skills.map((i) => i.name)).slice(0, 16),
    sameAs: [profile.github_url, profile.linkedin_url].filter(Boolean),
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, '\\u003c') }} />
      <section className="hero" data-ctx="Introduction">
        <div className="wrap">
          <div>
            {profile.open_to && <p className="status-pill"><i aria-hidden="true" />Open to opportunities</p>}
            <h1 data-perch="end">{profile.full_name}</h1>
            <p className="lede" id="intro.positioning">{profile.positioning}</p>
            <p className="open" id="intro.open">{profile.open_to}</p>
            <div className="cta">
              <Link className="btn btn-light" href="/#contact">Get in touch</Link>
              <Link className="btn btn-ghost-light" href="/#work">See my work</Link>
              {profile.github_url && <a className="plain" href={profile.github_url}>GitHub</a>}
              {profile.linkedin_url && <a className="plain" href={profile.linkedin_url}>LinkedIn</a>}
            </div>
            {profile.currently && (
              <p className="currently" id="intro.currently">
                <span className="dot" aria-hidden="true" />
                <span><strong>Currently</strong> {profile.currently}</span>
              </p>
            )}
          </div>
          {zad ? (
            <ZadCard />
          ) : (
            <div className="meet" aria-label="Meet the guide">
            <div style={{ width: 112 }}><Avatar /></div>
            <div className="say"><p>Hi, I&apos;m the guide to {firstName}&apos;s work. I answer only from what he&apos;s written here, and I&apos;ll show you the exact paragraph.</p></div>
            <div className="actions">
              <GuideButton className="btn btn-light">Ask me something</GuideButton>
              <GuideButton className="btn btn-ghost-light" q="Which project should I look at first?">Show me his best project</GuideButton>
            </div>
          </div>
          )}
        </div>
      </section>

      <section className="block" id="work" data-ctx="Selected work">
        <div className="wrap">
          <div className="sec-head">
            <h2>Selected work</h2>
            <p>{projects.length} projects, each with what I did and a measured result.</p>
          </div>
          <div className="panel" style={{ overflow: 'hidden' }}>
            <table className="work">
              <thead>
                <tr><th scope="col">Project</th><th scope="col">What it is</th><th scope="col">Stack</th><th scope="col">Outcome</th><th scope="col">Year</th></tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.slug} id={'work.' + p.slug} className={p.has_page ? 'linked' : undefined} data-whisper={`${p.title}: ${stripBold(p.outcome) || p.what}`}>
                    <td className="name">
                      {p.has_page ? <Link href={'/work/' + p.slug} prefetch>{p.title}</Link> : <span className="t">{p.title}</span>}
                      {p.depth === 'case_study' && <span className="badge">Case study</span>}
                      {p.links.find((l) => /live|demo|site|download/i.test(l.label)) && (
                        <a className="live" href={p.links.find((l) => /live|demo|site|download/i.test(l.label))!.href} target="_blank" rel="noopener noreferrer">{p.links.some((l) => /download/i.test(l.label)) ? 'Download ↗' : 'Live ↗'}</a>
                      )}
                    </td>
                    <td className="what">{p.what}</td>
                    <td className="stack">{p.stack.map((s) => <span key={s} className="chip">{s}</span>)}</td>
                    <td className="outcome"><Bold text={p.outcome} /></td>
                    <td className="year">{p.year}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="block tinted" id="about" data-ctx="About">
        <div className="wrap">
          <div className="sec-head"><h2>About</h2></div>
          <div className="about-grid">
            <div className="text">
              {about.map((p) => <p key={p.id} id={p.id} className="para">{p.body}</p>)}
              <GuideButton className="inline-ask" q="What kind of role is he looking for?">
                {zad ? <><ZadIcon size={34} />Ask Zad about me</> : <><Avatar />Ask the guide about me</>}
              </GuideButton>
            </div>
            {profile.photo_url ? (
              <div className="photo">
                <Image src={profile.photo_url} alt={'Photo of ' + profile.full_name} fill sizes="(max-width: 820px) 240px, 280px" style={{ objectFit: 'cover' }} />
              </div>
            ) : (
              <div className="photo" role="img" aria-label="Photo placeholder">
                <span className="initial" aria-hidden="true">{firstName?.[0]}</span>
                <small>Photo goes here</small>
              </div>
            )}
          </div>
        </div>
      </section>

      {skills.length > 0 && <section className="block" id="skills" data-ctx="Skills">
        <div className="wrap">
          <div className="sec-head"><h2>Skills</h2><p>Grouped by what I use them for. Each links to a project that used it.</p></div>
          <div className="skill-grid">
            {skills.map((g) => (
              <div key={g.id} id={g.id} className="panel" data-perch="top">
                <h3><i aria-hidden="true" />{g.name}</h3>
                {g.skills.map((s) =>
                  s.project_slug ? (
                    <Link key={s.name} className="chip" href={'/work/' + s.project_slug}>{s.name}</Link>
                  ) : (
                    <span key={s.name} className="chip">{s.name}</span>
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      </section>}

      {(education.length > 0 || experience.length > 0) && (
        <section className="block" id="experience" data-ctx="Education and experience">
          <div className="wrap">
            <div className="sec-head"><h2>Education and experience</h2></div>
            <div className="two-col">
              {education.length > 0 && (
                <div className="panel" data-perch="top">
                  <h3>Education</h3>
                  <ul className="timeline">
                    {education.map((e) => <li key={e.id} id={e.id}><span className="when">{e.when}</span><strong>{e.title}</strong>{e.detail && <span className="detail">{e.detail}</span>}</li>)}
                  </ul>
                </div>
              )}
              {experience.length > 0 && (
                <div className="panel" data-perch="top">
                  <h3>Experience and awards</h3>
                  <ul className="timeline">
                    {experience.map((e) => (
                      <li key={e.id} id={e.id}>
                        <span className="when">{e.when}</span><strong>{e.title}</strong>
                        {e.detail && <span className="detail">{e.detail}</span>}
                        {e.verify_url && <span className="detail"><a href={e.verify_url}>Verify</a></span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="contact-band" id="contact" data-ctx="Contact">
        <div className="wrap">
          <div>
            <h2>Let&apos;s talk</h2>
            <p id="contact.1">Email is the quickest way to reach me. {profile.reply_time}</p>
            <a className="big-mail" href={'mailto:' + profile.email}>{profile.email.split('@').map((part, i) => (i ? <span key={i}>@<wbr />{part}</span> : part))}</a>
            <div className="socials">
              {profile.linkedin_url && <a href={profile.linkedin_url}>LinkedIn</a>}
              {profile.github_url && <a href={profile.github_url}>GitHub</a>}
              <Link href="/cv">CV</Link>
            </div>
          </div>
          <ContactForm />
        </div>
      </section>
    </>
  )
}
