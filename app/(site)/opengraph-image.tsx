import { getContent } from '@/lib/content'
import { OG_SIZE, shareImage } from '@/lib/og'

export const alt = 'Md Adnan Hossain Mayaz, software and AI engineering portfolio'
export const size = OG_SIZE
export const contentType = 'image/png'

export default async function Image() {
  const { profile, projects } = await getContent()
  return shareImage({
    kicker: 'Software and AI engineering portfolio',
    title: profile.full_name,
    line: profile.positioning,
    chips: projects.slice(0, 4).map((p) => p.title),
  })
}
