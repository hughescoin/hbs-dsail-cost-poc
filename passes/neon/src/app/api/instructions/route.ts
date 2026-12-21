import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRepository } from '@/lib/db';

export const dynamic = 'force-dynamic';

const CreateInstructionSchema = z.object({
  label: z.string().min(1).max(120).optional().default(''),
  changeNotes: z.string().max(1000).optional().default(''),
  pricingInstructions: z.string().min(10).max(8000),
  negotiationInstructions: z.string().min(10).max(8000),
  buyerInstructions: z.string().min(10).max(8000),
});

export async function GET() {
  try {
    const repo = getRepository();
    const versions = await repo.listInstructionVersions();
    return NextResponse.json({ versions });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load instructions' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateInstructionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid instruction payload', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const repo = getRepository();
    const version = await repo.createInstructionVersion(parsed.data);
    return NextResponse.json({ version }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save instruction version' },
      { status: 500 },
    );
  }
}
