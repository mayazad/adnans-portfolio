import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Md Adnan Hossain Mayaz',
    short_name: 'Mayaz',
    description: 'Software and AI engineering portfolio, with Zad, a guide that answers from the site.',
    start_url: '/',
    display: 'browser',
    background_color: '#090d12',
    theme_color: '#090d12',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  }
}
