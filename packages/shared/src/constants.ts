export const JOB_STATUSES = [
  'PENDING',
  'PROCESSING',
  'PAUSED',
  'COMPLETED',
  'FAILED',
  'PARTIAL_SUCCESS',
  'CANCELED',
] as const;

export const EMAIL_JOB_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'PARTIAL_SUCCESS',
] as const;

export const USER_ROLES = ['ADMIN', 'MANAGER', 'OPERATOR', 'AUDITOR'] as const;

export const CONTACT_STATUSES = [
  'SUBSCRIBED',
  'UNSUBSCRIBED',
  'BOUNCED',
  'COMPLAINED',
  'PENDING',
  'DELETED',
] as const;

export const IMPORT_STATUSES = [
  'UPLOADING',
  'QUEUED',
  'PROCESSING',
  'PAUSED',
  'COMPLETED',
  'FAILED',
  'PARTIAL_SUCCESS',
  'CANCELED',
] as const;

export const IMPORT_MODES = ['UPSERT', 'INSERT_ONLY', 'UPDATE_ONLY'] as const;

export const MERGE_STRATEGIES = [
  'KEEP_EXISTING',
  'OVERWRITE_EXISTING',
  'MOST_RECENT',
] as const;

export const SUPPRESSION_TYPES = [
  'UNSUBSCRIBE',
  'BOUNCE',
  'COMPLAINT',
  'MANUAL',
] as const;

export const SEGMENT_TYPES = ['DYNAMIC', 'STATIC'] as const;

export const CUSTOM_FIELD_TYPES = [
  'TEXT',
  'NUMBER',
  'BOOLEAN',
  'DATE',
  'JSON',
] as const;

export const QUEUE_NAMES = {
  PROCESSING: 'processing_queue',
  EMAIL: 'email_queue',
  RETRY: 'retry_queue',
  DEAD_LETTER: 'dead_letter_queue',
} as const;
