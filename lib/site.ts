/**
 * The public address of the site, for share images, the sitemap and robots.txt.
 * Set NEXT_PUBLIC_SITE_URL once the domain is known; on Vercel the production
 * domain is used automatically.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
).replace(/\/$/, '')

/** Zad's gem as a standalone SVG, for the favicon and generated images. */
export const ZAD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -72 120 128"><defs><radialGradient id="b" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#312e81"/><stop offset="0.55" stop-color="#1b1936"/><stop offset="1" stop-color="#0f0e1d"/></radialGradient><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><ellipse cx="0" cy="4" rx="56" ry="15" fill="none" stroke="#c084fc" stroke-opacity="0.55" stroke-width="3" transform="rotate(-16)"/><polygon points="-34,-54 -26,-42 -34,-32 -42,-42" fill="#a855f7"/><polygon points="-14,-68 -6,-56 -14,-44 -22,-56" fill="#38bdf8"/><polygon points="14,-68 22,-56 14,-44 6,-56" fill="#e879f9"/><polygon points="34,-54 42,-42 34,-32 26,-42" fill="#818cf8"/><polygon points="0,-42 42,-12 36,26 0,46 -36,26 -42,-12" fill="url(#b)" stroke="url(#r)" stroke-width="3.5" stroke-linejoin="round"/><polygon points="-16.5,-9.5 -8,0 -16.5,9.5 -25,0" fill="#38bdf8"/><polygon points="16.5,-9.5 25,0 16.5,9.5 8,0" fill="#e879f9"/><circle cx="-15.5" cy="1" r="3.6" fill="#090d16"/><circle cx="17.5" cy="1" r="3.6" fill="#090d16"/><circle cx="-16.7" cy="-0.4" r="1.4" fill="#fff"/><circle cx="16.3" cy="-0.4" r="1.4" fill="#fff"/></svg>`

export const zadDataUri = () => `data:image/svg+xml;base64,${Buffer.from(ZAD_SVG).toString('base64')}`
