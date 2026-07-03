/**
 * prisma.ts — Primary database client (Local-First Architecture)
 *
 * The app always reads/writes to the local SQLite database.
 * The cloud Hostinger MySQL is only touched by the sync engine (src/lib/sync-engine.ts).
 */
export { prismaLocal as prisma } from './db-local'
