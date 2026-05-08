import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../../common/prisma.service';

interface TokenPayload {
  sub: string;
  email: string;
  role: string;
  workspaceId?: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    role?: 'ADMIN' | 'MANAGER' | 'OPERATOR' | 'AUDITOR';
  }) {
    const existing = await this.usersService.findByEmail(input.email);
    if (existing) {
      throw new ConflictException('User already exists');
    }

    const passwordHash = await argon2.hash(input.password);
    const user = await this.usersService.createUserWithWorkspace({
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      role: input.role,
    });

    return this.issueSession(user.id, user.email, user.role);
  }

  async login(email: string, password: string) {
    const user = await this.usersService.findByEmail(email);
    if (!user?.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isValid = await argon2.verify(user.passwordHash, password);
    if (!isValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.usersService.ensureDefaultWorkspace(user.id);
    return this.issueSession(user.id, user.email, user.role);
  }

  async refresh(refreshToken: string) {
    const payload = await this.verifyRefreshToken(refreshToken);
    const refreshRecord = await this.prisma.refreshToken.findFirst({
      where: {
        userId: payload.sub,
        revokedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!refreshRecord) {
      throw new UnauthorizedException('Refresh token not found');
    }

    const matches = await argon2.verify(refreshRecord.tokenHash, refreshToken);
    if (!matches || refreshRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    await this.prisma.refreshToken.update({
      where: { id: refreshRecord.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.usersService.findById(payload.sub);
    return this.issueSession(user.id, user.email, user.role);
  }

  async logout(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  }

  async completeOidcLogin(profile: {
    email: string;
    firstName: string;
    lastName: string;
    oidcSubject: string;
    issuer: string;
  }) {
    const user = await this.usersService.upsertOidcUser({
      email: profile.email,
      firstName: profile.firstName,
      lastName: profile.lastName,
      oidcSubject: profile.oidcSubject,
      oidcProvider: profile.issuer,
    });

    await this.usersService.ensureDefaultWorkspace(user.id);
    return this.issueSession(user.id, user.email, user.role);
  }

  private async issueSession(userId: string, email: string, role: string) {
    const workspaceId = await this.usersService.ensureDefaultWorkspace(userId);
    const payload: TokenPayload = {
      sub: userId,
      email,
      role,
      workspaceId,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('auth.accessSecret') ?? 'dev-access-secret',
      expiresIn: (this.configService.get<string>('auth.accessTtl') ?? '15m') as any,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret:
        this.configService.get<string>('auth.refreshSecret') ?? 'dev-refresh-secret',
      expiresIn: (this.configService.get<string>('auth.refreshTtl') ?? '7d') as any,
    });

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: await argon2.hash(refreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const user = await this.usersService.findById(userId);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        defaultWorkspaceId: user.defaultWorkspaceId,
      },
    };
  }

  private async verifyRefreshToken(refreshToken: string) {
    try {
      return await this.jwtService.verifyAsync<TokenPayload>(refreshToken, {
        secret: this.configService.get<string>('auth.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }
}
