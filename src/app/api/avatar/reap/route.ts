// POST /api/avatar/reap — closes abandoned sessions. For a scheduler/cron.
// Protected by a shared secret: Authorization: Bearer $CRON_SECRET. Disabled if CRON_SECRET is unset.

import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { reapStale } from '@/services/avatar';
import { handleApiError } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      return NextResponse.json({ success: false, error: 'CRON_SECRET is not configured.' }, { status: 503 });
    }
    const given = request.headers.get('authorization') ?? '';
    const expected = `Bearer ${secret}`;
    const a = Buffer.from(given);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const closed = await reapStale();
    return NextResponse.json({ success: true, data: { closed } });
  } catch (err) {
    return handleApiError(err);
  }
}
