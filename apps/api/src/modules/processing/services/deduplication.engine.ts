import { Injectable } from '@nestjs/common';
import { TransformedContactRow } from './transformation.service';

@Injectable()
export class DeduplicationEngine {
  dedupeBatch(rows: TransformedContactRow[]) {
    const seenEmails = new Set<string>();
    const seenPhones = new Set<string>();
    const seenExternalIds = new Set<string>();
    const seenFuzzyKeys = new Set<string>();
    const uniqueRows: TransformedContactRow[] = [];
    const duplicateErrors: Array<{
      rowNumber: number;
      message: string;
      payload: Record<string, unknown>;
    }> = [];

    for (const row of rows) {
      const fuzzyKey = [row.firstName, row.lastName, row.company]
        .map((value) => (value ?? '').trim().toLowerCase())
        .join('|');
      const isFuzzyCandidate = fuzzyKey.replace(/\|/g, '').length >= 6;

      if (seenEmails.has(row.normalizedEmail)) {
        duplicateErrors.push({
          rowNumber: row.rowNumber,
          message: 'Duplicate email detected within the same batch',
          payload: row.metadata,
        });
        continue;
      }

      if (row.phoneNormalized && seenPhones.has(row.phoneNormalized)) {
        duplicateErrors.push({
          rowNumber: row.rowNumber,
          message: 'Duplicate phone detected within the same batch',
          payload: row.metadata,
        });
        continue;
      }

      if (row.externalId && seenExternalIds.has(row.externalId)) {
        duplicateErrors.push({
          rowNumber: row.rowNumber,
          message: 'Duplicate external ID detected within the same batch',
          payload: row.metadata,
        });
        continue;
      }

      if (isFuzzyCandidate && seenFuzzyKeys.has(fuzzyKey)) {
        duplicateErrors.push({
          rowNumber: row.rowNumber,
          message: 'Potential fuzzy duplicate detected within the same batch',
          payload: row.metadata,
        });
        continue;
      }

      seenEmails.add(row.normalizedEmail);
      if (row.phoneNormalized) {
        seenPhones.add(row.phoneNormalized);
      }
      if (row.externalId) {
        seenExternalIds.add(row.externalId);
      }
      if (isFuzzyCandidate) {
        seenFuzzyKeys.add(fuzzyKey);
      }

      uniqueRows.push(row);
    }

    return { uniqueRows, duplicateErrors };
  }
}
