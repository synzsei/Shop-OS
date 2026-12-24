import type { Metadata, Viewport } from 'next'
import { Lilita_One } from 'next/font/google'
import type { ReactNode } from 'react'
import { defaultLanguage, getText } from '@/text'
import './globals.css'

const lilita = Lilita_One({ weight: '400', subsets: ['latin', 'latin-ext'], variable: '--font-lilita' })

const text = getText()

export const metadata: Metadata = { title: text.appName, description: text.appDescription }

export const viewport: Viewport = { themeColor: '#0f3d91' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={defaultLanguage} className={lilita.variable}>
      <body>{children}</body>
    </html>
  )
}
