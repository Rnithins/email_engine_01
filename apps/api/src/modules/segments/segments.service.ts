import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { buildSegmentWhere } from '../contacts/contacts-filter.builder';
import { CreateSegmentDto } from './dto/create-segment.dto';
import { PreviewSegmentDto } from './dto/preview-segment.dto';
import { UpdateSegmentDto } from './dto/update-segment.dto';

@Injectable()
export class SegmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listSegments(workspaceId: string) {
    return this.prisma.segment.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSegment(workspaceId: string, actorId: string, dto: CreateSegmentDto) {
    const where = buildSegmentWhere(workspaceId, dto.definition as any);
    const count = await this.prisma.contact.count({ where });

    return this.prisma.segment.create({
      data: {
        workspaceId,
        name: dto.name.trim(),
        description: dto.description,
        type: dto.type ?? 'DYNAMIC',
        definition: dto.definition as Prisma.InputJsonValue,
        lastComputedCount: count,
        createdById: actorId,
      },
    });
  }

  async preview(workspaceId: string, dto: PreviewSegmentDto) {
    const where = buildSegmentWhere(workspaceId, dto.definition as any);
    const count = await this.prisma.contact.count({ where });

    return { count };
  }

  async updateSegment(workspaceId: string, segmentId: string, dto: UpdateSegmentDto) {
    const segment = await this.prisma.segment.findFirst({
      where: { id: segmentId, workspaceId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    const definition = (dto.definition ?? segment.definition) as Record<string, unknown>;
    const count = await this.prisma.contact.count({
      where: buildSegmentWhere(workspaceId, definition as any),
    });

    return this.prisma.segment.update({
      where: { id: segmentId },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.type ? { type: dto.type } : {}),
        ...(dto.definition
          ? { definition: dto.definition as Prisma.InputJsonValue }
          : {}),
        lastComputedCount: count,
      },
    });
  }

  async deleteSegment(workspaceId: string, segmentId: string) {
    const segment = await this.prisma.segment.findFirst({
      where: { id: segmentId, workspaceId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    await this.prisma.segment.delete({
      where: { id: segmentId },
    });

    return { success: true };
  }
}
