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
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'
import { longestOfflineDays } from '../offline-limit'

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
    /** When a login on a Device ends unless it is used first, however long `expiresAt` leaves it. Null anywhere else. */
    locksAt: at(),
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
    /** How many days a Device may go on selling without the server. An Owner can only shorten it (ADR-0002). */
    offlineLimitDays: integer().notNull().default(longestOfflineDays),
    createdAt: at().notNull(),
  },
  (table) => [
    check(
      'store_offline_limit_in_range',
      sql`${table.offlineLimitDays} between 1 and ${sql.raw(String(longestOfflineDays))}`,
    ),
    storeSeparation(table.id),
  ],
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
    unique().on(table.storeId, table.id),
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

/**
 * Someone who acts at a Device. An Owner or Manager also has a login, and their name and role are kept with that. A
 * Cashier has none, and is only a name and a PIN (ADR-0003).
 */
export const person = pgTable(
  'person',
  {
    id: id(),
    storeId: uuid()
      .notNull()
      .references(() => store.id),
    /** Null for a Cashier. */
    userId: uuid(),
    /** Only a Cashier's. */
    name: text(),
    /** A new one for each PIN, so that nothing that happened to an earlier one counts against it. */
    pinId: uuid(),
    /** Made by `hashPin`. Null until an Owner or Manager chooses a PIN. */
    pinHash: text(),
    /** Goes up when the PIN is unlocked. Wrong tries, and the lock they lead to, only count in their round. */
    pinRound: integer().notNull().default(0),
    /** How many in a row the server has refused in this round. A Device counts its own, and sends only the lock. */
    pinWrongTries: integer().notNull().default(0),
    pinLockedAt: at(),
    /** A person is deactivated and never deleted, so that what they did still shows who did it. */
    deactivatedAt: at(),
    createdAt: at().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'person_member_fk',
      columns: [table.storeId, table.userId],
      foreignColumns: [member.storeId, member.userId],
    }),
    unique().on(table.storeId, table.id),
    unique().on(table.storeId, table.userId),
    check('person_only_cashier_named_here', sql`(${table.userId} is null) = (${table.name} is not null)`),
    check('person_pin_whole', sql`(${table.pinId} is null) = (${table.pinHash} is null)`),
    check('person_cashier_has_pin', sql`${table.userId} is not null or ${table.pinHash} is not null`),
    storeSeparation(table.storeId),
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

// --- What Devices record. All of it is history, which the app's role can add to and never change. ---
// A Device makes the IDs (ADR-0002), so each is only unique within its Store. Nothing here can then be refused, or
// found out about, because another Store has used the same ID.

export const shift = pgTable(
  'shift',
  {
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    branchId: uuid().notNull(),
    deviceId: uuid().notNull(),
    /** By the Device's clock. */
    openedAt: at().notNull(),
    arrivedAt: at().notNull(),
  },
  (table) => [
    // It includes the Device, so that no Device can sell in another's Shift.
    primaryKey({ name: 'shift_pk', columns: [table.storeId, table.deviceId, table.id] }),
    foreignKey({
      name: 'shift_branch_fk',
      columns: [table.storeId, table.branchId],
      foreignColumns: [branch.storeId, branch.id],
    }),
    foreignKey({
      name: 'shift_device_fk',
      columns: [table.storeId, table.deviceId],
      foreignColumns: [device.storeId, device.id],
    }),
    storeSeparation(table.storeId),
  ],
)

export const sale = pgTable(
  'sale',
  {
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    branchId: uuid().notNull(),
    deviceId: uuid().notNull(),
    shiftId: uuid().notNull(),
    /** The 123 in A-000123. Not unique, because a Sale is never refused, even if its Device has lost count. */
    number: integer().notNull(),
    /** By the Device's clock, which may be wrong. */
    soldAt: at().notNull(),
    /** Null if it was made before Devices knew who was selling. */
    soldBy: uuid(),
    arrivedAt: at().notNull(),
    totalCentavos: centavos().notNull(),
    /** What the buyer handed over, before change. */
    cashReceivedCentavos: centavos().notNull(),
  },
  (table) => [
    primaryKey({ name: 'sale_pk', columns: [table.storeId, table.id] }),
    foreignKey({
      name: 'sale_branch_fk',
      columns: [table.storeId, table.branchId],
      foreignColumns: [branch.storeId, branch.id],
    }),
    // A Shift belongs to its Device, so this keeps the Device right too.
    foreignKey({
      name: 'sale_shift_fk',
      columns: [table.storeId, table.deviceId, table.shiftId],
      foreignColumns: [shift.storeId, shift.deviceId, shift.id],
    }),
    foreignKey({
      name: 'sale_seller_fk',
      columns: [table.storeId, table.soldBy],
      foreignColumns: [person.storeId, person.id],
    }),
    index().on(table.storeId, table.soldAt),
    index().on(table.storeId, table.deviceId, table.number),
    storeSeparation(table.storeId),
  ],
)

/** It has no cost yet, so profit on it is unknown. The Average Cost (ADR-0005) comes with Stock-Ins, in issue 30. */
export const saleLine = pgTable(
  'sale_line',
  {
    id: id(),
    storeId: uuid().notNull(),
    saleId: uuid().notNull(),
    /** Its place in the Sale, from 1. */
    place: integer().notNull(),
    sellingUnitId: uuid().notNull(),
    /** In the Product's smallest unit, so 2 packs of 20 are 40. */
    quantity: integer().notNull(),
    /** What one Selling Unit was sold for, which may no longer be its price. */
    priceCentavos: centavos().notNull(),
    amountCentavos: centavos().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'sale_line_sale_fk',
      columns: [table.storeId, table.saleId],
      foreignColumns: [sale.storeId, sale.id],
    }),
    foreignKey({
      name: 'sale_line_selling_unit_fk',
      columns: [table.storeId, table.sellingUnitId],
      foreignColumns: [sellingUnit.storeId, sellingUnit.id],
    }),
    unique().on(table.storeId, table.saleId, table.place),
    check('sale_line_quantity_positive', sql`${table.quantity} > 0`),
    storeSeparation(table.storeId),
  ],
)

/** Every time a PIN was locked, or unlocked by someone. Giving a new PIN ends a lock too, but is not kept here. */
export const pinEvent = pgTable(
  'pin_event',
  {
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    personId: uuid().notNull(),
    kind: text({ enum: ['locked', 'unlocked'] }).notNull(),
    /** Null when an Owner did it from their own screen. */
    deviceId: uuid(),
    /** Who allowed the unlocking. */
    approvedBy: uuid(),
    /** By the Device's clock, if it was at one. */
    happenedAt: at().notNull(),
    arrivedAt: at().notNull(),
  },
  (table) => [
    primaryKey({ name: 'pin_event_pk', columns: [table.storeId, table.id] }),
    foreignKey({
      name: 'pin_event_person_fk',
      columns: [table.storeId, table.personId],
      foreignColumns: [person.storeId, person.id],
    }),
    foreignKey({
      name: 'pin_event_device_fk',
      columns: [table.storeId, table.deviceId],
      foreignColumns: [device.storeId, device.id],
    }),
    foreignKey({
      name: 'pin_event_approver_fk',
      columns: [table.storeId, table.approvedBy],
      foreignColumns: [person.storeId, person.id],
    }),
    index().on(table.storeId, table.personId),
    check('pin_event_unlocked_by_someone', sql`(${table.kind} = 'unlocked') = (${table.approvedBy} is not null)`),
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
export const personRelations = relations(person, ({ one }) => ({
  login: one(user, { fields: [person.userId], references: [user.id] }),
  membership: one(member, { fields: [person.storeId, person.userId], references: [member.storeId, member.userId] }),
}))
export const pinEventRelations = relations(pinEvent, ({ one }) => ({
  approver: one(person, { fields: [pinEvent.storeId, pinEvent.approvedBy], references: [person.storeId, person.id] }),
}))
export const saleRelations = relations(sale, ({ one, many }) => ({
  device: one(device, { fields: [sale.storeId, sale.deviceId], references: [device.storeId, device.id] }),
  shift: one(shift, {
    fields: [sale.storeId, sale.deviceId, sale.shiftId],
    references: [shift.storeId, shift.deviceId, shift.id],
  }),
  seller: one(person, { fields: [sale.storeId, sale.soldBy], references: [person.storeId, person.id] }),
  lines: many(saleLine),
}))
export const saleLineRelations = relations(saleLine, ({ one }) => ({
  sale: one(sale, { fields: [saleLine.storeId, saleLine.saleId], references: [sale.storeId, sale.id] }),
  sellingUnit: one(sellingUnit, {
    fields: [saleLine.storeId, saleLine.sellingUnitId],
    references: [sellingUnit.storeId, sellingUnit.id],
  }),
}))
