import Anthropic from '@anthropic-ai/sdk';
import type { ForwardResponse } from './types.js';
export declare const MODEL = "claude-sonnet-4-5-20250929";
export type ActionMode = 'byok' | 'assay-api';
/**
 * Detect which mode to use based on environment variables.
 * Assay API key takes precedence if both are set.
 */
export declare function detectMode(): ActionMode;
/**
 * Get Anthropic SDK client for BYOK mode.
 * Throws if ANTHROPIC_API_KEY is not set.
 */
export declare function getClient(): Anthropic;
/**
 * Verify a code snippet via the Assay API (assay-api mode).
 * One call = one file = one quota unit.
 */
export declare function verifyViaAssayApi(code: string, language: string, context?: string): Promise<ForwardResponse>;
