import { NextResponse } from 'next/server';
import { MODEL_CONFIG, getEnvScope } from '@/lib/ai/config';
import { hasConfiguredGatewayKey } from '@/lib/ai/gateway';
import { isStubModeEnabled } from '@/lib/ai/stub';
import { getRepository } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const repo = getRepository();
  return NextResponse.json({
    ok: true,
    env: getEnvScope(),
    storage: repo.kind,
    model: MODEL_CONFIG.primary,
    hasGatewayKey: hasConfiguredGatewayKey(),
    stubMode: isStubModeEnabled(),
  });
}
