import {
  CONTACT_STATUSES,
  CUSTOM_FIELD_TYPES,
  EMAIL_JOB_STATUSES,
  IMPORT_MODES,
  IMPORT_STATUSES,
  JOB_STATUSES,
  MERGE_STRATEGIES,
  SEGMENT_TYPES,
  SUPPRESSION_TYPES,
  USER_ROLES,
} from './constants';
import { type ImportFieldKey } from './import-utils';

export type JobStatus = (typeof JOB_STATUSES)[number];
export type EmailJobStatus = (typeof EMAIL_JOB_STATUSES)[number];
export type UserRole = (typeof USER_ROLES)[number];
export type ContactStatus = (typeof CONTACT_STATUSES)[number];
export type ImportStatus = (typeof IMPORT_STATUSES)[number];
export type ImportMode = (typeof IMPORT_MODES)[number];
export type MergeStrategy = (typeof MERGE_STRATEGIES)[number];
export type SuppressionType = (typeof SUPPRESSION_TYPES)[number];
export type SegmentType = (typeof SEGMENT_TYPES)[number];
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  defaultWorkspaceId?: string | null;
}

export interface JobProgressPayload {
  jobId: string;
  status: JobStatus;
  processedRows: number;
  successfulRows: number;
  failedRows: number;
  percentage: number;
  message?: string;
}

export interface EmailProgressPayload {
  emailJobId: string;
  status: EmailJobStatus;
  sent: number;
  failed: number;
  total: number;
  percentage: number;
}

export interface UploadJobResponse {
  jobId: string;
  fileId: string;
  status: JobStatus;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
}

export interface TagSummary {
  id: string;
  name: string;
  slug: string;
  color?: string | null;
  contactsCount?: number;
}

export interface ContactSummary {
  id: string;
  email: string;
  normalizedEmail?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  phone?: string | null;
  externalId?: string | null;
  status: ContactStatus;
  deletedAt?: string | null;
  tags?: TagSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface ContactsListResponse {
  items: ContactSummary[];
  pagination: PaginationMeta;
}

export interface ImportErrorSummary {
  id: string;
  rowNumber: number;
  fieldName?: string | null;
  code: string;
  message: string;
  rawRow?: Record<string, unknown> | null;
  normalizedRow?: Record<string, unknown> | null;
  isDuplicate: boolean;
  createdAt: string;
}

export type ImportFieldMapping = Partial<Record<ImportFieldKey, string>>;

export interface ImportFieldConfidence {
  header?: string | null;
  score: number;
}

export interface ImportFieldValidation {
  mappedHeader?: string | null;
  sampleSize: number;
  validCount: number;
  confidence: number;
  isValid: boolean;
  sampleValues: string[];
  error?: string | null;
}

export interface ContactImportPreviewData {
  headers: string[];
  suggestedMappings: ImportFieldMapping;
  confidence: Partial<Record<ImportFieldKey, number>>;
  emailValidation: ImportFieldValidation;
  warnings: string[];
  canProceed: boolean;
  sampleSize: number;
  sampleEmails: string[];
}

export interface ContactImportSummaryStats {
  successfullyImported: number;
  invalidEmails: number;
  duplicateEmails: number;
  emptyRowsSkipped: number;
  missingRequiredFields: number;
  failedRows: number;
  processedRows: number;
}

export interface ContactImportStats {
  preview?: ContactImportPreviewData | null;
  summary?: ContactImportSummaryStats | null;
}

export interface ContactImportSummary {
  id: string;
  jobId?: string | null;
  fileName: string;
  status: ImportStatus;
  totalRows: number;
  processedRows: number;
  importedRows: number;
  duplicateRows: number;
  invalidRows: number;
  mergeStrategy: MergeStrategy;
  fieldMapping?: ImportFieldMapping | null;
  stats?: ContactImportStats | null;
  errors?: ImportErrorSummary[];
  createdAt: string;
  startedAt?: string | null;
  pausedAt?: string | null;
  completedAt?: string | null;
}

export interface ContactImportDetail extends ContactImportSummary {
  workspaceId: string;
  uploadedFileId: string;
  fileChecksum?: string | null;
  fieldMapping?: ImportFieldMapping | null;
  detectedHeaders?: unknown;
  objectKey?: string | null;
  failedRowsObjectKey?: string | null;
  errors: ImportErrorSummary[];
}

export interface ContactImportPreviewResponse {
  importId: string;
  fileId: string;
  headers: string[];
  previewRows: Array<Record<string, string>>;
  suggestedMappings: ImportFieldMapping;
  confidence: Partial<Record<ImportFieldKey, number>>;
  validation: {
    email: ImportFieldValidation;
  };
  warnings: string[];
  canProceed: boolean;
}

export interface StartContactImportRequest {
  importId: string;
  fieldMapping: ImportFieldMapping;
  mode?: ImportMode;
  mergeStrategy?: MergeStrategy;
  templateId?: string;
  autoSend?: boolean;
  scheduleAt?: string;
}

export interface StartContactImportResponse extends UploadJobResponse {
  importId: string;
  validation: {
    email: ImportFieldValidation;
  };
}

export interface SegmentSummary {
  id: string;
  name: string;
  description?: string | null;
  type: SegmentType;
  lastComputedCount: number;
  createdAt: string;
}

export interface SuppressionEntrySummary {
  id: string;
  email: string;
  reason: SuppressionType;
  source?: string | null;
  createdAt: string;
}
