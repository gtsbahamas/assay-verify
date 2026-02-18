import Anthropic from '@anthropic-ai/sdk';
import type { ForwardResponse } from './types.js';

export const MODEL = 'claude-sonnet-4-5-20250929';

let clientInstance: Anthropic | null = null;

export type ActionMode = 'byok' | 'assay-api';

/**
 * Detect which mode to use based on environment variables.
 * Assay API key takes precedence if both are set.
 */
export function detectMode(): ActionMode {
  const assayKey = process.env.ASSAY_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;

  if (assayKey) return 'assay-api';
  if (anthropicKey) return 'byok';

  throw new Error(
    'No API key found. Set either ASSAY_API_KEY (recommended) or ANTHROPIC_API_KEY.\n' +
    '  - Assay API key: Get one free at https://tryassay.ai\n' +
    '  - Anthropic API key: https://console.anthropic.com'
  );
}

/**
 * Get Anthropic SDK client for BYOK mode.
 * Throws if ANTHROPIC_API_KEY is not set.
 */
export function getClient(): Anthropic {
  if (clientInstance) return clientInstance;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY is not set. Pass it via the anthropic-api-key input.'
    );
  }
  clientInstance = new Anthropic({ apiKey, timeout: 10 * 60 * 1000 });
  return clientInstance;
}

const ASSAY_API_BASE = 'https://api.tryassay.ai';

/**
 * Verify a code snippet via the Assay API (assay-api mode).
 * One call = one file = one quota unit.
 */
export async function verifyViaAssayApi(
  code: string,
  language: string,
  context?: string,
): Promise<ForwardResponse> {
  const apiKey = process.env.ASSAY_API_KEY;
  if (!apiKey) {
    throw new Error('ASSAY_API_KEY is not set. Pass it via the assay-api-key input.');
  }

  const body: Record<string, string> = { code, language };
  if (context) body.context = context;

  const response = await fetch(`${ASSAY_API_BASE}/api/v1/forward`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    let message = `Assay API error (${response.status})`;
    try {
      const parsed = JSON.parse(errorBody);
      if (parsed.error?.message) message = parsed.error.message;
      if (parsed.error?.code === 'quota_exceeded') {
        message = 'Assay API quota exceeded. Upgrade at https://tryassay.ai or switch to BYOK mode with your own Anthropic key.';
      }
      if (parsed.error?.code === 'unauthorized') {
        message = 'Invalid Assay API key. Get a key at https://tryassay.ai';
      }
    } catch {
      // use default message
    }
    throw new Error(message);
  }

  return response.json() as Promise<ForwardResponse>;
}
