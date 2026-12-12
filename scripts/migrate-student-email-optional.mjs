/**
 * One-time migration: student email becomes optional.
 *
 * The old `email_1` index on `students` is unique for every document, so a
 * second student without an email would collide on `null`. This replaces it
 * with `email_unique_when_present`: still unique, but only among students
 * who actually have an email (matches lib/db/models/Student.ts).
 *
 * Safe to run more than once. Uses DATABASE_URL from .env.local by default;
 * pass another env file to target a different database:
 *
 *   node scripts/migrate-student-email-optional.mjs
 *   node scripts/migrate-student-email-optional.mjs .env.production
 */
import fs from 'node:fs'
import path from 'node:path'
import dns from 'node:dns'
import mongoose from 'mongoose'

const envFile = process.argv[2] || '.env.local'
const env = Object.fromEntries(
  fs.readFileSync(path.join(process.cwd(), envFile), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
)
if (!env.DATABASE_URL) throw new Error(`DATABASE_URL missing in ${envFile}`)

// Same Windows resolver fallback as lib/db/mongodb.ts.
const servers = dns.getServers()
if (servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1')) {
  dns.setServers(['1.1.1.1', '8.8.8.8'])
}

await mongoose.connect(env.DATABASE_URL)
const students = mongoose.connection.db.collection('students')

// Empty-string emails would collide with each other under a unique index.
const blanked = await students.updateMany(
  { email: { $in: ['', null] } },
  { $unset: { email: '' } },
)
console.log(`Cleared blank emails on ${blanked.modifiedCount} student(s).`)

const indexes = await students.indexes()
for (const idx of indexes) {
  const isEmailOnly = Object.keys(idx.key).length === 1 && idx.key.email === 1
  if (isEmailOnly && idx.name !== 'email_unique_when_present') {
    await students.dropIndex(idx.name)
    console.log(`Dropped old index ${idx.name}.`)
  }
}

await students.createIndex(
  { email: 1 },
  {
    name: 'email_unique_when_present',
    unique: true,
    partialFilterExpression: { email: { $type: 'string' } },
  },
)
console.log('Index email_unique_when_present is in place.')

await mongoose.disconnect()
