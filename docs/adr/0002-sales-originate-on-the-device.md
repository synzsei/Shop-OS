# Sales originate on the device, not the server

The device creates each sale's ID and timestamp and runs the cart on a local copy of the catalogue. The server records what it is sent and treats a repeated ID as the same sale. Offline selling is part of Release 1, because a store that cannot sell offline still needs its notebook.

## Consequences

- A sale is a fact about something that already happened, so stock never blocks it. Stock may go negative, and is flagged for a recount.
- Offline selling is supported on Chrome for Android and on laptops. It is not promised on iPhone or iPad until tested on real devices, because reports conflict on whether iOS clears a web app's saved data after 7 days without use.
- The server never refuses a sale from a registered device. An old price, an exceeded credit limit or missing stock puts the sale on the Needs Review list instead of rejecting it.
- Everything a removed device sends is held outside the totals until the Owner accepts or rejects it. The sale time cannot be trusted to tell honest sales from a thief's, because the device's clock can be changed.
- A device may sell offline for up to 7 days, warning from day 3. After that new sales stop, but saved sales are never deleted. The days count from when the device last heard from the server with nothing left to send, by the device's own clock, so a device that is online but cannot get its sales through is stopped too. A sale the server answered but could not read does not count as left to send. The Owner can shorten the 7 days.
- Only counter work is available offline: Sales, Quick Items, Credit Payments, Voids, Cash In and Out, opening or closing Shifts, and switching person or unlocking a PIN (ADR-0003). Refunds, Corrections, Stock-Ins, Stock Counts and catalogue changes need internet, so that two offline devices cannot refund the same Sale twice.
