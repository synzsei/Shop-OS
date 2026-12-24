import { sql } from 'drizzle-orm'
import { type AnyPgColumn, boolean, index, pgPolicy, pgRole, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'

/** The role the app connects as. `migrateDatabase` creates it, so migrations only refer to it. */
export const appRole = pgRole('shop_os_app').existing()

/** The Store set by `enterStore` for the current transaction, or null outside one. */
const currentStoreId = sql.raw(`nullif(current_setting('app.store_id', true), '')::uuid`)

/** The person set by `enterAsPerson` for the current transaction, or null outside one. */
const currentUserId = sql.raw(`nullif(current_setting('app.user_id', true), '')::uuid`)

/** Every table a Store owns has this policy. It shows nothing and takes nothing when no Store is set. */
const storeSeparation = (storeId: AnyPgColumn) =>
  pgPolicy('store_separation', { to: appRole, using: sql`${storeId} = ${currentStoreId}` })

const id = () => uuid().primaryKey().defaultRandom()
const at = () => timestamp({ withTimezone: true })

// --- Logins. These belong to a person, who may belong to several Stores, so they have no store_id. ---

export const user = pgTable('user', {
  id: id(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: at().notNull().defaultNow(),
  updatedAt: at().notNull().defaultNow(),
})

export const session = pgTable(
  'session',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    token: text().notNull().unique(),
    expiresAt: at().notNull(),
    ipAddress: text(),
    userAgent: text(),
    activeStoreId: uuid().references((): AnyPgColumn => store.id),
    createdAt: at().notNull().defaultNow(),
    updatedAt: at().notNull().defaultNow(),
  },
  (table) => [index().on(table.userId)],
)

export const account = pgTable(
  'account',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accountId: text().notNull(),
    providerId: text().notNull(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: at(),
    refreshTokenExpiresAt: at(),
    scope: text(),
    password: text(),
    createdAt: at().notNull().defaultNow(),
    updatedAt: at().notNull().defaultNow(),
  },
  (table) => [index().on(table.userId)],
)

export const verification = pgTable(
  'verification',
  {
    id: id(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: at().notNull(),
    createdAt: at().notNull().defaultNow(),
    updatedAt: at().notNull().defaultNow(),
  },
  (table) => [index().on(table.identifier)],
)

// --- Stores and who belongs to them. Better Auth calls these "organization" and "member" (ADR-0001). ---

export const store = pgTable(
  'store',
  {
    id: id(),
    name: text().notNull(),
    /** Better Auth requires one. We never show it. */
    slug: text().notNull().unique(),
    logo: text(),
    metadata: text(),
    createdAt: at().notNull(),
  },
  (table) => [storeSeparation(table.id)],
)

export const member = pgTable(
  'member',
  {
    id: id(),
    storeId: uuid()
      .notNull()
      .references(() => store.id),
    userId: uuid()
      .notNull()
      .references(() => user.id),
    role: text({ enum: ['owner', 'manager'] }).notNull(),
    createdAt: at().notNull(),
  },
  (table) => [
    unique().on(table.storeId, table.userId),
    index().on(table.userId),
    storeSeparation(table.storeId),
    // Signing in has to find a person's Stores before any Store is current.
    pgPolicy('own_memberships', {
      for: 'select',
      to: appRole,
      using: sql`${currentStoreId} is null and ${table.userId} = ${currentUserId}`,
    }),
  ],
)

// --- What a Store owns. Each table has a store_id and the policy above. ---

export const branch = pgTable(
  'branch',
  {
    id: id(),
    storeId: uuid()
      .notNull()
      .references(() => store.id),
    createdAt: at().notNull(),
  },
  (table) => [index().on(table.storeId), storeSeparation(table.storeId)],
)

/** Better Auth will not start without this table. The app's role has no rights on it until Managers are invited. */
export const invitation = pgTable(
  'invitation',
  {
    id: id(),
    storeId: uuid()
      .notNull()
      .references(() => store.id),
    email: text().notNull(),
    role: text(),
    status: text().notNull(),
    expiresAt: at().notNull(),
    createdAt: at().notNull(),
    inviterId: uuid()
      .notNull()
      .references(() => user.id),
  },
  (table) => [index().on(table.storeId), index().on(table.email), storeSeparation(table.storeId)],
)
