export interface CircuitBreakerOptions {
  failureThreshold: number;
  resetTimeoutMs: number;
}

type State = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreaker {
  private state: State = 'CLOSED';
  private failures = 0;
  private nextAttemptAt = 0;

  constructor(private readonly options: CircuitBreakerOptions) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN' && Date.now() < this.nextAttemptAt) {
      throw new Error('Circuit breaker is open');
    }

    if (this.state === 'OPEN') {
      this.state = 'HALF_OPEN';
    }

    try {
      const result = await operation();
      this.failures = 0;
      this.state = 'CLOSED';
      return result;
    } catch (error) {
      this.failures += 1;
      if (this.failures >= this.options.failureThreshold) {
        this.state = 'OPEN';
        this.nextAttemptAt = Date.now() + this.options.resetTimeoutMs;
      }
      throw error;
    }
  }
}
