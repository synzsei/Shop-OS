'use client'

import { useState } from 'react'
import { useHasNetwork } from '@/app/has-network'
import { useKeptScreen } from '@/app/kept-screens'
import { Button } from '@/components/button'
import { Field } from '@/components/form'
import { ProductLine } from '@/components/product-line'
import { Screen } from '@/components/screen'
import { Signboard } from '@/components/signboard'
import { TextLink } from '@/components/text-link'
import { pesosToRead } from '@/money'
import { longestOfflineDays } from '@/offline-limit'
import { saleNumberToRead } from '@/sale-number'
import type { Catalogue } from '@/server/operations'
import { getText } from '@/text'
import { addToCart, type Cart, countOf, totalOf } from './cart'
import { useCatalogueCopy } from './catalogue-copy'
import { DeviceDatabase } from './device-database'
import { maySellOfflineHere, useMaySellOffline } from './may-sell-offline'
import { useOfflineLimit } from './offline-limit'
import { useOutgoingQueue } from './outgoing-queue'
import { Payment } from './payment'
import { usePins } from './pins'
import { useSeller } from './seller'
import { SwitchPerson } from './switch-person'
import { SyncStatus } from './sync-status'

/** A mini mart's whole catalogue is too long a list for a cheap phone. */
const mostShown = 100

type Finished = { saleNumber: string; changeCentavos: number }

/**
 * Selling works from the copy on the Device and records into the queue on the Device. It never waits for the server
 * (ADR-0002).
 */
export function SellingScreen({ deviceId, prefix }: { deviceId: string; prefix: string }) {
  const text = getText()
  const [database] = useState(() => new DeviceDatabase(deviceId))
  const { copy, upToDate, checkNow } = useCatalogueCopy(database)
  const { waiting, gotThrough, sendNow, recordSale } = useOutgoingQueue(database)
  const connected = useHasNetwork() && upToDate && gotThrough
  const maySellOffline = useMaySellOffline()
  // A copy from before there was a limit in it is replaced as soon as there is internet.
  const { stopped, stoppedNow, warnOf } = useOfflineLimit(database, copy?.offlineLimitDays ?? longestOfflineDays)
  const pins = usePins(database, { sendNow, checkNow })
  const { seller, mustAsk, isAlone, startSelling } = useSeller(copy?.people)
  const [switching, setSwitching] = useState(false)
  const [cart, setCart] = useState<Cart>([])
  const [paying, setPaying] = useState(false)
  const [finished, setFinished] = useState<Finished>()

  const halted = stopped ? 'stopped' : connected || maySellOffline ? null : 'onlineOnly'
  useKeptScreen('/sell', maySellOfflineHere)

  function payFor(nowPaying: boolean) {
    setPaying(nowPaying)
    window.scrollTo(0, 0)
  }

  function startSwitching() {
    // A Cashier may just have been given a new PIN.
    void checkNow()
    setSwitching(true)
    window.scrollTo(0, 0)
  }

  async function finish(cashReceivedCentavos: number) {
    if (stoppedNow()) return
    // What the screen knows may be a minute old.
    if (!maySellOffline && !(await checkNow())) return
    const lines = cart.map(({ sellingUnitId, count, priceCentavos }) => ({ sellingUnitId, count, priceCentavos }))
    const number = await recordSale({ soldBy: seller?.id, lines, cashReceivedCentavos })
    setFinished({
      saleNumber: saleNumberToRead(prefix, number),
      changeCentavos: cashReceivedCentavos - totalOf(cart),
    })
    setCart([])
    payFor(false)
  }

  function screen() {
    if (finished) {
      return (
        <>
          <div role="status" className="mb-8">
            <h1 className="text-4xl font-bold tabular-nums">
              {text.payment.change(pesosToRead(finished.changeCentavos))}
            </h1>
            <p className="text-ink-soft mt-2 text-lg">{text.sellingScreen.recorded(finished.saleNumber)}</p>
          </div>
          <Button look="main" onClick={() => setFinished(undefined)}>
            {text.sellingScreen.next}
          </Button>
        </>
      )
    }
    // The cart is kept, and is there again once selling can go on.
    if (halted) {
      return (
        <>
          <h1 className="text-2xl font-bold">{text.halted[halted].title}</h1>
          <p className="mt-2 text-lg">{text.halted[halted].body}</p>
          <p className="mt-2 mb-8 text-lg">{text.halted.safe}</p>
          <Button look="main" onClick={() => void Promise.all([sendNow(), checkNow()])}>
            {text.halted.retry}
          </Button>
        </>
      )
    }
    // The cart is kept here too.
    if (copy?.people && (mustAsk || switching)) {
      return (
        <>
          <SwitchPerson
            text={text.pins}
            people={copy.people}
            pins={pins}
            onSwitched={(person) => {
              startSelling(person)
              setSwitching(false)
            }}
            onBack={mustAsk ? undefined : () => setSwitching(false)}
          />
          <ToOwner />
        </>
      )
    }
    if (paying && cart.length > 0) {
      return (
        <Payment
          text={text.payment}
          cart={cart}
          onChange={setCart}
          onBack={() => payFor(false)}
          onFinish={finish}
        />
      )
    }
    return (
      <>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h1 className="text-2xl font-bold">{text.sellingScreen.title}</h1>
          <p className="text-ink-soft">{text.sellingScreen.device(prefix)}</p>
        </div>
        {seller?.name && !isAlone && (
          <div className="mb-4 flex items-center justify-between gap-4">
            <p className="text-lg font-semibold wrap-anywhere">{text.pins.selling(seller.name)}</p>
            <span className="shrink-0">
              <Button look="quiet" onClick={startSwitching}>
                {text.pins.switch}
              </Button>
            </span>
          </div>
        )}
        <div role="status">
          {copy === null && (
            <p className="text-ink-soft text-lg">
              {upToDate ? text.sellingScreen.copying : text.sellingScreen.notCopied}
            </p>
          )}
          {copy && !upToDate && <p className="border-wrong mb-2 border-l-4 pl-3">{text.sellingScreen.old}</p>}
          {copy?.products.length === 0 && <p className="text-ink-soft text-lg">{text.sellingScreen.none}</p>}
        </div>
        {copy && (copy.products.length > 0 || cart.length > 0) && (
          <Choosing products={copy.products} cart={cart} onChange={setCart} onPay={() => payFor(true)} />
        )}
        <ToOwner />
      </>
    )
  }

  return (
    <Screen
      sign={
        <>
          <Signboard>{copy?.storeName ?? '\u00a0'}</Signboard>
          <SyncStatus
            text={text.syncStatus}
            waiting={waiting}
            connected={connected}
            maySellOffline={maySellOffline}
            halted={halted !== null}
            warnOf={warnOf}
          />
        </>
      }
    >
      {screen()}
    </Screen>
  )
}

function ToOwner() {
  return (
    <div className="mt-10">
      <TextLink href="/owner-pin">{getText().sellingScreen.toOwner}</TextLink>
    </div>
  )
}

/** Products whose name has every word searched for, in any order, as on the owner's own list. */
function search(products: Catalogue['products'], typed: string) {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean)
  return products.filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)))
}

function Choosing({ products, cart, onChange, onPay }: {
  products: Catalogue['products']
  cart: Cart
  onChange: (cart: Cart) => void
  onPay: () => void
}) {
  const text = getText().sellingScreen
  const [typed, setTyped] = useState('')
  const found = search(products, typed)

  function add({ name, sellingUnits }: Catalogue['products'][number]) {
    // A Product has one Selling Unit for now.
    const [unit] = sellingUnits
    if (unit) onChange(addToCart(cart, { sellingUnitId: unit.id, name, priceCentavos: unit.priceCentavos }))
  }

  return (
    <>
      <Field
        label={text.search}
        name="search"
        type="search"
        autoComplete="off"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
      {found.length === 0 && <p className="text-ink-soft mt-6 text-lg">{text.noneFound}</p>}
      <ul className="divide-line/40 mt-4 divide-y">
        {found.slice(0, mostShown).map((product) => {
          const count = product.sellingUnits.reduce((sum, unit) => sum + countOf(cart, unit.id), 0)
          return (
            <li key={product.id}>
              <button type="button" className="w-full text-left" onClick={() => add(product)}>
                <ProductLine product={product} note={count > 0 ? text.inCart(count) : undefined} />
              </button>
            </li>
          )
        })}
      </ul>
      {found.length > mostShown && <p className="text-ink-soft mt-4">{text.more(mostShown, found.length)}</p>}
      {cart.length > 0 && (
        // It stays in reach however far down the list the last thing was.
        <div className="bg-counter border-line/40 sticky bottom-0 border-t py-4">
          <Button look="main" onClick={onPay}>
            {text.toPayment(pesosToRead(totalOf(cart)))}
          </Button>
        </div>
      )}
    </>
  )
}
