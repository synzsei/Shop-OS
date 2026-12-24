import { relations, sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgPolicy,
  pgRole,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'

/** The role the app connects as. `migrateDatabase` creates it, so migrations only refer to it. */
export const appRole = pgRole('shop_os_app').existing()

/** The Store set by `enterStore` for the current transaction, or null outside one. */
const currentStoreId = sql.raw(`nullif(current_setting('app.store_id', true), '')::uuid`)

/** The person set by `enterAsPerson` for the current transaction, or null outside one. */
const currentUserId = sql.raw(`nullif(current_setting('app.user_id', true), '')::uuid`)

/** The credential set by `enterAsDevice` for the current transaction, or null outside one. */
const currentDeviceCredentialHash = sql.raw(`nullif(current_setting('app.device_credential_hash', true), '')`)

/** Every table a Store owns has this policy. It shows nothing and takes nothing when no Store is set. */
const storeSeparation = (storeId: AnyPgColumn) =>
  pgPolicy('store_separation', { to: appRole, using: sql`${storeId} = ${currentStoreId}` })

const id = () => uuid().primaryKey().defaultRandom()
const at = () => timestamp({ withTimezone: true })
/** Money is always whole centavos. */
const centavos = () => integer()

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
  // For foreign keys that include the Store. It also indexes store_id.
  (table) => [unique().on(table.storeId, table.id), storeSeparation(table.storeId)],
)

export const device = pgTable(
  'device',
  {
    id: id(),
    storeId: uuid().notNull(),
    branchId: uuid().notNull(),
    name: text().notNull(),
    /** Starts every Sale Number the Device gives, such as the A in A-000123. */
    prefix: text().notNull(),
    /** The credential itself is only ever on the Device. */
    credentialHash: text().notNull().unique(),
    registeredBy: uuid()
      .notNull()
      .references(() => user.id),
    registeredAt: at().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'device_branch_fk',
      columns: [table.storeId, table.branchId],
      foreignColumns: [branch.storeId, branch.id],
    }),
    unique().on(table.storeId, table.prefix),
    storeSeparation(table.storeId),
    // A Device has to be recognised before any Store is current.
    pgPolicy('own_device', {
      for: 'select',
      to: appRole,
      using: sql`${currentStoreId} is null and ${table.credentialHash} = ${currentDeviceCredentialHash}`,
    }),
  ],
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

export const product = pgTable(
  'product',
  {
    id: id(),
    storeId: uuid()
      .notNull()
      .references(() => store.id),
    name: text().notNull(),
    category: text(),
    /** What the Owner says one smallest unit costs. Null is unknown, never free. Not yet an Average Cost (ADR-0005). */
    costCentavos: centavos(),
    /** A Product is hidden and never deleted, so that what refers to it stays whole. */
    hiddenAt: at(),
    createdAt: at().notNull(),
  },
  (table) => [
    // For foreign keys that include the Store. It also indexes store_id.
    unique().on(table.storeId, table.id),
    check('product_cost_not_negative', sql`${table.costCentavos} >= 0`),
    storeSeparation(table.storeId),
  ],
)

export const sellingUnit = pgTable(
  'selling_unit',
  {
    id: id(),
    storeId: uuid().notNull(),
    productId: uuid().notNull(),
    /** How many of the Product's smallest unit it holds. */
    size: integer().notNull(),
    priceCentavos: centavos().notNull(),
    createdAt: at().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'selling_unit_product_fk',
      columns: [table.storeId, table.productId],
      foreignColumns: [product.storeId, product.id],
    }),
    unique().on(table.storeId, table.id),
    index().on(table.storeId, table.productId),
    check('selling_unit_size_positive', sql`${table.size} > 0`),
    check('selling_unit_price_not_negative', sql`${table.priceCentavos} >= 0`),
    storeSeparation(table.storeId),
  ],
)

/** History: the app's role can add to it and never change it. */
export const priceChange = pgTable(
  'price_change',
  {
    id: id(),
    storeId: uuid().notNull(),
    sellingUnitId: uuid().notNull(),
    oldPriceCentavos: centavos().notNull(),
    newPriceCentavos: centavos().notNull(),
    changedBy: uuid()
      .notNull()
      .references(() => user.id),
    changedAt: at().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'price_change_selling_unit_fk',
      columns: [table.storeId, table.sellingUnitId],
      foreignColumns: [sellingUnit.storeId, sellingUnit.id],
    }),
    index().on(table.storeId, table.sellingUnitId),
    storeSeparation(table.storeId),
  ],
)

export const productRelations = relations(product, ({ many }) => ({ sellingUnits: many(sellingUnit) }))
export const sellingUnitRelations = relations(sellingUnit, ({ one }) => ({
  product: one(product, {
    fields: [sellingUnit.storeId, sellingUnit.productId],
    references: [product.storeId, product.id],
  }),
}))
