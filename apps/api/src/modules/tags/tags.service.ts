import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { slugify } from '../../common/utils/contacts.util';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';

@Injectable()
export class TagsService {
  constructor(private readonly prisma: PrismaService) {}

  async listTags(workspaceId: string) {
    const tags = await this.prisma.tag.findMany({
      where: { workspaceId },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            contacts: true,
          },
        },
      },
    });

    return tags.map((tag) => ({
      ...tag,
      contactsCount: tag._count.contacts,
    }));
  }

  async createTag(workspaceId: string, actorId: string, dto: CreateTagDto) {
    const slug = slugify(dto.name);
    if (!slug) {
      throw new BadRequestException('Tag name is invalid');
    }

    return this.prisma.tag.create({
      data: {
        workspaceId,
        name: dto.name.trim(),
        slug,
        color: dto.color,
        createdById: actorId,
      },
    });
  }

  async updateTag(workspaceId: string, tagId: string, dto: UpdateTagDto) {
    const existing = await this.prisma.tag.findFirst({
      where: { id: tagId, workspaceId },
    });

    if (!existing) {
      throw new NotFoundException('Tag not found');
    }

    return this.prisma.tag.update({
      where: { id: tagId },
      data: {
        ...(dto.name
          ? {
              name: dto.name.trim(),
              slug: slugify(dto.name),
            }
          : {}),
        ...(dto.color !== undefined ? { color: dto.color } : {}),
      },
    });
  }

  async deleteTag(workspaceId: string, tagId: string) {
    const existing = await this.prisma.tag.findFirst({
      where: { id: tagId, workspaceId },
    });

    if (!existing) {
      throw new NotFoundException('Tag not found');
    }

    await this.prisma.tag.delete({
      where: { id: tagId },
    });

    return { success: true };
  }
}
