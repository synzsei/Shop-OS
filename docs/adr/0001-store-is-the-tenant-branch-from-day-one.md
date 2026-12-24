# Store is the tenant, and Branch exists from day one

One Better Auth organization is one Store, meaning the business, and a Store's locations are Branches inside it. Every Store gets one Branch at sign-up, and sales, shifts and stock belong to a Branch from Release 1, even though multi-branch features arrive in Release 3 and the interface hides Branches until there is a second one. Adding a branch to append-only sales and stock history later would mean rewriting records we promise never to edit.

Row-level security by `store_id` also applies from the first table, not only once there are many stores.

## Considered Options

- **One organization per location**: simpler at first, but an owner with two locations would have two catalogues, two customer lists and no combined view.
