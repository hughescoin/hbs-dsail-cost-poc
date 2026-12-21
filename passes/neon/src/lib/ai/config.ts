import type { AgentRole } from '@/lib/domain/types';

export const MODEL_CONFIG = {
  primary: 'google/gemini-4-neon',
  studentId: 'student-neon',
  passTag: 'pass-neon',
  reasoningByRole: {
    pricing: 'low',
    competitor: 'low',
    negotiation: 'low',
    customer: 'low',
    summarizer: 'low',
  } satisfies Record<AgentRole, 'low' | 'medium'>,
} as const;

export function getEnvScope(): 'production' | 'preview' | 'development' {
  const raw = process.env.VERCEL_ENV?.trim();
  if (raw === 'production') return 'production';
  if (raw === 'preview') return 'preview';
  return 'development';
}

export function buildGatewayTags(runId: string, agentRole: AgentRole): string[] {
  return [
    'hbs-poc',
    MODEL_CONFIG.passTag,
    `run-${runId}`,
    `agent-${agentRole}`,
    `env-${getEnvScope()}`,
  ];
}
