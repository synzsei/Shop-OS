import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { TextLink } from '@/components/text-link'
import { getText } from '@/text'

export default function NotFound() {
  const text = getText()
  return (
    <Screen sign={<Signboard>{text.appName}</Signboard>}>
      <h1 className="text-2xl font-bold">{text.notFound.title}</h1>
      <div className="mt-4">
        <TextLink href="/">{text.notFound.back}</TextLink>
      </div>
    </Screen>
  )
}
