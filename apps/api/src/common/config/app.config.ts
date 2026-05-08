export const appConfig = () => ({
  app: {
    name: process.env.APP_NAME ?? 'Upload Email Platform',
    port: Number(process.env.APP_PORT ?? 4000),
    apiPrefix: process.env.API_PREFIX ?? 'api',
    frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost',
  },
  auth: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
    cookieSecret: process.env.COOKIE_SECRET ?? 'dev-cookie-secret',
    oidc: {
      issuer: process.env.OIDC_ISSUER ?? '',
      clientId: process.env.OIDC_CLIENT_ID ?? '',
      clientSecret: process.env.OIDC_CLIENT_SECRET ?? '',
      callbackUrl: process.env.OIDC_CALLBACK_URL ?? '',
      authorizationUrl: process.env.OIDC_AUTHORIZATION_URL ?? '',
      tokenUrl: process.env.OIDC_TOKEN_URL ?? '',
      userInfoUrl: process.env.OIDC_USERINFO_URL ?? '',
    },
  },
  database: {
    url: process.env.DATABASE_URL ?? '',
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  s3: {
    region: process.env.S3_REGION ?? 'us-east-1',
    bucket: process.env.S3_BUCKET ?? 'platform-uploads',
    endpoint: process.env.S3_ENDPOINT || undefined,
    accessKeyId: process.env.S3_ACCESS_KEY ?? '',
    secretAccessKey: process.env.S3_SECRET_KEY ?? '',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  },
  email: {
    provider: process.env.EMAIL_PROVIDER ?? 'smtp',
    rateLimitPerSecond: Number(process.env.EMAIL_RATE_LIMIT_PER_SECOND ?? 20),
    batchSize: Number(process.env.EMAIL_BATCH_SIZE ?? 100),
    smtp: {
      host: process.env.SMTP_HOST ?? 'localhost',
      port: Number(process.env.SMTP_PORT ?? 1025),
      user: process.env.SMTP_USER ?? '',
      pass: process.env.SMTP_PASS ?? '',
      from: process.env.SMTP_FROM ?? 'no-reply@example.com',
    },
    ses: {
      region: process.env.AWS_SES_REGION ?? process.env.S3_REGION ?? 'us-east-1',
      accessKeyId: process.env.AWS_SES_ACCESS_KEY ?? '',
      secretAccessKey: process.env.AWS_SES_SECRET_KEY ?? '',
    },
  },
  processing: {
    batchSize: Number(process.env.PROCESSING_BATCH_SIZE ?? 500),
    heartbeatIntervalMs: Number(process.env.WORKER_HEARTBEAT_INTERVAL_MS ?? 10000),
  },
});
