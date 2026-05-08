import { randomUUID } from 'node:crypto';
import Handlebars from 'handlebars';
import {
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EmailJobStatus,
  EmailLogStatus,
  Prisma,
} from '@prisma/client';
import { Logger } from 'nestjs-pino';
import { CircuitBreaker } from '../../common/utils/circuit-breaker';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../common/prisma.service';
import { OutboxService } from '../queue/outbox.service';
import { ProgressPublisherService } from '../realtime/progress-publisher.service';
import { CreateEmailJobDto } from './dto/create-email-job.dto';
import { CreateEmailTemplateDto } from './dto/create-email-template.dto';
import { EmailProvider } from './providers/email-provider.interface';

export const EMAIL_PROVIDER_TOKEN = 'EMAIL_PROVIDER_TOKEN';

@Injectable()
export class EmailService {
  private readonly breaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeoutMs: 30000,
  });

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly outboxService: OutboxService,
    private readonly progressPublisher: ProgressPublisherService,
    private readonly auditService: AuditService,
    private readonly logger: Logger,
    @Inject(EMAIL_PROVIDER_TOKEN) private readonly emailProvider: EmailProvider,
  ) {}

  createTemplate(dto: CreateEmailTemplateDto) {
    return this.prisma.emailTemplate.create({
      data: dto,
    });
  }

  listTemplates() {
    return this.prisma.emailTemplate.findMany({
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createCampaign(dto: CreateEmailJobDto, actorId: string) {
    const totalRecipients = await this.resolveRecipientCount(dto.sourceJobId);

    const campaign = await this.prisma.$transaction(async (tx) => {
      const emailJob = await tx.emailJob.create({
        data: {
          createdById: actorId,
          templateId: dto.templateId,
          sourceJobId: dto.sourceJobId,
          scheduleAt: dto.scheduleAt ? new Date(dto.scheduleAt) : undefined,
          status: dto.scheduleAt ? EmailJobStatus.SCHEDULED : EmailJobStatus.QUEUED,
          totalRecipients,
          rateLimitPerSecond:
            dto.rateLimitPerSecond ??
            this.configService.get<number>('email.rateLimitPerSecond') ??
            20,
          filter: (dto.filter ?? {}) as Prisma.InputJsonValue,
          subjectOverride: dto.subjectOverride,
          idempotencyKey: dto.idempotencyKey ?? randomUUID(),
        },
      });

      await this.outboxService.publishEmailCampaignRequested(
        tx,
        emailJob.id,
        emailJob.scheduleAt ?? undefined,
      );

      await tx.auditLog.create({
        data: {
          actorId,
          jobId: dto.sourceJobId,
          action: 'EMAIL_CAMPAIGN_CREATED',
          entityType: 'email_job',
          entityId: emailJob.id,
          message: 'Email campaign created',
          payload: {
            templateId: dto.templateId,
            scheduleAt: dto.scheduleAt,
          },
        },
      });

      return emailJob;
    });

    return campaign;
  }

  async queueCampaignFromProcessedJob(input: {
    sourceJobId: string;
    templateId: string;
    scheduleAt?: Date;
    createdById: string;
  }) {
    const idempotencyKey = `job:${input.sourceJobId}:template:${input.templateId}`;
    const existing = await this.prisma.emailJob.findUnique({
      where: { idempotencyKey },
    });

    if (existing) {
      return existing;
    }

    return this.prisma.$transaction(async (tx) => {
      const totalRecipients = await tx.contact.count({
        where: { sourceJobId: input.sourceJobId },
      });

      const emailJob = await tx.emailJob.create({
        data: {
          createdById: input.createdById,
          templateId: input.templateId,
          sourceJobId: input.sourceJobId,
          scheduleAt: input.scheduleAt,
          status: input.scheduleAt ? EmailJobStatus.SCHEDULED : EmailJobStatus.QUEUED,
          totalRecipients,
          rateLimitPerSecond:
            this.configService.get<number>('email.rateLimitPerSecond') ?? 20,
          idempotencyKey,
        },
      });

      await this.outboxService.publishEmailCampaignRequested(
        tx,
        emailJob.id,
        input.scheduleAt,
      );

      return emailJob;
    });
  }

  listCampaigns() {
    return this.prisma.emailJob.findMany({
      include: {
        template: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getCampaign(emailJobId: string) {
    const emailJob = await this.prisma.emailJob.findUnique({
      where: { id: emailJobId },
      include: {
        template: true,
        emailLogs: {
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: { contact: true },
        },
      },
    });

    if (!emailJob) {
      throw new NotFoundException('Email job not found');
    }

    return emailJob;
  }

  async processEmailJob(emailJobId: string) {
    const emailJob = await this.prisma.emailJob.findUnique({
      where: { id: emailJobId },
      include: { template: true, createdBy: true },
    });

    if (!emailJob) {
      throw new NotFoundException('Email job not found');
    }

    await this.prisma.emailJob.update({
      where: { id: emailJob.id },
      data: {
        status: EmailJobStatus.PROCESSING,
        startedAt: new Date(),
      },
    });

    let sent = 0;
    let failed = 0;
    let cursor: string | undefined;
    const pageSize = this.configService.get<number>('email.batchSize') ?? 100;
    const total = emailJob.totalRecipients;

    while (true) {
      const contacts = await this.prisma.contact.findMany({
        where: emailJob.sourceJobId ? { sourceJobId: emailJob.sourceJobId } : {},
        orderBy: { id: 'asc' },
        take: pageSize,
        ...(cursor
          ? {
              cursor: { id: cursor },
              skip: 1,
            }
          : {}),
      });

      if (!contacts.length) {
        break;
      }

      for (const contact of contacts) {
        const idempotencyKey = `${emailJob.id}:${contact.id}`;
        const existingLog = await this.prisma.emailLog.findUnique({
          where: { idempotencyKey },
        });

        const terminalStatuses: EmailLogStatus[] = [
          EmailLogStatus.SENT,
          EmailLogStatus.OPENED,
          EmailLogStatus.CLICKED,
        ];
        if (existingLog && terminalStatuses.includes(existingLog.status)) {
          continue;
        }

        const emailLog =
          existingLog ??
          (await this.prisma.emailLog.create({
            data: {
              emailJobId: emailJob.id,
              contactId: contact.id,
              idempotencyKey,
              status: EmailLogStatus.QUEUED,
            },
          }));

        try {
          const rendered = this.renderTemplate(emailJob, contact, emailLog.id);
          const result = await this.breaker.execute(() =>
            this.emailProvider.send({
              to: contact.email,
              subject: rendered.subject,
              html: rendered.html,
              text: rendered.text,
              headers: {
                'x-platform-email-job-id': emailJob.id,
                'x-platform-email-log-id': emailLog.id,
              },
            }),
          );

          sent += 1;
          await this.prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
              status: EmailLogStatus.SENT,
              providerMessageId: result.providerMessageId,
              sentAt: new Date(),
              attemptCount: { increment: 1 },
            },
          });
        } catch (error) {
          failed += 1;
          this.logger.error(
            { err: error, emailJobId: emailJob.id, contactId: contact.id },
            'Email send failed',
          );

          await this.prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
              status: EmailLogStatus.FAILED,
              errorMessage: error instanceof Error ? error.message : 'Unknown email error',
              attemptCount: { increment: 1 },
            },
          });
        }
      }

      cursor = contacts.at(-1)?.id;

      await this.prisma.emailJob.update({
        where: { id: emailJob.id },
        data: {
          sentCount: sent,
          failedCount: failed,
        },
      });

      await this.progressPublisher.publish({
        scope: 'emailJob',
        scopeId: emailJob.id,
        event: 'email.progress',
        payload: {
          emailJobId: emailJob.id,
          status: EmailJobStatus.PROCESSING,
          sent,
          failed,
          total,
          percentage: total ? ((sent + failed) / total) * 100 : 100,
        },
      });
    }

    const finalStatus =
      failed > 0 ? EmailJobStatus.PARTIAL_SUCCESS : EmailJobStatus.COMPLETED;

    await this.prisma.emailJob.update({
      where: { id: emailJob.id },
      data: {
        status: finalStatus,
        completedAt: new Date(),
        sentCount: sent,
        failedCount: failed,
      },
    });

    await this.auditService.createLog({
      actorId: emailJob.createdById,
      jobId: emailJob.sourceJobId ?? undefined,
      action: 'EMAIL_CAMPAIGN_COMPLETED',
      entityType: 'email_job',
      entityId: emailJob.id,
      message: `Email campaign completed with ${sent} sent and ${failed} failed`,
      level: failed > 0 ? 'WARN' : 'INFO',
      payload: { sent, failed },
    });
  }

  async trackOpen(emailLogId: string) {
    await this.prisma.emailLog.update({
      where: { id: emailLogId },
      data: {
        status: EmailLogStatus.OPENED,
        openedAt: new Date(),
      },
    });
  }

  async trackClick(emailLogId: string, url: string) {
    await this.prisma.emailLog.update({
      where: { id: emailLogId },
      data: {
        status: EmailLogStatus.CLICKED,
        clickedAt: new Date(),
      },
    });
    return url;
  }

  async analyticsSummary() {
    const [jobs, logs] = await this.prisma.$transaction([
      this.prisma.emailJob.groupBy({
        by: ['status'],
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
      this.prisma.emailLog.groupBy({
        by: ['status'],
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
    ]);

    return { jobs, logs };
  }

  private async resolveRecipientCount(sourceJobId?: string) {
    return this.prisma.contact.count({
      where: sourceJobId ? { sourceJobId } : undefined,
    });
  }

  private renderTemplate(
    emailJob: {
      id: string;
      sourceJobId: string | null;
      subjectOverride: string | null;
      template: {
        subject: string;
        htmlBody: string;
        textBody: string | null;
      };
    },
    contact: {
      id: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
      company: string | null;
      metadata: Prisma.JsonValue | null;
    },
    emailLogId: string,
  ) {
    const appOrigin = this.configService.get<string>('app.frontendOrigin') ?? 'http://localhost';
    const openTrackingUrl = `${appOrigin}/api/v1/email/track/open/${emailLogId}`;
    const clickBaseUrl = `${appOrigin}/api/v1/email/track/click/${emailLogId}`;

    const context = {
      email: contact.email,
      firstName: contact.firstName ?? '',
      lastName: contact.lastName ?? '',
      company: contact.company ?? '',
      metadata: contact.metadata ?? {},
    };

    const subject = Handlebars.compile(
      emailJob.subjectOverride || emailJob.template.subject,
    )(context);
    const htmlBase = Handlebars.compile(emailJob.template.htmlBody)(context);
    const text = emailJob.template.textBody
      ? Handlebars.compile(emailJob.template.textBody)(context)
      : undefined;

    const htmlWithLinks = htmlBase.replace(
      /href="([^"]+)"/g,
      (_match, url: string) =>
        `href="${clickBaseUrl}?url=${encodeURIComponent(url)}"`,
    );

    return {
      subject,
      html: `${htmlWithLinks}<img src="${openTrackingUrl}" width="1" height="1" alt="" />`,
      text,
    };
  }
}
