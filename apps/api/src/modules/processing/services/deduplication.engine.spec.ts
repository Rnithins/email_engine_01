import { DeduplicationEngine } from './deduplication.engine';

describe('DeduplicationEngine', () => {
  it('keeps the first record and rejects duplicate emails in a batch', () => {
    const engine = new DeduplicationEngine();
    const result = engine.dedupeBatch([
      {
        rowNumber: 2,
        email: 'user@example.com',
        metadata: {},
      } as any,
      {
        rowNumber: 3,
        email: 'user@example.com',
        metadata: {},
      } as any,
    ]);

    expect(result.uniqueRows).toHaveLength(1);
    expect(result.duplicateErrors).toHaveLength(1);
    expect(result.duplicateErrors[0].rowNumber).toBe(3);
  });
});
