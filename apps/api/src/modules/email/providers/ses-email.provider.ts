import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailProvider, EmailSendPayload } from './email-provider.interface';

@Injectable()
export class SesEmailProvider implements EmailProvider {
  private readonly client: SESv2Client;
  private readonly fromAddress: string;

  constructor(configService: ConfigService) {
    this.fromAddress = configService.get<string>('email.smtp.from') ?? '';
    this.client = new SESv2Client({
      region: configService.get<string>('email.ses.region'),
      credentials: {
        accessKeyId: configService.get<string>('email.ses.accessKeyId') ?? '',
        secretAccessKey:
          configService.get<string>('email.ses.secretAccessKey') ?? '',
      },
    });
  }

  async send(payload: EmailSendPayload) {
    const result = await this.client.send(
      new SendEmailCommand({
        FromEmailAddress: this.fromAddress,
        Destination: {
          ToAddresses: [payload.to],
        },
        Content: {
          Simple: {
            Subject: { Data: payload.subject },
            Body: {
              Html: { Data: payload.html },
              Text: payload.text ? { Data: payload.text } : undefined,
            },
          },
        },
        EmailTags: Object.entries(payload.headers ?? {}).map(([Name, Value]) => ({
          Name,
          Value,
        })),
      }),
    );

    return { providerMessageId: result.MessageId };
  }
}
