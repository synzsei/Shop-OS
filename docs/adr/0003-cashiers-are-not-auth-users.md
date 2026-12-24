# Cashiers are not Better Auth users

Many cashiers have no work email, and they share a device. An Owner or Manager signs in with a real login to register a Device, and Cashiers are then a name and PIN that work only on registered Devices. Only Owners and Managers are members of the Better Auth organization, so Cashier permissions are enforced by our own code and not by the organization plugin's access control.

## Considered Options

- **A Better Auth account per cashier, with a username or made-up email**: one permission system, but slower onboarding and passwords that would be shared or forgotten.
