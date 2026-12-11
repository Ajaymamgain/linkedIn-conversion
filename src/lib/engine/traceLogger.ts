import type { ApiProduct, ApiTraceEvent } from '../types';
import { LINKEDIN_CONSTANTS } from './constants';

let traceCounter = 100;

export function buildStandardHeaders(): Record<string, string> {
  return {
    Authorization: 'Bearer <OAUTH_ACCESS_TOKEN>',
    'LinkedIn-Version': LINKEDIN_CONSTANTS.API_VERSIONING_HEADER,
    'X-Restli-Protocol-Version': LINKEDIN_CONSTANTS.API_PROTOCOL_VERSION,
    'Content-Type': 'application/json',
  };
}

export function createTraceEvent(params: {
  apiProduct: ApiProduct;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  policyStatus: 'PASS' | 'BLOCKED';
  httpStatus: number;
  summary: string;
  payload: Record<string, unknown>;
  dryRun?: boolean;
  timestampOverride?: string;
}): ApiTraceEvent {
  traceCounter += 1;
  return {
    id: `evt_${Date.now().toString(36)}_${traceCounter}`,
    timestamp: params.timestampOverride ?? new Date().toISOString(),
    apiProduct: params.apiProduct,
    method: params.method,
    endpoint: params.endpoint,
    dryRun: params.dryRun ?? true,
    policyStatus: params.policyStatus,
    httpStatus: params.httpStatus,
    summary: params.summary,
    headers: buildStandardHeaders(),
    payload: params.payload,
  };
}

export function evaluateDevTierWriteGuard(activeWriteAccounts: number): {
  allowed: boolean;
  limit: number;
  message: string;
} {
  const limit = LINKEDIN_CONSTANTS.DEV_TIER_WRITE_ACCOUNT_LIMIT;
  if (activeWriteAccounts > limit) {
    return {
      allowed: false,
      limit,
      message: `Advertising API Development Tier caps write operations at ${limit} ad accounts (+ 1 test account). Mutation blocked in DRY_RUN guardrail.`,
    };
  }
  return {
    allowed: true,
    limit,
    message: `Within Development Tier quota (${activeWriteAccounts}/${limit} write-enabled ad accounts).`,
  };
}
