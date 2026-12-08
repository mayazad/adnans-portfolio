import { Familjen_Grotesk, Hanken_Grotesk, IBM_Plex_Mono, Marck_Script, Schibsted_Grotesk } from 'next/font/google'

// All three are offered in Admin > Appearance. Only Schibsted (the default)
// is preloaded; the others download only if selected.
export const schibsted = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-schibsted', display: 'swap' })
export const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken', display: 'swap', preload: false })
export const familjen = Familjen_Grotesk({ subsets: ['latin'], variable: '--font-familjen', display: 'swap', preload: false })
export const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono', display: 'swap', preload: false })

// Handwritten wordmark in the header.
export const wordmark = Marck_Script({ subsets: ['latin'], weight: '400', variable: '--font-wordmark', display: 'swap' })

export const fontVariables = [schibsted, hanken, familjen, plexMono, wordmark].map((f) => f.variable).join(' ')
