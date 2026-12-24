# Sales originate on the device, not the server

The device creates each sale's ID and timestamp and runs the cart on a local copy of the catalogue. The server records what it is sent and treats a repeated ID as the same sale. We do this from Stage 1, before offline selling ships in Stage 3, because converting a server-first selling screen later would mean rewriting it.

## Consequences

- A sale is a fact about something that already happened, so stock never blocks it. Stock may go negative, and is flagged for a recount.
- Offline selling is supported on Chrome for Android and on laptops. It is not promised on iPhone or iPad until tested on real devices, because reports conflict on whether iOS clears a web app's saved data after 7 days without use.
