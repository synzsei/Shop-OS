import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentLogin } from '@/server/app-deps'
import { getText } from '@/text'
import { LoginForm } from './login-form'
import { Signboard } from './signboard'

const pages = {
  'sign-up': { words: 'signUp', other: '/sign-in' },
  'sign-in': { words: 'signIn', other: '/sign-up' },
} as const

export async function LoginPage({ mode }: { mode: keyof typeof pages }) {
  if (await currentLogin()) redirect('/')
  const { words, other } = pages[mode]
  const text = getText()
  const page = text[words]
  return (
    <>
      <Signboard>{text.appName}</Signboard>
      <main className="mx-auto max-w-md px-5 py-8">
        <h1 className="mb-6 text-2xl font-bold">{page.title}</h1>
        <LoginForm mode={mode} submit={page.submit} text={text.loginForm} />
        <p className="mt-6">
          {page.instead}{' '}
          <Link href={other} className="text-board inline-block py-2 font-semibold underline">
            {page.insteadLink}
          </Link>
        </p>
      </main>
    </>
  )
}
