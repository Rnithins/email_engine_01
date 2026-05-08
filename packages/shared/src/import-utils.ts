export const IMPORT_FIELD_KEYS = [
  'email',
  'first_name',
  'last_name',
  'phone',
  'company',
  'external_id',
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELD_KEYS)[number];

export const EMAIL_REGEX_SOURCE = '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$';
export const EMAIL_REGEX = new RegExp(EMAIL_REGEX_SOURCE, 'i');

export const EMAIL_HEADER_CANDIDATES = [
  'email',
  'email_id',
  'email id',
  'e-mail',
  'email address',
  'mail',
  'contact email',
] as const;

export function normalizeImportHeader(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

export function isEmailLike(value: unknown) {
  if (typeof value !== 'string') {
    return false;
  }

  return EMAIL_REGEX.test(value.trim());
}

export function getEmailLikeRatio(values: unknown[]) {
  const sample = values
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(Boolean);

  if (!sample.length) {
    return 0;
  }

  const validCount = sample.filter((value) => isEmailLike(value)).length;
  return validCount / sample.length;
}
