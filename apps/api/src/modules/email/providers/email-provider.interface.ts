export interface EmailSendPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
}

export interface EmailSendResult {
  providerMessageId?: string;
}

export interface EmailProvider {
  send(payload: EmailSendPayload): Promise<EmailSendResult>;
}
