# Cashiers are not Better Auth users

Many cashiers have no work email, and they share a device. An Owner or Manager signs in with a real login to register a Device, and Cashiers are then a name and PIN that work only on registered Devices. Only Owners and Managers are members of the Better Auth organization, so Cashier permissions are enforced by our own code and not by the organization plugin's access control.

## Considered Options

- **A Better Auth account per cashier, with a username or made-up email**: one permission system, but slower onboarding and passwords that would be shared or forgotten.

## Consequences

- PINs must work offline, so each Device holds hashed PINs. Someone who steals a Device could eventually crack a short PIN. We accept this because a PIN is useless away from a registered Device, and we limit it with longer PINs for Owners and Managers (6 digits, against 4 for Cashiers), a lock after 5 wrong tries, and removal of lost Devices.
- Registering a Device lets it sell but does not leave the Owner signed in on it. Owner screens ask for the 6-digit PIN and lock after 5 idle minutes, including in one-person stores that skip the Cashier PIN.
- Owner screens are the one place where the server checks the PIN itself, because the Device's word would open everything to whoever holds it. The right PIN begins an ordinary login that ends after 5 idle minutes. The server counts these wrong tries by itself, across all Devices, and they lock the PIN in the same way. They are not added to what a Device has counted.
- An email and password also open the owner screens on a Device, for someone whose PIN is locked or who has not chosen one. That login ends after 5 idle minutes too.
- A Device checks PINs itself even when it is online, so there is one way and not two. It counts the wrong tries, and sends the server only the lock, which then reaches every other Device. Someone with several Devices therefore gets up to 4 tries on each before one of them locks the PIN.
- Unlocking a PIN with an approver's PIN is counter work, and so works offline. The server cannot know that a PIN was really given, because the Device could say anything. It checks only that the person named may approve, and that the PIN is a Cashier's. An Owner or Manager unlocks their own by signing in, or a Device could give itself endless tries at a PIN that opens the owner screens.
- A Store with one person is not asked for a PIN, and its Sales are that person's. This starts and stops by itself as Cashiers are added and deactivated. The one exception is a Cashier who was selling at that moment: the Device then asks for the remaining person's PIN, so that nobody goes on selling under another's name.
