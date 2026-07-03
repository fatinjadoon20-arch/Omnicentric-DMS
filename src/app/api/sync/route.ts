import { NextResponse } from 'next/server'
import { runSync } from '@/lib/sync-engine'

export const dynamic = 'force-dynamic'

export async function POST() {
  try {
    const result = await runSync()
    return NextResponse.json({ success: true, ...result })
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message ?? 'Sync failed' },
      { status: 500 }
    )
  }
}
