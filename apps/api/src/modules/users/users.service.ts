import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';

interface CreateUserInput {
  email: string;
  passwordHash?: string;
  firstName: string;
  lastName: string;
  role?: UserRole;
  oidcSubject?: string;
  oidcProvider?: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private slugifyWorkspaceName(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
  }

  private async createWorkspaceForUser(userId: string, label: string) {
    const baseSlug = this.slugifyWorkspaceName(label) || `workspace-${userId.slice(0, 8)}`;
    let slug = baseSlug;
    let suffix = 1;

    while (await this.prisma.workspace.findUnique({ where: { slug } })) {
      suffix += 1;
      slug = `${baseSlug}-${suffix}`;
    }

    const workspace = await this.prisma.workspace.create({
      data: {
        name: label,
        slug,
        members: {
          create: {
            userId,
            role: 'OWNER',
          },
        },
      },
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        defaultWorkspaceId: workspace.id,
      },
    });

    return workspace;
  }

  async createUser(input: CreateUserInput) {
    return this.prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        role: input.role ?? 'OPERATOR',
        oidcSubject: input.oidcSubject,
        oidcProvider: input.oidcProvider,
      },
    });
  }

  async createUserWithWorkspace(input: CreateUserInput) {
    const user = await this.createUser(input);
    await this.createWorkspaceForUser(
      user.id,
      `${input.firstName} ${input.lastName}`.trim() || input.email,
    );
    return this.findById(user.id);
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async listUsers() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        defaultWorkspaceId: true,
        createdAt: true,
      },
    });
  }

  async ensureDefaultWorkspace(userId: string) {
    const user = await this.findById(userId);
    if (user.defaultWorkspaceId) {
      return user.defaultWorkspaceId;
    }

    const workspace = await this.createWorkspaceForUser(
      user.id,
      `${user.firstName} ${user.lastName}`.trim() || user.email,
    );

    return workspace.id;
  }

  async upsertOidcUser(input: {
    email: string;
    firstName: string;
    lastName: string;
    oidcSubject: string;
    oidcProvider: string;
  }) {
    return this.prisma.user.upsert({
      where: { oidcSubject: input.oidcSubject },
      create: {
        email: input.email.toLowerCase(),
        firstName: input.firstName,
        lastName: input.lastName,
        oidcSubject: input.oidcSubject,
        oidcProvider: input.oidcProvider,
      },
      update: {
        email: input.email.toLowerCase(),
        firstName: input.firstName,
        lastName: input.lastName,
        oidcProvider: input.oidcProvider,
      },
    });
  }
}
