import type {
  ContactImportDetail,
  ContactImportPreviewResponse,
  ImportFieldKey,
  ImportFieldMapping,
  ImportFieldValidation,
  ImportMode,
  MergeStrategy,
  StartContactImportResponse,
} from '@platform/shared';
import {
  IMPORT_FIELD_KEYS,
  isEmailLike,
  normalizeImportHeader,
} from '@platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useMemo, useState } from 'react';
import { emailApi } from '../../api/client';
import { useImportJob } from '../../hooks/contacts/useImportJob';
import { contactImportApi } from '../../services/contact-import.api';
import {
  ACTIVE_IMPORT_STATUSES,
  importsQueryKeys,
  importsService,
} from '../../services/imports.api';
import { useUiStore } from '../../store/ui-store';
import { Panel } from '../panel';
import { StatusPill } from '../status-pill';
import { UploadDropzone } from '../upload/upload-dropzone';
import { ProgressRing } from './progress-ring';

interface EmailTemplateSummary {
  id: string;
  name: string;
}

const FIELD_LABELS: Record<ImportFieldKey, { label: string; required?: boolean }> = {
  email: { label: 'Email', required: true },
  first_name: { label: 'First name' },
  last_name: { label: 'Last name' },
  phone: { label: 'Phone' },
  company: { label: 'Company' },
  external_id: { label: 'External ID' },
};

type WizardStep = 1 | 2 | 3 | 4;

function downloadCsv(fileName: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function evaluateEmailMapping(
  header: string | undefined,
  previewRows: Array<Record<string, string>>,
): ImportFieldValidation {
  if (!header) {
    return {
      mappedHeader: null,
      sampleSize: 0,
      validCount: 0,
      confidence: 0,
      isValid: false,
      sampleValues: [],
      error: 'Required email column is not mapped.',
    };
  }

  const normalizedHeader = normalizeImportHeader(header);
  const values = previewRows
    .map((row) => {
      const entry = Object.entries(row).find(
        ([key]) => normalizeImportHeader(key) === normalizedHeader,
      );
      return entry?.[1]?.trim() ?? '';
    })
    .filter(Boolean);

  if (!values.length) {
    return {
      mappedHeader: header,
      sampleSize: 0,
      validCount: 0,
      confidence: 0,
      isValid: false,
      sampleValues: [],
      error: 'This column does not contain any values in the preview sample.',
    };
  }

  const validValues = values.filter((value) => isEmailLike(value));
  const confidence = validValues.length / values.length;

  if (confidence < 0.7) {
    return {
      mappedHeader: header,
      sampleSize: values.length,
      validCount: validValues.length,
      confidence: Number(confidence.toFixed(2)),
      isValid: false,
      sampleValues: validValues.slice(0, 5),
      error: 'This column does not appear to contain valid email addresses.',
    };
  }

  return {
    mappedHeader: header,
    sampleSize: values.length,
    validCount: validValues.length,
    confidence: Number(confidence.toFixed(2)),
    isValid: true,
    sampleValues: validValues.slice(0, 5),
  };
}

function getSummary(detail?: ContactImportDetail | null) {
  return (
    detail?.stats?.summary ?? {
      successfullyImported: detail?.importedRows ?? 0,
      invalidEmails: detail?.invalidRows ?? 0,
      duplicateEmails: detail?.duplicateRows ?? 0,
      emptyRowsSkipped: 0,
      missingRequiredFields: 0,
      failedRows: (detail?.invalidRows ?? 0) + (detail?.duplicateRows ?? 0),
      processedRows: detail?.processedRows ?? 0,
    }
  );
}

function getProgressPercentage(
  detail: ContactImportDetail | undefined,
  livePercentage: number | undefined,
) {
  if (typeof livePercentage === 'number' && Number.isFinite(livePercentage)) {
    return Math.max(0, Math.min(100, Math.round(livePercentage)));
  }

  if (!detail) {
    return 0;
  }

  if (detail.totalRows > 0 && detail.processedRows > 0) {
    return Math.max(
      0,
      Math.min(100, Math.round((detail.processedRows / Math.max(detail.totalRows, 1)) * 100)),
    );
  }

  if (detail.status === 'COMPLETED' || detail.status === 'PARTIAL_SUCCESS') {
    return 100;
  }

  return 0;
}

export function ImportWizard() {
  const queryClient = useQueryClient();
  const uploadProgress = useUiStore((state) => state.uploadProgress);
  const setUploadProgress = useUiStore((state) => state.setUploadProgress);
  const notify = useUiStore((state) => state.notify);
  const [step, setStep] = useState<WizardStep>(1);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ContactImportPreviewResponse | null>(null);
  const [queuedImport, setQueuedImport] = useState<StartContactImportResponse | null>(null);
  const [fieldMapping, setFieldMapping] = useState<ImportFieldMapping>({});
  const [templateId, setTemplateId] = useState('');
  const [autoSend, setAutoSend] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [mode, setMode] = useState<ImportMode>('UPSERT');
  const [mergeStrategy, setMergeStrategy] = useState<MergeStrategy>('KEEP_EXISTING');

  const templatesQuery = useQuery({
    queryKey: ['email-templates'],
    queryFn: async () => (await emailApi.templates()).data as EmailTemplateSummary[],
  });

  const emailValidation = useMemo(
    () => evaluateEmailMapping(fieldMapping.email, preview?.previewRows ?? []),
    [fieldMapping.email, preview?.previewRows],
  );

  const previewMutation = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new Error('Please select a file');
      }

      const formData = new FormData();
      formData.append('file', file);

      const response = await contactImportApi.preview(formData, setUploadProgress);
      return response.data;
    },
    onSuccess: (response) => {
      setPreview(response);
      setFieldMapping(response.suggestedMappings ?? {});
      setStep(2);
      notify('Preview ready', 'Column detection completed. Review the recommended mappings.');
    },
    onError: (error) => {
      notify(
        'Preview failed',
        error instanceof Error ? error.message : 'The file preview could not be generated.',
      );
    },
  });

  const startImportMutation = useMutation({
    mutationFn: async () => {
      if (!preview) {
        throw new Error('Preview data is required before starting an import.');
      }

      const response = await contactImportApi.startImport({
        importId: preview.importId,
        fieldMapping,
        templateId: templateId || undefined,
        autoSend,
        scheduleAt: scheduleAt || undefined,
        mode,
        mergeStrategy,
      });

      return response.data;
    },
    onSuccess: async (response) => {
      setQueuedImport(response);
      setStep(4);
      notify('Import queued', 'The file passed validation and is now being processed.');
      await queryClient.invalidateQueries({ queryKey: importsQueryKeys.all });
    },
    onError: (error) => {
      notify(
        'Import validation failed',
        error instanceof Error ? error.message : 'The import could not be queued.',
      );
    },
  });

  const importDetailQuery = useQuery({
    queryKey: importsQueryKeys.detail(queuedImport?.importId ?? ''),
    queryFn: () => importsService.getById(queuedImport?.importId ?? ''),
    enabled: Boolean(queuedImport?.importId),
    refetchInterval: (query) =>
      query.state.data?.status &&
      ACTIVE_IMPORT_STATUSES.includes(query.state.data.status)
        ? 2500
        : false,
  });

  const liveProgress = useImportJob([
    importDetailQuery.data?.jobId ?? queuedImport?.jobId ?? null,
  ]);
  const activeProgress = queuedImport?.jobId
    ? liveProgress[queuedImport.jobId]
    : undefined;

  const exportFailedRowsMutation = useMutation({
    mutationFn: async () => {
      if (!queuedImport?.importId) {
        throw new Error('No import is available for failed-row export.');
      }

      const content = await importsService.exportFailedRows(queuedImport.importId);
      return {
        importId: queuedImport.importId,
        content,
      };
    },
    onSuccess: ({ importId, content }) => {
      downloadCsv(`import-${importId}-failed-rows.csv`, content);
      notify('Failed rows exported', 'The remediation CSV is ready to download.');
    },
  });

  const retryMutation = useMutation({
    mutationFn: async () => {
      if (!queuedImport?.importId) {
        throw new Error('No import is available to retry.');
      }

      await importsService.retry(queuedImport.importId);
      return queuedImport.importId;
    },
    onSuccess: async () => {
      notify('Retry queued', 'The import has been reset and queued again.');
      await queryClient.invalidateQueries({ queryKey: importsQueryKeys.all });
      await importDetailQuery.refetch();
    },
  });

  const detail = importDetailQuery.data;
  const summary = getSummary(detail);
  const currentStatus = detail?.status ?? queuedImport?.status ?? 'QUEUED';
  const progressPercentage = getProgressPercentage(detail, activeProgress?.percentage);
  const isWaitingForWorker =
    currentStatus === 'QUEUED' && (detail?.processedRows ?? 0) === 0 && !activeProgress;
  const statusMessage = isWaitingForWorker
    ? 'Waiting for the background worker to claim this job.'
    : currentStatus === 'PROCESSING'
      ? 'The import is actively processing and live progress will update here.'
      : currentStatus === 'PAUSED'
        ? 'Processing is paused. Resume the import from the imports history if needed.'
        : currentStatus === 'FAILED'
          ? 'The import failed before completion. Review failed rows or retry the import.'
          : currentStatus === 'PARTIAL_SUCCESS'
            ? 'The import completed with some row-level issues.'
            : currentStatus === 'COMPLETED'
              ? 'The import completed successfully.'
              : 'The import has been queued.';

  const resetWizard = () => {
    setStep(1);
    setFile(null);
    setPreview(null);
    setQueuedImport(null);
    setFieldMapping({});
    setTemplateId('');
    setAutoSend(false);
    setScheduleAt('');
    setMode('UPSERT');
    setMergeStrategy('KEEP_EXISTING');
    setUploadProgress(0);
  };

  const onPreviewSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    previewMutation.mutate();
  };

  return (
    <div className="grid gap-6 2xl:grid-cols-[1.45fr_0.95fr]">
      <Panel title="Contacts Import Wizard" eyebrow="Smart mapping and validation">
        <div className="space-y-6">
          <StepRail currentStep={step} />

          {step === 1 ? (
            <form className="space-y-6" onSubmit={onPreviewSubmit}>
              <UploadDropzone
                onFileSelected={(nextFile) => {
                  setFile(nextFile);
                  setUploadProgress(0);
                }}
              />

              {file ? (
                <div className="rounded-2xl border border-black/5 p-4 dark:border-white/10">
                  <p className="font-medium">{file.name}</p>
                  <p className="text-sm text-ash/70 dark:text-mist/70">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
              ) : null}

              <div className="rounded-2xl bg-black/5 p-4 dark:bg-white/5">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span>Upload progress</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-copper transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={!file || previewMutation.isPending}
                  className="rounded-2xl bg-ink px-5 py-3 font-medium text-mist disabled:opacity-50 dark:bg-copper dark:text-ink"
                >
                  {previewMutation.isPending ? 'Analyzing columns...' : 'Analyze file'}
                </button>
              </div>
            </form>
          ) : null}

          {step === 2 && preview ? (
            <div className="space-y-6">
              <div className="rounded-[24px] border border-black/10 bg-black/[0.03] p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-xs uppercase tracking-[0.2em] text-copper">Detection outcome</p>
                <p className="mt-2 text-sm text-ash/70 dark:text-mist/70">
                  The wizard sampled the uploaded file and scored likely mappings. The required
                  email field must validate above 70% email-like samples before you can continue.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {IMPORT_FIELD_KEYS.map((field) => (
                  <label
                    key={field}
                    className="rounded-[24px] border border-black/10 p-4 dark:border-white/10"
                  >
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium">{FIELD_LABELS[field].label}</p>
                        <p className="text-xs text-ash/60 dark:text-mist/60">
                          {FIELD_LABELS[field].required ? 'Required' : 'Optional'}
                        </p>
                      </div>
                      {preview.suggestedMappings[field] ? (
                        <span className="rounded-full bg-copper/15 px-3 py-1 text-xs font-medium text-copper">
                          Recommended
                        </span>
                      ) : null}
                    </div>

                    <select
                      value={fieldMapping[field] ?? ''}
                      onChange={(event) =>
                        setFieldMapping((current) => ({
                          ...current,
                          [field]: event.target.value || undefined,
                        }))
                      }
                      className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3 text-sm"
                    >
                      <option value="">Not mapped</option>
                      {preview.headers.map((header) => (
                        <option key={header} value={header}>
                          {header}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>

              <div className="rounded-[24px] border border-black/10 bg-white/60 p-4 dark:border-white/10 dark:bg-white/5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-copper">Email validation</p>
                    <p className="mt-2 text-sm text-ash/70 dark:text-mist/70">
                      {emailValidation.isValid
                        ? `Detected ${emailValidation.validCount} valid email-like samples out of ${emailValidation.sampleSize}.`
                        : emailValidation.error}
                    </p>
                  </div>
                  <ProgressRing
                    value={emailValidation.confidence * 100}
                    tone={emailValidation.isValid ? 'moss' : 'copper'}
                    label="email"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-2xl border border-black/10 px-5 py-3 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!emailValidation.isValid}
                  onClick={() => setStep(3)}
                  className="rounded-2xl bg-ink px-5 py-3 font-medium text-mist disabled:opacity-50 dark:bg-copper dark:text-ink"
                >
                  Continue to validation preview
                </button>
              </div>
            </div>
          ) : null}

          {step === 3 && preview ? (
            <div className="space-y-6">
              <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
                <div className="rounded-[24px] border border-black/10 p-4 dark:border-white/10">
                  <p className="text-xs uppercase tracking-[0.2em] text-copper">Validation preview</p>
                  <p className="mt-2 text-sm text-ash/70 dark:text-mist/70">
                    The selected email column passed the sample check with{' '}
                    {Math.round(emailValidation.confidence * 100)}% confidence.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {emailValidation.sampleValues.length ? (
                      emailValidation.sampleValues.map((sample) => (
                        <span
                          key={sample}
                          className="rounded-full border border-moss/30 px-3 py-1 text-xs text-moss"
                        >
                          {sample}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-ash/70 dark:text-mist/70">
                        No email samples were detected.
                      </span>
                    )}
                  </div>

                  {(preview.warnings.length || !emailValidation.isValid) && (
                    <div className="mt-4 rounded-2xl border border-copper/30 bg-copper/10 p-4 text-sm text-copper">
                      {[...preview.warnings, emailValidation.error]
                        .filter(Boolean)
                        .map((warning) => (
                          <p key={warning}>{warning}</p>
                        ))}
                    </div>
                  )}
                </div>

                <div className="rounded-[24px] border border-black/10 p-4 dark:border-white/10">
                  <p className="text-xs uppercase tracking-[0.2em] text-copper">Selected mappings</p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {IMPORT_FIELD_KEYS.map((field) => (
                      <div
                        key={field}
                        className="rounded-2xl border border-black/10 px-4 py-3 text-sm dark:border-white/10"
                      >
                        <p className="text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">
                          {FIELD_LABELS[field].label}
                        </p>
                        <p className="mt-1 font-medium">{fieldMapping[field] || '--'}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] border border-black/10 p-4 dark:border-white/10">
                <div className="mb-3 flex items-center justify-between gap-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-copper">Sample rows</p>
                  <span className="text-sm text-ash/70 dark:text-mist/70">
                    First {preview.previewRows.length} sampled rows
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-black/10 dark:border-white/10">
                        {preview.headers.slice(0, 6).map((header) => (
                          <th key={header} className="px-3 py-2 font-medium">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.previewRows.map((row, index) => (
                        <tr key={index} className="border-b border-black/5 dark:border-white/5">
                          {preview.headers.slice(0, 6).map((header) => (
                            <td key={header} className="px-3 py-2">
                              {row[header] || '--'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <label className="block space-y-2">
                  <span className="text-sm font-medium">Import mode</span>
                  <select
                    value={mode}
                    onChange={(event) => setMode(event.target.value as ImportMode)}
                    className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
                  >
                    <option value="UPSERT">Upsert</option>
                    <option value="INSERT_ONLY">Insert only</option>
                    <option value="UPDATE_ONLY">Update only</option>
                  </select>
                </label>

                <label className="block space-y-2">
                  <span className="text-sm font-medium">Merge strategy</span>
                  <select
                    value={mergeStrategy}
                    onChange={(event) => setMergeStrategy(event.target.value as MergeStrategy)}
                    className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
                  >
                    <option value="KEEP_EXISTING">Keep existing</option>
                    <option value="OVERWRITE_EXISTING">Overwrite existing</option>
                    <option value="MOST_RECENT">Most recent</option>
                  </select>
                </label>

                <label className="block space-y-2">
                  <span className="text-sm font-medium">Email template</span>
                  <select
                    value={templateId}
                    onChange={(event) => setTemplateId(event.target.value)}
                    className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
                  >
                    <option value="">No template</option>
                    {(templatesQuery.data ?? []).map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-2">
                  <span className="text-sm font-medium">Schedule follow-up send</span>
                  <input
                    value={scheduleAt}
                    onChange={(event) => setScheduleAt(event.target.value)}
                    type="datetime-local"
                    className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
                  />
                </label>

                <label className="lg:col-span-2 flex items-center gap-3 rounded-2xl border border-black/10 px-4 py-3">
                  <input
                    checked={autoSend}
                    onChange={(event) => setAutoSend(event.target.checked)}
                    type="checkbox"
                    className="h-4 w-4"
                  />
                  <span className="text-sm">
                    Auto-create email campaign after processing completes
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-2xl border border-black/10 px-5 py-3 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!emailValidation.isValid || startImportMutation.isPending}
                  onClick={() => startImportMutation.mutate()}
                  className="rounded-2xl bg-ink px-5 py-3 font-medium text-mist disabled:opacity-50 dark:bg-copper dark:text-ink"
                >
                  {startImportMutation.isPending ? 'Queueing import...' : 'Start import'}
                </button>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-6">
              <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
                <div className="rounded-[24px] border border-black/10 p-4 dark:border-white/10">
                  <div className="flex justify-center">
                    <ProgressRing
                      value={progressPercentage}
                      tone={
                        currentStatus === 'FAILED'
                          ? 'copper'
                          : currentStatus === 'COMPLETED' || currentStatus === 'PARTIAL_SUCCESS'
                            ? 'moss'
                            : 'sea'
                      }
                      size={120}
                      label="progress"
                    />
                  </div>
                  <div className="mt-4 text-center">
                    <p className="text-xs uppercase tracking-[0.2em] text-copper">Import status</p>
                    <div className="mt-2 flex justify-center">
                      <StatusPill status={currentStatus} />
                    </div>
                    <p className="mt-3 text-sm text-ash/70 dark:text-mist/70">{statusMessage}</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <SummaryCard
                    label="Successfully Imported"
                    value={summary.successfullyImported}
                    tone="moss"
                  />
                  <SummaryCard
                    label="Invalid Emails"
                    value={summary.invalidEmails}
                    tone="copper"
                  />
                  <SummaryCard
                    label="Duplicate Emails"
                    value={summary.duplicateEmails}
                    tone="sea"
                  />
                  <SummaryCard
                    label="Empty Rows Skipped"
                    value={summary.emptyRowsSkipped}
                    tone="sea"
                  />
                  <SummaryCard
                    label="Missing Required Fields"
                    value={summary.missingRequiredFields}
                    tone="copper"
                  />
                  <SummaryCard
                    label="Failed Rows"
                    value={summary.failedRows}
                    tone="copper"
                  />
                </div>
              </div>

              <div className="rounded-[24px] border border-black/10 p-4 dark:border-white/10">
                <p className="text-xs uppercase tracking-[0.2em] text-copper">Execution details</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Metric label="Processed" value={detail?.processedRows ?? 0} />
                  <Metric
                    label="Execution stage"
                    value={isWaitingForWorker ? 'Waiting for worker' : currentStatus.replaceAll('_', ' ')}
                  />
                  <Metric label="Queued import id" value={queuedImport?.importId ?? '--'} mono />
                  <Metric label="Job id" value={queuedImport?.jobId ?? '--'} mono />
                </div>
                <div className="mt-3">
                  <Metric
                    label="Detected email column"
                    value={detail?.fieldMapping?.email ?? fieldMapping.email ?? '--'}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={!queuedImport?.importId || summary.failedRows === 0 || exportFailedRowsMutation.isPending}
                  onClick={() => exportFailedRowsMutation.mutate()}
                  className="rounded-2xl border border-black/10 px-5 py-3 text-sm font-medium disabled:opacity-50"
                >
                  {exportFailedRowsMutation.isPending
                    ? 'Preparing CSV...'
                    : 'Download failed rows CSV'}
                </button>
                <button
                  type="button"
                  disabled={
                    !queuedImport?.importId ||
                    retryMutation.isPending ||
                    !detail ||
                    !['FAILED', 'PARTIAL_SUCCESS', 'CANCELED'].includes(detail.status)
                  }
                  onClick={() => retryMutation.mutate()}
                  className="rounded-2xl bg-ink px-5 py-3 text-sm font-medium text-mist disabled:opacity-50 dark:bg-copper dark:text-ink"
                >
                  {retryMutation.isPending ? 'Retrying...' : 'Retry failed import'}
                </button>
                <button
                  type="button"
                  onClick={resetWizard}
                  className="rounded-2xl border border-black/10 px-5 py-3 text-sm font-medium"
                >
                  Start another import
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </Panel>

      <Panel title="Import Guidance" eyebrow="Reliability notes">
        <div className="space-y-5 text-sm text-ash/75 dark:text-mist/70">
          <div className="rounded-[24px] border border-black/10 bg-black/[0.03] p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <p className="font-medium text-ink dark:text-mist">Why the previous import failed</p>
            <p className="mt-2">
              The legacy flow tried to infer the required email field too late, so a column like
              `Project ID` could be treated as the required email source and invalidate the entire
              batch.
            </p>
          </div>

          <div>
            <p className="font-medium text-ink dark:text-mist">What this wizard does now</p>
            <ul className="mt-2 space-y-2">
              <li>Uploads the file once, samples real rows, and scores likely headers before queueing the job.</li>
              <li>Marks the recommended email column and blocks continuation unless at least 70% of sampled values look like emails.</li>
              <li>Persists your chosen mapping so the background worker validates the same header you approved in the UI.</li>
            </ul>
          </div>

          {preview ? (
            <div className="rounded-[24px] border border-black/10 p-4 dark:border-white/10">
              <p className="font-medium text-ink dark:text-mist">Current recommendation</p>
              <p className="mt-2">
                Recommended email column:{' '}
                <span className="font-semibold">
                  {preview.suggestedMappings.email ?? 'No email field detected'}
                </span>
              </p>
              <p className="mt-1">
                Confidence: {Math.round((preview.confidence.email ?? 0) * 100)}%
              </p>
            </div>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

function StepRail({ currentStep }: { currentStep: WizardStep }) {
  const steps: Array<{ id: WizardStep; label: string }> = [
    { id: 1, label: 'Upload' },
    { id: 2, label: 'Map Fields' },
    { id: 3, label: 'Validate' },
    { id: 4, label: 'Results' },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {steps.map((step) => (
        <div
          key={step.id}
          className={`rounded-[22px] border px-4 py-3 ${
            currentStep === step.id
              ? 'border-copper bg-copper/10'
              : currentStep > step.id
                ? 'border-moss/30 bg-moss/10'
                : 'border-black/10 bg-transparent dark:border-white/10'
          }`}
        >
          <p className="text-xs uppercase tracking-[0.2em] text-copper">Step {step.id}</p>
          <p className="mt-1 font-medium">{step.label}</p>
        </div>
      ))}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'moss' | 'copper' | 'sea';
}) {
  const toneClass =
    tone === 'moss' ? 'text-moss' : tone === 'sea' ? 'text-sea' : 'text-copper';

  return (
    <div className="rounded-[24px] border border-black/10 p-4 dark:border-white/10">
      <p className="text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">{label}</p>
      <p className={`mt-3 font-display text-3xl font-semibold ${toneClass}`}>
        {value.toLocaleString()}
      </p>
    </div>
  );
}

function Metric({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | number;
  mono?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-black/10 px-4 py-3 dark:border-white/10">
      <p className="text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">{label}</p>
      <p className={`mt-1 text-sm ${mono ? 'font-mono' : 'font-medium'}`}>{value}</p>
    </div>
  );
}
