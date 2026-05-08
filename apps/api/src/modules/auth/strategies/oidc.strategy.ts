import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const OpenIdConnectStrategy = require('passport-openidconnect').Strategy;

@Injectable()
export class OidcStrategy extends PassportStrategy(OpenIdConnectStrategy, 'oidc') {
  constructor(configService: ConfigService) {
    const issuer =
      configService.get<string>('auth.oidc.issuer') || 'https://example.invalid';
    const clientId =
      configService.get<string>('auth.oidc.clientId') || 'disabled-oidc-client';
    const clientSecret =
      configService.get<string>('auth.oidc.clientSecret') || 'disabled-oidc-secret';
    const callbackUrl =
      configService.get<string>('auth.oidc.callbackUrl') ||
      'http://localhost:4000/api/v1/auth/oauth/callback';
    super({
      issuer,
      authorizationURL:
        configService.get<string>('auth.oidc.authorizationUrl') ||
        `${issuer}/authorize`,
      tokenURL:
        configService.get<string>('auth.oidc.tokenUrl') || `${issuer}/token`,
      userInfoURL:
        configService.get<string>('auth.oidc.userInfoUrl') || `${issuer}/userinfo`,
      clientID: clientId,
      clientSecret,
      callbackURL: callbackUrl,
      scope: 'openid email profile',
    });
  }

  validate(
    issuer: string,
    profile: {
      id?: string;
      displayName?: string;
      emails?: Array<{ value: string }>;
      name?: { givenName?: string; familyName?: string };
    },
    done: (error: Error | null, user?: unknown) => void,
  ) {
    done(null, {
      issuer,
      oidcSubject: profile.id,
      email: profile.emails?.[0]?.value,
      firstName: profile.name?.givenName ?? profile.displayName?.split(' ')[0] ?? '',
      lastName: profile.name?.familyName ?? profile.displayName?.split(' ').slice(1).join(' ') ?? '',
    });
  }
}
