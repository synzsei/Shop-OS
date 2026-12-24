# Shop OS

The language of a small shop's daily trade: selling, stock, customer credit and cash. Shop OS serves many independent shops from one platform.

## Language

### Business and people

**Store**:
One business and everything it owns: its catalogue, customers, staff and records. No Store can see another's data.
_Avoid_: Shop, tenant, organization, account

**Branch**:
A physical location where a **Store** trades. Every Store has at least one.
_Avoid_: Outlet, location, store

**Owner**:
The person who controls a **Store**, including its billing, staff and every **Branch**.
_Avoid_: Admin

**Manager**:
A person trusted by the **Owner** to run assigned **Branches**, including approving a **Void** or **Refund**.
_Avoid_: Supervisor, admin

**Cashier**:
A person who sells at a **Device**, known by a name and **PIN** rather than an account of their own.
_Avoid_: User, clerk

**Platform Admin**:
A member of the Shop OS team who looks after **Stores** from outside. Never a role within a Store.
_Avoid_: Admin, superuser

**Device**:
A phone, tablet or laptop that an **Owner** or **Manager** has registered for selling at a **Branch**.
_Avoid_: Terminal, register, POS

**PIN**:
A short code that shows which person is using a **Device**, and by which an **Owner** or **Manager** approves something on a Cashier's Device. It means nothing away from a registered Device.
_Avoid_: Password, passcode

### Catalogue and stock

**Product**:
Something a **Store** sells, with one stock count per **Branch** however many ways it is sold.
_Avoid_: Item, SKU

**Selling Unit**:
One way a **Product** is sold, such as by the stick or by the pack, with its own price and a fixed size in the Product's smallest unit.
_Avoid_: Variant, pack size, UOM

**Average Cost**:
The running average of what a **Store** paid for the stock of a **Product** it holds.
_Avoid_: Cost price, last cost

**Weighed Product**:
A **Product** sold by weight or volume, where the buyer may ask for either a quantity or a peso amount ("₱20 worth").
_Avoid_: Loose item, bulk item

**Quick Item**:
Something sold by a typed name and price because no **Product** exists for it yet. It waits for the **Owner** to turn it into one.
_Avoid_: Custom item, open item, misc

### Selling

**Sale**:
A completed exchange of goods with a customer, counted in full on the day it happens whether or not it has been paid in full.
_Avoid_: Transaction, order, receipt, invoice

**Void**:
The cancellation of a whole **Sale** within the **Shift** that made it, for a sale that should never have been recorded.
_Avoid_: Delete, cancel

**Refund**:
The return of some or all goods from an earlier **Sale**, with value given back at the time of the return.
_Avoid_: Void, reversal

**Sale Number**:
A **Sale**'s place in the unbroken sequence of the **Device** that made it, such as A-000123.
_Avoid_: Receipt number, invoice number

**Discount**:
An amount taken off one line or a whole **Sale**, in pesos or percent. One on a whole Sale is shared across its lines.
_Avoid_: Promo, markdown

**Shift**:
A period of selling from one **Device** and its cash drawer, between an opening and a closing count of the cash. Several people may sell in it, and whoever opened it answers for the cash.
_Avoid_: Session, day

### Credit

**Customer**:
A person the **Store** knows by name because they buy on credit. An unnamed buyer is not a Customer.
_Avoid_: Client, buyer, suki

**Credit Entry**:
An amount from a **Sale** that a **Customer** still owes, added to their balance. Known in the shop as utang.
_Avoid_: Loan, debt, credit sale

**Credit Payment**:
Money a **Customer** hands over to reduce their balance. It is cash collected, never a **Sale**.
_Avoid_: Sale, settlement, collection

**Credit Limit**:
The most a **Customer** may owe before an **Owner** or **Manager** must approve more.
_Avoid_: Cap, allowance

**Opening Balance**:
What a **Customer** already owed when the **Store** began using Shop OS. It is owed like a **Credit Entry** but never came from a **Sale**.
_Avoid_: Starting debt, imported sale

### Results

**Gross Profit**:
What a **Sale** brought in minus the **Average Cost** of the goods at that moment. Unknown, not zero, when the cost is unknown.
_Avoid_: Income, margin, net profit
