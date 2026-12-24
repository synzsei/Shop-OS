# Cashiers are not Better Auth users

Many cashiers have no work email, and they share a device. An Owner or Manager signs in with a real login to register a Device, and Cashiers are then a name and PIN that work only on registered Devices. Only Owners and Managers are members of the Better Auth organization, so Cashier permissions are enforced by our own code and not by the organization plugin's access control.

## Considered Options

- **A Better Auth account per cashier, with a username or made-up email**: one permission system, but slower onboarding and passwords that would be shared or forgotten.

## Consequences

- PINs must work offline, so each Device holds hashed PINs. Someone who steals a Device could eventually crack a short PIN. We accept this because a PIN is useless away from a registered Device, and we limit it with longer PINs for Owners and Managers (6 digits, against 4 for Cashiers), a lock after 5 wrong tries, and removal of lost Devices.
- Registering a Device lets it sell but does not leave the Owner signed in on it. Owner screens ask for the 6-digit PIN and lock after 5 idle minutes, including in one-person stores that skip the Cashier PIN.
