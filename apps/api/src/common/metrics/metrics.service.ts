import { Injectable } from '@nestjs/common';
import {
  Counter,
  Gauge,
  Histogram,
  Registry,
  collectDefaultMetrics,
} from 'prom-client';

@Injectable()
export class MetricsService {
  private readonly registry = new Registry();

  private readonly httpRequestCounter: Counter<string>;
  private readonly httpRequestDuration: Histogram<string>;
  private readonly queueDepthGauge: Gauge<string>;
  private readonly workerHeartbeatGauge: Gauge<string>;

  constructor() {
    collectDefaultMetrics({ register: this.registry, prefix: 'platform_' });

    this.httpRequestCounter = new Counter({
      name: 'platform_http_requests_total',
      help: 'HTTP requests total',
      labelNames: ['method', 'route', 'status_code'],
      registers: [this.registry],
    });

    this.httpRequestDuration = new Histogram({
      name: 'platform_http_request_duration_seconds',
      help: 'HTTP request duration',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.05, 0.1, 0.3, 0.5, 1, 3, 5],
      registers: [this.registry],
    });

    this.queueDepthGauge = new Gauge({
      name: 'platform_queue_depth',
      help: 'Queue depth',
      labelNames: ['queue_name', 'state'],
      registers: [this.registry],
    });

    this.workerHeartbeatGauge = new Gauge({
      name: 'platform_worker_last_seen_seconds',
      help: 'Worker last heartbeat timestamp in unix seconds',
      labelNames: ['worker_name', 'queue_name'],
      registers: [this.registry],
    });
  }

  recordHttpRequest(
    method: string,
    route: string,
    statusCode: number,
    durationSeconds: number,
  ): void {
    const labels = {
      method,
      route,
      status_code: String(statusCode),
    };
    this.httpRequestCounter.inc(labels);
    this.httpRequestDuration.observe(labels, durationSeconds);
  }

  setQueueDepth(queueName: string, state: string, value: number): void {
    this.queueDepthGauge.set({ queue_name: queueName, state }, value);
  }

  setWorkerHeartbeat(workerName: string, queueName: string, unixTime: number): void {
    this.workerHeartbeatGauge.set(
      { worker_name: workerName, queue_name: queueName },
      unixTime,
    );
  }

  async render(): Promise<string> {
    return this.registry.metrics();
  }

  contentType(): string {
    return this.registry.contentType;
  }
}
