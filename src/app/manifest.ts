import type { MetadataRoute } from 'next'
import { getText, language } from '@/text'
import { boardColor, counterColor } from './colors'

export default function manifest(): MetadataRoute.Manifest {
  const text = getText()
  return {
    id: '/',
    name: text.appName,
    short_name: text.appName,
    description: text.appDescription,
    lang: language,
    // A browser that is not a Device is sent on from there to the Owner's screens.
    start_url: '/sell',
    scope: '/',
    display: 'standalone',
    theme_color: boardColor,
    background_color: counterColor,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      // The lettering is well inside the circle that Android may cut out.
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
