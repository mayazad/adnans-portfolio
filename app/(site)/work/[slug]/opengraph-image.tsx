import { getContent, getProject } from '@/lib/content'
import { OG_SIZE, shareImage } from '@/lib/og'

export const alt = 'Project case study'
export const size = OG_SIZE
export const contentType = 'image/png'

export async function generateStaticParams() {
  const { projects } = await getContent()
  return projects.filter((p) => p.has_page).map((p) => ({ slug: p.slug }))
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = await getProject(slug)
  return shareImage({
    kicker: p ? `Project · ${p.year}` : 'Project',
    title: p?.title ?? 'Project',
    line: p?.lede ?? '',
    chips: p?.stack ?? [],
  })
}
