import { Injectable } from '@nestjs/common';
import {
  normalizeEmail,
  normalizePhone,
} from '../../../common/utils/contacts.util';
import { ValidatedContactRow } from './validation.service';

export interface TransformedContactRow extends ValidatedContactRow {
  email: string;
  normalizedEmail: string;
  phoneNormalized?: string | null;
}

@Injectable()
export class TransformationService {
  transformBatch(rows: ValidatedContactRow[]): TransformedContactRow[] {
    return rows.map((row) => ({
      ...row,
      email: normalizeEmail(row.email),
      normalizedEmail: normalizeEmail(row.email),
      externalId: row.externalId?.trim() || undefined,
      firstName: row.firstName?.trim() || undefined,
      lastName: row.lastName?.trim() || undefined,
      company: row.company?.trim() || undefined,
      phone: row.phone?.trim() || undefined,
      phoneNormalized: normalizePhone(row.phone),
    }));
  }
}
