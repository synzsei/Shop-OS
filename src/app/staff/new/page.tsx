import { StoreScreen } from '@/app/store-screen'
import { pinLengthOf } from '@/pin'
import { getText } from '@/text'
import { addCashierAction } from '../actions'
import { StaffForm } from '../staff-form'

export default function AddCashierPage() {
  const { person: text, staffForm } = getText()
  const digits = pinLengthOf('cashier')
  return (
    <StoreScreen title={text.addTitle} back={{ href: '/staff', words: text.back }}>
      <StaffForm
        text={staffForm}
        action={addCashierAction}
        submit={text.add}
        name={{ label: text.name, saved: '' }}
        pin={{ label: text.pin, hint: text.pinHint(digits), digits, invalid: text.pinInvalid(digits) }}
      />
    </StoreScreen>
  )
}
