import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { createRequestContext, runWithRequestContext } from './request-context';

interface RequestLike {
  ip?: string;
  method?: string;
  originalUrl?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestLike>();
    const requestContext = createRequestContext({
      requestId: firstHeader(request.headers['x-request-id']),
      ipAddress: request.ip,
      userAgent: firstHeader(request.headers['user-agent']),
      method: request.method,
      path: request.originalUrl ?? request.url,
    });
    http.getResponse<{ setHeader: (name: string, value: string) => void }>().setHeader('x-request-id', requestContext.requestId);

    return new Observable((subscriber) =>
      runWithRequestContext(requestContext, () => next.handle().subscribe(subscriber)),
    );
  }
}
