# Shop OS

Replaces a small shop's notebook: selling, stock, utang and cash. The words used here are defined in [`GLOSSARY.md`](GLOSSARY.md), and the decisions behind the design are in [`docs/adr/`](docs/adr/).

## Run it

You need Node 22 and a Postgres you can create databases in.

```bash
npm install
createdb -h localhost -U postgres shop_os
cp .env.example .env   # then fill in BETTER_AUTH_SECRET
npm run db:migrate
npm run dev
```

The app connects as `shop_os_app`, a role that cannot bypass row-level security. `npm run db:migrate` creates that role, using the password in `DATABASE_URL`. Don't make it in the Neon console: roles made there can bypass row-level security, and the migration refuses them.

## Test it

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | Types |
| `npm run lint` | Lint, including that no screen has words of its own |
| `npm test` | Server operations, against real Postgres as `shop_os_app` |
| `npm run test:browser` | The browser tests, against a production build |

Both kinds of test drop and recreate their own databases, `shop_os_test` and `shop_os_browser_test`, on the Postgres at `TEST_POSTGRES_URL`. It defaults to `postgres://postgres:postgres@localhost:5432/postgres`.

## Add to it

- **An operation** goes in `src/server/operations/`. Wrap it in `storeOperation`, which sets the current Store from the session, or in `ownerOperation` if only an Owner may do it. Then add it to the list in `tests/server/store-separation.test.ts`; the type check fails until you do.
- **An owner screen** is wrapped in `StoreScreen`, which locks it on a Device once nobody is using it, and gets its actor from `currentStoreActor`, which asks for the PIN there.
- **An operation for a Device**, such as counter work, is wrapped in `deviceOperation` instead. It also goes in the list in `tests/server/catalogue.test.ts`, which proves that no cost is sent to a Device.
- **Something that needs an approver at the counter** asks for their PIN with `AskApproval` in `src/app/sell/ask-approval.tsx`. Its entry carries the `Approval` that gives, the server checks it with `isByAnApprover`, and the table keeps who it was. Unlocking a PIN is the example to follow.
- **Something a Device records**, such as a Sale, never gets a request of its own. It is added to the outgoing queue in `src/app/sell/outgoing-queue.ts`, with or without internet, and `recordEntries` records it once however often it is sent.
- **A table a Store owns** gets a `store_id` and the `storeSeparation` policy in `src/db/schema.ts`. Run `npm run db:generate`, then grant `shop_os_app` only the rights it needs in a custom migration (`npx drizzle-kit generate --custom`). The store separation tests find the table by themselves, and need `newOwnerWithRecords` to put a row in it.
- **A reference between two tables a Store owns** must include `store_id` in the foreign key. Postgres ignores row-level security when it checks foreign keys, so an ID alone could point into another Store.
- **A screen that opens without internet** is kept by `src/app/kept-screens.ts` and opened by `public/sw.js`. Only `/sell` is, along with `/offline`, which stands in for every other screen. Nothing is kept under `npm run dev`, so try it with `npm run build` and `npm start`.
- **Words on a screen** go in `src/text/`.
