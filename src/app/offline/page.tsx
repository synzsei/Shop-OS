import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { getText } from '@/text'
import { NeedsInternet } from './needs-internet'

/** What the service worker shows, at any address, in place of a screen that could not be fetched. */
export default function OfflinePage() {
  const text = getText()
  return (
    <Screen sign={<Signboard>{text.appName}</Signboard>}>
      <NeedsInternet text={text.needsInternet} />
    </Screen>
  )
}
