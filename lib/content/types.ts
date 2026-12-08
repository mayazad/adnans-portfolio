// Shapes mirror the Supabase tables in supabase/migrations, so swapping the
// sample source for the database later does not change any page code.

export type Palette = 'harbour' | 'evergreen' | 'cobalt'
export type FontChoice = 'schibsted' | 'hanken' | 'familjen'
export type ThemeDefault = 'light' | 'dark' | 'system'
export type SiteStyle = 'night' | 'legacy'
export type GuideCharacter = 'zad' | 'legacy'
export type GuideMotion = 'lively' | 'calm' | 'docked'

export const PALETTES: { value: Palette; label: string; note: string }[] = [
  { value: 'harbour', label: 'Harbour', note: 'Navy and teal' },
  { value: 'evergreen', label: 'Evergreen', note: 'Green and amber' },
  { value: 'cobalt', label: 'Cobalt', note: 'Blue and orange' },
]
export const FONTS: { value: FontChoice; label: string }[] = [
  { value: 'schibsted', label: 'Schibsted Grotesk' },
  { value: 'hanken', label: 'Hanken Grotesk' },
  { value: 'familjen', label: 'Familjen Grotesk' },
]
export const THEMES: { value: ThemeDefault; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: "Follow the visitor's system" },
]

export const STYLES: { value: SiteStyle; label: string; note: string }[] = [
  { value: 'night', label: 'Night lab', note: 'Dark-first, faint grid, technical details as design' },
  { value: 'legacy', label: 'Legacy', note: 'The previous light design with brand bands' },
]
export const CHARACTERS: { value: GuideCharacter; label: string; note: string }[] = [
  { value: 'zad', label: 'Zad', note: 'Floating gem guide that roams the page' },
  { value: 'legacy', label: 'Legacy', note: 'The page character in a corner button' },
]
export const MOTIONS: { value: GuideMotion; label: string; note: string }[] = [
  { value: 'calm', label: 'Calm', note: 'Moves every minute or so' },
  { value: 'lively', label: 'Lively', note: 'Moves every 20 to 30 seconds' },
  { value: 'docked', label: 'Docked', note: 'Stays in the corner, animates in place' },
]

export type GuideTalk = 'quiet' | 'balanced' | 'chatty'
export const TALKS: { value: GuideTalk; label: string; note: string }[] = [
  { value: 'quiet', label: 'Quiet', note: 'Speaks only when asked or when the visitor does something' },
  { value: 'balanced', label: 'Balanced', note: 'A few well-timed lines per visit; backs off if ignored' },
  { value: 'chatty', label: 'Chatty', note: 'Tips, roaming comments and a line for every section' },
]

export type SiteSettings = {
  style: SiteStyle
  guide_character: GuideCharacter
  guide_motion: GuideMotion
  guide_talk: GuideTalk
  palette: Palette
  font: FontChoice
  theme_default: ThemeDefault
  allow_theme_toggle: boolean
  updated_at: string | null
}

export const DEFAULT_SETTINGS: SiteSettings = {
  style: 'night',
  guide_character: 'zad',
  guide_motion: 'lively',
  guide_talk: 'balanced',
  palette: 'harbour',
  font: 'schibsted',
  theme_default: 'light',
  allow_theme_toggle: true,
  updated_at: null,
}

export type Profile = {
  full_name: string
  positioning: string
  open_to: string
  currently: string | null
  location: string
  email: string
  reply_time: string
  github_url: string | null
  linkedin_url: string | null
  photo_url: string | null
  /** The CV PDF behind "Download CV": an uploaded file, or the one bundled with the site. */
  cv_url: string
}

/** Served from public/ until a CV is uploaded in Admin > Profile. */
export const DEFAULT_CV_URL = '/Md-Adnan-Hossain-Mayaz-CV.pdf'

/** A citable paragraph. `id` is stable and is what the guide cites. */
export type Paragraph = { id: string; body: string }

export type ProjectSection = 'problem' | 'decision' | 'architecture' | 'failure' | 'result'

export type DiagramNode = {
  id: string
  label: string
  sub: string[]
  x: number
  y: number
  w: number
  h: number
}
export type DiagramEdge = { d: string; label?: { text: string; x: number; y: number } }
export type TourStep = { node: string; text: string; cites: string[] }

export type Project = {
  slug: string
  title: string
  kind: 'research' | 'personal' | 'course' | 'competition' | 'work'
  depth: 'case_study' | 'short'
  year: number
  what: string
  stack: string[]
  outcome: string // short; **bold** allowed, no HTML
  role: string
  lede: string
  summary_short: string
  summary_tech: string
  stats: { label: string; value: string; note?: string }[]
  links: { label: string; href: string }[]
  sections: { key: ProjectSection; title: string; paragraphs: Paragraph[] }[]
  diagram?: { title: string; desc: string; caption: string; viewBox: string; nodes: DiagramNode[]; edges: DiagramEdge[] }
  tour?: TourStep[]
  has_page: boolean
}

export type SkillGroup = { id: string; name: string; skills: { name: string; project_slug: string | null }[] }
export type TimelineEntry = { id: string; when: string; title: string; detail: string; verify_url?: string | null }

export type SiteContent = {
  profile: Profile
  about: Paragraph[]
  projects: Project[]
  skills: SkillGroup[]
  education: TimelineEntry[]
  experience: TimelineEntry[]
  updated_label: string
  is_sample: boolean
}
