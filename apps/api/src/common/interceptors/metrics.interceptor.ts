import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { MetricsService } from '../metrics/metrics.service';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metricsService: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const start = performance.now();

    return next.handle().pipe(
      tap({
        next: () => {
          this.metricsService.recordHttpRequest(
            request.method,
            request.route?.path ?? request.url,
            response.statusCode,
            (performance.now() - start) / 1000,
          );
        },
        error: () => {
          this.metricsService.recordHttpRequest(
            request.method,
            request.route?.path ?? request.url,
            response.statusCode || 500,
            (performance.now() - start) / 1000,
          );
        },
      }),
    );
  }
}
