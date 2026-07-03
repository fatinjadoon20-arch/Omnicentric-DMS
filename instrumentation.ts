/**
 * instrumentation.ts
 *
 * Runs ONCE when the Next.js server starts.
 * On first launch on a new machine:
 *   1. Creates C:/ProgramData/OmnicentricDMS/ directory
 *   2. Pushes the SQLite schema (creates tables)
 *   3. Seeds from Hostinger MySQL if internet is available
 *   4. Falls back to minimal local setup (admin user only) if offline
 */

export async function register() {
  // Only run on Node.js server side, not in the Edge runtime
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const { initializeLocalDatabase } = await import('@/lib/db-init')
  await initializeLocalDatabase()
}
