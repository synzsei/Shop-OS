import { Client } from 'pg'
import { migrateDatabase } from '../../src/db/migrate'

/** A Postgres that tests may create databases in. Never production: the named databases are dropped. */
const adminUrl = process.env.TEST_POSTGRES_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres'

type TestDatabase = 'shop_os_test' | 'shop_os_browser_test'

/** The URL the app uses, as its restricted role. */
export function appUrlFor(database: TestDatabase) {
  const url = new URL(adminUrl)
  url.username = 'shop_os_app'
  url.password = 'shop_os_app'
  url.pathname = `/${database}`
  return url.href
}

export async function recreateDatabase(database: TestDatabase) {
  const admin = new Client({ connectionString: adminUrl })
  await admin.connect()
  try {
    await admin.query(`drop database if exists ${database} with (force)`)
    await admin.query(`create database ${database}`)
  } finally {
    await admin.end()
  }
  const ownerUrl = new URL(adminUrl)
  ownerUrl.pathname = `/${database}`
  await migrateDatabase({ ownerUrl: ownerUrl.href, appUrl: appUrlFor(database) })
}
