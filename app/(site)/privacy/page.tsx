import type { Metadata } from 'next'
import { getContent } from '@/lib/content'

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What this site stores when you use the contact form or the guide, why, and for how long.',
}

// Keep this page in step with the code: app/api/contact, app/api/guide,
// lib/guide/store.ts (hashing, retention) and supabase/migrations/0003_guide.sql.
export default async function PrivacyPage() {
  const { profile } = await getContent()
  const name = profile.full_name.trim().split(/\s+/).pop()
  return (
    <div className="wrap prose-page" data-ctx="Privacy">
      <h1>Privacy</h1>
      <p className="muted">Last updated 8 December 2026</p>
      <p>This is a personal portfolio. It collects as little as it can, and nothing is sold, shared for advertising, or used to build a profile of you.</p>

      <h2>The contact form</h2>
      <p>When you send a message, the site stores your name, email address and message so that {name} can read it and reply. Messages are kept until he deletes them, and are not used for anything else.</p>

      <h2>The guide</h2>
      <p>When you ask the guide a question, the site stores:</p>
      <ul>
        <li>the question, the page you asked it on and the time;</li>
        <li>which paragraphs the answer cited, and technical details such as response time and model usage;</li>
        <li>an anonymous code made from your connection and browser details mixed with a secret that changes every day. It is used only to apply the daily question limit. It cannot be turned back into your IP address, and the same visitor gets a different code each day.</li>
      </ul>
      <p>Your IP address and browser details themselves are not stored. Questions are deleted automatically after 90 days. Answers are also stored on their own, without any link to who asked, so a repeated question can be answered instantly; these are deleted after 30 days.</p>
      <p>To write an answer, the site sends your question, the last few messages of your conversation with the guide (so follow-up questions make sense), and the relevant text from this site to Groq, which runs the language model. Groq receives the request from this site&apos;s server, not from your browser. Groq handles that data under its own privacy policy.</p>
      <p><strong>Please don&apos;t type personal details into the guide.</strong> It can only answer from what is published here, and anything you type is stored as described above.</p>

      <h2>Cookies and tracking</h2>
      <p>The public site sets no cookies and uses no analytics, advertising or tracking scripts. Fonts are served from this site, not from a third party. If you switch between light and dark, that choice is saved in your own browser only. So are your Prism Duel results (games played, wins and best score); they are never sent anywhere.</p>

      <h2>Where data is kept</h2>
      <p>Messages and guide logs are stored in a Supabase database that only {name} can access. The site is hosted on Vercel, which, like any web host, may keep short-lived technical request logs.</p>

      <h2>Your choices</h2>
      <p>To have a message you sent deleted, or to ask anything about this page, email <a href={'mailto:' + profile.email}>{profile.email}</a>. Because guide questions are stored without any link to who asked, they can&apos;t be looked up for one person; they are deleted after 90 days either way.</p>
    </div>
  )
}
