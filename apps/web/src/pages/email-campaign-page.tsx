import { useMutation, useQuery } from '@tanstack/react-query';
import { FormEvent } from 'react';
import { emailApi } from '../api/client';
import { Panel } from '../components/panel';
import { StatusPill } from '../components/status-pill';
import { DataTable } from '../components/tables/data-table';
import { useUiStore } from '../store/ui-store';

export function EmailCampaignPage() {
  const notify = useUiStore((state) => state.notify);
  const templatesQuery = useQuery({
    queryKey: ['email-templates'],
    queryFn: async () => (await emailApi.templates()).data,
  });
  const campaignsQuery = useQuery({
    queryKey: ['email-campaigns'],
    queryFn: async () => (await emailApi.campaigns()).data,
  });

  const templateMutation = useMutation({
    mutationFn: emailApi.createTemplate,
    onSuccess: () => notify('Template saved', 'Template is ready for campaign creation.'),
  });

  const campaignMutation = useMutation({
    mutationFn: emailApi.createCampaign,
    onSuccess: () =>
      notify('Campaign queued', 'The campaign was persisted and scheduled safely.'),
  });

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Create Template" eyebrow="Reusable Content">
        <form
          className="space-y-4"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            templateMutation.mutate({
              name: String(form.get('name')),
              subject: String(form.get('subject')),
              htmlBody: String(form.get('htmlBody')),
              textBody: String(form.get('textBody') || ''),
            });
          }}
        >
          <input name="name" placeholder="Template name" className="w-full rounded-2xl border border-black/10 px-4 py-3" />
          <input name="subject" placeholder="Subject line" className="w-full rounded-2xl border border-black/10 px-4 py-3" />
          <textarea name="htmlBody" placeholder="<h1>Hello {{firstName}}</h1>" rows={8} className="w-full rounded-2xl border border-black/10 px-4 py-3 font-mono text-sm" />
          <textarea name="textBody" placeholder="Hello {{firstName}}" rows={4} className="w-full rounded-2xl border border-black/10 px-4 py-3 font-mono text-sm" />
          <button type="submit" className="rounded-2xl bg-ink px-4 py-3 font-medium text-mist dark:bg-copper dark:text-ink">
            Save template
          </button>
        </form>
      </Panel>

      <Panel title="Create Campaign" eyebrow="Queue Dispatch">
        <form
          className="space-y-4"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            campaignMutation.mutate({
              templateId: String(form.get('templateId')),
              sourceJobId: String(form.get('sourceJobId') || '') || undefined,
              scheduleAt: String(form.get('scheduleAt') || '') || undefined,
              subjectOverride: String(form.get('subjectOverride') || '') || undefined,
              rateLimitPerSecond: Number(form.get('rateLimitPerSecond') || 20),
            });
          }}
        >
          <select name="templateId" className="w-full rounded-2xl border border-black/10 px-4 py-3">
            {(templatesQuery.data ?? []).map((template: any) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
          <input name="sourceJobId" placeholder="Optional source job ID" className="w-full rounded-2xl border border-black/10 px-4 py-3" />
          <input name="subjectOverride" placeholder="Optional subject override" className="w-full rounded-2xl border border-black/10 px-4 py-3" />
          <input name="scheduleAt" type="datetime-local" className="w-full rounded-2xl border border-black/10 px-4 py-3" />
          <input name="rateLimitPerSecond" type="number" defaultValue={20} className="w-full rounded-2xl border border-black/10 px-4 py-3" />
          <button type="submit" className="rounded-2xl bg-ink px-4 py-3 font-medium text-mist dark:bg-copper dark:text-ink">
            Queue campaign
          </button>
        </form>
      </Panel>

      <Panel title="Campaign Ledger" eyebrow="Delivery State" className="xl:col-span-2">
        <DataTable
          columns={['Campaign', 'Template', 'Status', 'Sent', 'Failed']}
          rows={(campaignsQuery.data ?? []).map((campaign: any) => [
            campaign.id.slice(0, 8),
            campaign.template?.name ?? '—',
            <StatusPill key={`${campaign.id}-status`} status={campaign.status} />,
            campaign.sentCount,
            campaign.failedCount,
          ])}
        />
      </Panel>
    </div>
  );
}
