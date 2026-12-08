import type { MetadataRoute } from 'next'
import { getContent } from '@/lib/content'
import { SITE_URL } from '@/lib/site'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { projects } = await getContent()
  return [
    { url: SITE_URL, changeFrequency: 'monthly', priority: 1 },
    ...projects.filter((p) => p.has_page).map((p) => ({ url: `${SITE_URL}/work/${p.slug}`, changeFrequency: 'monthly' as const, priority: 0.8 })),
    { url: `${SITE_URL}/cv`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
  ]
}
