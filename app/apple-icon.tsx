import { ImageResponse } from 'next/og'
import { MARK_SVG } from '@/lib/brand-mark'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

/** Home-screen icon: the bold M mark, full bleed (iOS rounds the corners itself). */
export default function AppleIcon() {
  const src = `data:image/svg+xml;base64,${Buffer.from(MARK_SVG.replace(/rx="1[45](\.25)?"/g, 'rx="0"')).toString('base64')}`
  return new ImageResponse(<img src={src} width={180} height={180} alt="" />, size)
}
