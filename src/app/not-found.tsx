import Link from 'next/link'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { getText } from '@/text'

export default function NotFound() {
  const text = getText()
  return (
    <Screen sign={<Signboard>{text.appName}</Signboard>}>
      <h1 className="text-2xl font-bold">{text.notFound.title}</h1>
      <Link href="/" className="text-board mt-4 inline-block py-2 font-semibold underline">
        {text.notFound.back}
      </Link>
    </Screen>
  )
}
