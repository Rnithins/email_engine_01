export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function normalizePhone(value?: string | null) {
  if (!value) {
    return null;
  }

  const digits = value.replace(/[^\d+]/g, '');
  return digits || null;
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function splitCsvValues(value?: string | string[]) {
  if (!value) {
    return [];
  }

  const raw = Array.isArray(value) ? value.join(',') : value;
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function escapeCsvValue(value: unknown) {
  const stringValue =
    value === null || value === undefined ? '' : String(value);

  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}
