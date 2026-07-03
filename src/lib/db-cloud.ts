/**
 * db-cloud.ts
 * Prisma client for the Hostinger MySQL cloud database.
 * Used ONLY by the sync engine — never for normal app reads/writes.
 */
import { PrismaClient } from '@prisma/client'

const cloudClientSingleton = () => {
  return new PrismaClient({
    datasources: {
      db: {
        url: process.env.CLOUD_DATABASE_URL,
      },
    },
    log: ['error'],
  })
}

declare global {
  var prismaCloud: undefined | ReturnType<typeof cloudClientSingleton>
}

export const prismaCloud =
  globalThis.prismaCloud ?? cloudClientSingleton()

if (process.env.NODE_ENV !== 'production') globalThis.prismaCloud = prismaCloud
