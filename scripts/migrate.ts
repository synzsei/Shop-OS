import { migrateDatabase } from '../src/db/migrate'

const { DATABASE_OWNER_URL: ownerUrl, DATABASE_URL: appUrl } = process.env
if (!ownerUrl || !appUrl) throw new Error('Set DATABASE_OWNER_URL and DATABASE_URL')

await migrateDatabase({ ownerUrl, appUrl })
console.log('Database is up to date')
