# Sales originate on the device, not the server

The device creates each sale's ID and timestamp and runs the cart on a local copy of the catalogue. The server records what it is sent and treats a repeated ID as the same sale. Offline selling is part of Release 1, because a store that cannot sell offline still needs its notebook.

## Consequences

- A sale is a fact about something that already happened, so stock never blocks it. Stock may go negative, and is flagged for a recount.
- Offline selling is supported on Chrome for Android and on laptops. It is not promised on iPhone or iPad until tested on real devices, because reports conflict on whether iOS clears a web app's saved data after 7 days without use.
