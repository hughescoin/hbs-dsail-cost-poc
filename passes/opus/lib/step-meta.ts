import { getStepMetadata } from 'workflow';

/** Step attempt number, or 1 when a step is called directly (terminal tests). */
export function stepAttempt(): number {
  try {
    return getStepMetadata().attempt;
  } catch {
    return 1;
  }
}
