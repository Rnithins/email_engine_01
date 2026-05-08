import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const baseUrl =
  process.env.CONTACTS_ENGINE_SMOKE_BASE_URL ?? 'http://localhost:4000/api/v1';
const password = process.env.CONTACTS_ENGINE_SMOKE_PASSWORD ?? 'SmokeTest1234';
const skipPauseResume = process.env.CONTACTS_ENGINE_SMOKE_SKIP_PAUSE === '1';
const pauseRows = Number(process.env.CONTACTS_ENGINE_SMOKE_ROWS ?? '20000');

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const rootDir = path.resolve(scriptDir, '..');
const tmpDir = path.join(rootDir, 'tmp');
const sampleCsvPath = path.join(tmpDir, 'sample-contacts.csv');
const pauseCsvPath = path.join(tmpDir, 'pause-test.csv');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function api(pathname, init = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, init);
  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const error = new Error(`Request failed: ${response.status} ${response.statusText}`);
    error.details = body;
    throw error;
  }

  return body;
}

async function uploadFile(token, pathname) {
  const form = new FormData();
  const blob = new Blob([await fs.readFile(pathname)], { type: 'text/csv' });
  form.set('file', blob, path.basename(pathname));

  return api('/uploads', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });
}

async function pollImport(token, importId, options = {}) {
  const maxAttempts = options.maxAttempts ?? 120;
  const delayMs = options.delayMs ?? 1000;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const current = await api(`/imports/${importId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (['COMPLETED', 'PARTIAL_SUCCESS', 'FAILED', 'PAUSED'].includes(current.status)) {
      return current;
    }

    await sleep(delayMs);
  }

  throw new Error(`Timed out while polling import ${importId}`);
}

async function ensurePauseFixture(rows) {
  await fs.mkdir(tmpDir, { recursive: true });

  const lines = ['email,first name,last name,company'];
  for (let index = 1; index <= rows; index += 1) {
    lines.push(`pause${index}@example.com,Pause${index},Tester,Acme ${index}`);
  }

  await fs.writeFile(pauseCsvPath, `${lines.join('\n')}\n`, 'utf8');
}

async function main() {
  const stamp = Date.now();
  const email = `smoke+${stamp}@example.com`;

  console.log(`Using API: ${baseUrl}`);
  console.log(`Registering user: ${email}`);

  const register = await api('/auth/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      firstName: 'Smoke',
      lastName: 'Runner',
    }),
  });

  const token = register.accessToken;
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const me = await api('/users/me', { headers: { Authorization: `Bearer ${token}` } });
  const tag = await api('/tags', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: `smoke-${stamp}`,
      color: '#0f766e',
    }),
  });

  const segmentDefinition = {
    operator: 'AND',
    rules: [{ field: 'status', value: 'SUBSCRIBED' }],
  };

  const preview = await api('/segments/preview', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      definition: segmentDefinition,
    }),
  });

  const segment = await api('/segments', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: `Subscribed Smoke ${stamp}`,
      description: 'Automated local smoke segment',
      type: 'DYNAMIC',
      definition: segmentDefinition,
    }),
  });

  const suppression = await api('/suppression-list', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: `blocked+${stamp}@example.com`,
      reason: 'MANUAL',
      scope: 'WORKSPACE',
      note: 'Automated local smoke suppression',
    }),
  });

  console.log('Uploading sample CSV');
  const upload = await uploadFile(token, sampleCsvPath);
  const sampleImport = await pollImport(token, upload.importId, {
    maxAttempts: 60,
    delayMs: 750,
  });

  const contacts = await api('/contacts?limit=10', {
    headers: { Authorization: `Bearer ${token}` },
  });

  const firstContactId = contacts.items?.[0]?.id;
  if (!firstContactId) {
    throw new Error('Smoke import completed without a contact to validate');
  }

  await api('/contacts/bulk/tags', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contactIds: [firstContactId],
      tagIds: [tag.id],
    }),
  });

  const updatedContact = await api(`/contacts/${firstContactId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const statusUpdate = await api(`/contacts/${firstContactId}/status`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      status: 'UNSUBSCRIBED',
      note: 'Automated local smoke status change',
    }),
  });

  await api('/contacts/bulk/delete', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contactIds: [firstContactId],
      note: 'Automated local smoke delete',
    }),
  });

  await api('/contacts/bulk/restore', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contactIds: [firstContactId],
      note: 'Automated local smoke restore',
    }),
  });

  const exportResponse = await fetch(`${baseUrl}/contacts/export`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const exportText = await exportResponse.text();

  let pauseResumeSummary = null;
  if (!skipPauseResume && pauseRows > 0) {
    console.log(`Generating ${pauseRows} row pause/resume fixture`);
    await ensurePauseFixture(pauseRows);

    console.log('Uploading large CSV for pause/resume validation');
    const pauseUpload = await uploadFile(token, pauseCsvPath);
    const paused = await api(`/imports/${pauseUpload.importId}/pause`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const pausedImport = await pollImport(token, pauseUpload.importId, {
      maxAttempts: 60,
      delayMs: 500,
    });

    const resumed = await api(`/imports/${pauseUpload.importId}/resume`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const completedImport = await pollImport(token, pauseUpload.importId, {
      maxAttempts: 480,
      delayMs: 500,
    });

    pauseResumeSummary = {
      upload: pauseUpload,
      pausedStatus: paused.status,
      observedStatus: pausedImport.status,
      resumedStatus: resumed.status,
      finalStatus: completedImport.status,
      processedRows: completedImport.processedRows,
      importedRows: completedImport.importedRows,
      invalidRows: completedImport.invalidRows,
    };
  }

  const summary = {
    baseUrl,
    workspaceId: me.defaultWorkspaceId,
    user: register.user.email,
    sampleFlow: {
      tagId: tag.id,
      previewCount: preview.count,
      segmentId: segment.id,
      suppressionId: suppression.id,
      upload,
      importStatus: sampleImport.status,
      processedRows: sampleImport.processedRows,
      importedRows: sampleImport.importedRows,
      duplicateRows: sampleImport.duplicateRows,
      invalidRows: sampleImport.invalidRows,
      contactsCount: contacts.pagination?.total ?? 0,
      firstContactId,
      firstContactTagCount: updatedContact.tags?.length ?? 0,
      firstContactStatus: statusUpdate.status,
      exportBytes: exportText.length,
    },
    pauseResume: pauseResumeSummary,
  };

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  if (error.details) {
    console.error(JSON.stringify(error.details, null, 2));
  }
  process.exitCode = 1;
});
