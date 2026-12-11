import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

/**
 * Request metadata captured once per HTTP request. Used by audit writes so
 * services do not need request objects threaded through every call.
 */
export interface RequestContext {
  requestId: string;
  ipAddress?: string;
  userAgent?: string;
  method?: string;
  path?: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function createRequestContext(input: {
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
  method?: string;
  path?: string;
}): RequestContext {
  return {
    requestId: input.requestId?.trim() || randomUUID(),
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    method: input.method,
    path: input.path,
  };
}

export function runWithRequestContext<T>(context: RequestContext, callback: () => T): T {
  return storage.run(context, callback);
}

export function getRequestContext(): RequestContext | undefined {
  return storage.getStore();
}
