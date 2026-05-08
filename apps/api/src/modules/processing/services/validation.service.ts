import {
  EMAIL_HEADER_CANDIDATES,
  type ImportFieldMapping,
  isEmailLike,
  normalizeImportHeader,
} from '@platform/shared';
import { Injectable } from '@nestjs/common';
import sanitizeHtml from 'sanitize-html';
import { ParsedRow } from './parsing.service';

export interface ValidatedContactRow {
  rowNumber: number;
  email: string;
  externalId?: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  phone?: string;
  metadata: Record<string, unknown>;
}

export interface RowValidationError {
  rowNumber: number;
  code: 'INVALID_EMAIL' | 'MISSING_REQUIRED_FIELD';
  fieldName?: string;
  message: string;
  payload: Record<string, unknown>;
  normalizedPayload: Record<string, unknown>;
}

export interface BatchValidationSummary {
  emptyRowsSkipped: number;
  missingRequiredFields: number;
  invalidEmails: number;
  validRows: number;
}

@Injectable()
export class ValidationService {
  validateBatch(
    rows: ParsedRow[],
    options?: {
      fieldMapping?: ImportFieldMapping | null;
    },
  ) {
    const valid: ValidatedContactRow[] = [];
    const errors: RowValidationError[] = [];
    const summary: BatchValidationSummary = {
      emptyRowsSkipped: 0,
      missingRequiredFields: 0,
      invalidEmails: 0,
      validRows: 0,
    };

    for (const row of rows) {
      const sanitized = this.sanitizeRow(row.values);
      if (this.isRowEmpty(sanitized)) {
        summary.emptyRowsSkipped += 1;
        continue;
      }

      const email = this.resolveMappedValue(
        sanitized,
        options?.fieldMapping,
        'email',
        [...EMAIL_HEADER_CANDIDATES, 'mentor email'],
      ).toLowerCase();

      if (!email) {
        errors.push({
          rowNumber: row.rowNumber,
          code: 'MISSING_REQUIRED_FIELD',
          fieldName: 'email',
          message: 'Missing required email field',
          payload: sanitized,
          normalizedPayload: sanitized,
        });
        summary.missingRequiredFields += 1;
        continue;
      }

      if (!isEmailLike(email)) {
        errors.push({
          rowNumber: row.rowNumber,
          code: 'INVALID_EMAIL',
          fieldName: 'email',
          message: 'This row does not contain a valid email address.',
          payload: sanitized,
          normalizedPayload: sanitized,
        });
        summary.invalidEmails += 1;
        continue;
      }

      valid.push({
        rowNumber: row.rowNumber,
        email,
        externalId: this.resolveMappedValue(
          sanitized,
          options?.fieldMapping,
          'external_id',
          ['external_id', 'external id', 'project id', 'id'],
        ),
        firstName: this.resolveMappedValue(
          sanitized,
          options?.fieldMapping,
          'first_name',
          ['first name', 'firstname', 'first_name', 'student name', 'name'],
        ),
        lastName: this.resolveMappedValue(
          sanitized,
          options?.fieldMapping,
          'last_name',
          ['last name', 'lastname', 'last_name'],
        ),
        company: this.resolveMappedValue(
          sanitized,
          options?.fieldMapping,
          'company',
          ['company', 'organization', 'institute', 'department', 'team name'],
        ),
        phone: this.resolveMappedValue(
          sanitized,
          options?.fieldMapping,
          'phone',
          ['phone', 'phone number', 'phone no', 'mobile', 'mentor phone no'],
        ),
        metadata: sanitized,
      });
      summary.validRows += 1;
    }

    return { valid, errors, summary };
  }

  private sanitizeRow(values: Record<string, unknown>) {
    return Object.entries(values).reduce<Record<string, unknown>>((acc, [key, value]) => {
      const normalizedKey = normalizeImportHeader(key);
      acc[normalizedKey] =
        typeof value === 'string'
          ? sanitizeHtml(value.trim(), { allowedTags: [], allowedAttributes: {} })
          : value;
      return acc;
    }, {});
  }

  private pickValue(values: Record<string, unknown>, candidates: string[]) {
    for (const candidate of candidates) {
      const found = values[normalizeImportHeader(candidate)];
      if (typeof found === 'string' && found.trim()) {
        return found.trim();
      }
    }

    return '';
  }

  private resolveMappedValue(
    values: Record<string, unknown>,
    fieldMapping: ImportFieldMapping | null | undefined,
    field: keyof ImportFieldMapping,
    fallbackCandidates: string[],
  ) {
    const mappedHeader = fieldMapping?.[field];
    if (mappedHeader) {
      const found = values[normalizeImportHeader(mappedHeader)];
      if (typeof found === 'string' && found.trim()) {
        return found.trim();
      }
    }

    return this.pickValue(values, fallbackCandidates);
  }

  private isRowEmpty(values: Record<string, unknown>) {
    return Object.values(values).every((value) => {
      if (typeof value === 'string') {
        return value.trim().length === 0;
      }

      return value === null || value === undefined || String(value).trim().length === 0;
    });
  }
}
