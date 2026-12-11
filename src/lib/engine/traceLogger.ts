import type { ApiProduct, ApiTraceEvent } from '../types';
import { LINKEDIN_CONSTANTS } from './constants';

let traceCounter = 100;

export function buildStandardHeaders(
  extra?: Record<string, string>
): Record<string, string> {
  return {
    Authorization: 'Bearer <ACCESS_TOKEN>',
    'Linkedin-Version': LINKEDIN_CONSTANTS.API_VERSIONING_HEADER,
    'X-Restli-Protocol-Version': LINKEDIN_CONSTANTS.API_PROTOCOL_VERSION,
    'Content-Type': 'application/json',
    ...extra,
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
  headers?: Record<string, string>;
  response?: Record<string, unknown>;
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
    headers: buildStandardHeaders(params.headers),
    payload: params.payload,
    response: params.response,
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
      message: `Development tier can edit at most ${limit} ad accounts you administer, and can create ${LINKEDIN_CONSTANTS.DEV_TIER_TEST_ACCOUNT_CREATE_LIMIT} test ad account. This plan names ${activeWriteAccounts} write accounts, so the simulated write is blocked. Reads are not capped the same way. This limit is an app access tier in the Developer Portal, not a query parameter.`,
    };
  }
  return {
    allowed: true,
    limit,
    message: `Within the Development tier edit cap (${activeWriteAccounts}/${limit} ad accounts). Create limit is ${LINKEDIN_CONSTANTS.DEV_TIER_TEST_ACCOUNT_CREATE_LIMIT} test ad account. There is no sandbox; these calls would hit production.`,
  };
}
