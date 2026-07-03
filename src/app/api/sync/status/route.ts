import { NextResponse } from 'next/server'
import { getSyncState, checkConnectivity } from '@/lib/sync-engine'

export const dynamic = 'force-dynamic'

export async function GET() {
  const state = getSyncState()
  const isOnline = await checkConnectivity()
  return NextResponse.json({ ...state, isOnline })
}
