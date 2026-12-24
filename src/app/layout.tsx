import type { Metadata, Viewport } from 'next'
import { Lilita_One } from 'next/font/google'
import type { ReactNode } from 'react'
import { getText, language } from '@/text'
import { boardColor } from './colors'
import './globals.css'
import { OpenOffline } from './open-offline'

const lilita = Lilita_One({ weight: '400', subsets: ['latin', 'latin-ext'], variable: '--font-lilita' })

const text = getText()

export const metadata: Metadata = {
  title: text.appName,
  description: text.appDescription,
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
}

export const viewport: Viewport = { themeColor: boardColor }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={language} className={lilita.variable}>
      <body>
        {children}
        <OpenOffline />
      </body>
    </html>
  )
}
