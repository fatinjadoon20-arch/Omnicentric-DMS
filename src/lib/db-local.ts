/**
 * db-local.ts
 * Prisma client for the local SQLite database (primary offline-first DB).
 * All app reads and writes go through this client.
 */
import { PrismaClient } from '../generated/prisma-sqlite'
import * as fs from 'fs'
import * as path from 'path'

const DATA_DIR = 'C:/ProgramData/OmnicentricDMS'

// Ensure the data directory exists
if (typeof window === 'undefined') {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true })
    }
  } catch {
    // Ignore if running in browser context
  }
}

const localClientSingleton = () => {
  return new PrismaClient({
    datasources: {
      db: {
        url: process.env.LOCAL_DATABASE_URL ?? `file:${DATA_DIR}/data.db`,
      },
    },
    log: process.env.NODE_ENV === 'development' ? ['error'] : ['error'],
  })
}

declare global {
  var prismaLocal: undefined | ReturnType<typeof localClientSingleton>
}

export const prismaLocal =
  globalThis.prismaLocal ?? localClientSingleton()

if (process.env.NODE_ENV !== 'production') globalThis.prismaLocal = prismaLocal
