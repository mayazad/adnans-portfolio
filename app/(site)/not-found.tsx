import type { Metadata } from 'next'
import { NotFoundView } from '@/components/site/NotFoundView'

export const metadata: Metadata = { title: 'Page not found' }

/** notFound() inside the site (for example an unknown project) renders within the site layout. */
export default function NotFound() {
  return <NotFoundView />
}
