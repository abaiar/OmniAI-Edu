import { NextRequest, NextResponse } from 'next/server';
import { portalUrl } from '@/lib/portal-url';

export function GET(request: NextRequest) {
  const origin = new URL(request.url);
  origin.host = request.headers.get('host') || origin.host;
  return NextResponse.redirect(portalUrl('/api-management', origin.origin));
}
