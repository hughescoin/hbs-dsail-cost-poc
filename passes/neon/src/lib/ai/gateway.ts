import { createGateway } from '@ai-sdk/gateway';
import {
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  generateText,
} from 'ai';
import type { z } from 'zod';
import type { AgentRole } from '@/lib/domain/types';
import { MODEL_CONFIG, buildGatewayTags } from './config';
import { MissingGatewayKeyError } from './errors';
import {
  isStubModeEnabled,
  stubCompetitorResponse,
  stubCustomerTurnResponse,
  stubDaySummaryResponse,
  stubPricingResponse,
  stubVendorTurnResponse,
  type StubCallContext,
} from './stub';

export interface StructuredAgentCallParams<TSchema extends z.ZodType> {
  runId: string;
  agentRole: AgentRole;
  schema: TSchema;
  system: string;
  prompt: string;
  stubContext?: StubCallContext;
}

export interface StructuredAgentCallResult<T> {
  object: T;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  latencyMs: number;
  generationId: string | null;
}

function getGatewayProvider() {
  const apiKey = process.env.AI_GATEWAY_API_KEY?.trim();
  if (!apiKey) {
    throw new MissingGatewayKeyError(
      'AI_GATEWAY_API_KEY is missing. Set it in .env.development.local (locally) or Vercel Environment Variables.',
    );
  }
  return createGateway({ apiKey });
}

export function hasConfiguredGatewayKey(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY?.trim());
}

export async function callStructuredAgent<TSchema extends z.ZodType>(
  params: StructuredAgentCallParams<TSchema>,
): Promise<StructuredAgentCallResult<z.infer<TSchema>>> {
  const startedAt = Date.now();

  if (isStubModeEnabled()) {
    const ctx = params.stubContext ?? { dayNumber: 1 };
    let raw: unknown;
    switch (params.agentRole) {
      case 'pricing':
        raw = stubPricingResponse(ctx);
        break;
      case 'competitor':
        raw = stubCompetitorResponse(ctx);
        break;
      case 'customer':
        raw = stubCustomerTurnResponse(ctx);
        break;
      case 'negotiation':
        raw = stubVendorTurnResponse(ctx);
        break;
      case 'summarizer':
        raw = stubDaySummaryResponse(ctx);
        break;
    }
    const parsed = params.schema.parse(raw);
    return {
      object: parsed,
      inputTokens: 420,
      outputTokens: 95,
      reasoningTokens: 0,
      cacheReadTokens: 180,
      latencyMs: Math.max(1, Date.now() - startedAt),
      generationId: `stub-${params.runId}-${params.agentRole}-${Date.now()}`,
    };
  }

  const gateway = getGatewayProvider();
  const gatewayTags = buildGatewayTags(params.runId, params.agentRole);

  const invokeOnce = async (promptText: string) => {
    const result = await generateText({
      model: gateway(MODEL_CONFIG.primary),
      reasoning: MODEL_CONFIG.reasoningByRole[params.agentRole],
      output: Output.object({ schema: params.schema }),
      maxRetries: 0,
      timeout: { totalMs: 75_000 },
      system: params.system,
      prompt: promptText,
      providerOptions: {
        gateway: {
          zeroDataRetention: true,
          user: MODEL_CONFIG.studentId,
          tags: gatewayTags,
        },
      },
    });

    const meta = result.providerMetadata?.gateway as
      | { generationId?: string }
      | undefined;
    const generationId = meta?.generationId ?? result.response.id ?? null;

    return {
      object: result.output as z.infer<TSchema>,
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
      reasoningTokens: result.usage.outputTokenDetails?.reasoningTokens ?? 0,
      cacheReadTokens: result.usage.inputTokenDetails?.cacheReadTokens ?? 0,
      latencyMs: Math.max(1, Date.now() - startedAt),
      generationId,
    };
  };

  try {
    return await invokeOnce(params.prompt);
  } catch (err) {
    if (
      NoObjectGeneratedError.isInstance(err) ||
      NoOutputGeneratedError.isInstance(err)
    ) {
      // Single schema-repair retry with explicit formatting guidance
      const repairPrompt = `${params.prompt}\n\nIMPORTANT: Your previous response did not match the required JSON schema. Return ONLY a valid JSON object strictly matching every required field and type.`;
      return await invokeOnce(repairPrompt);
    }
    throw err;
  }
}
