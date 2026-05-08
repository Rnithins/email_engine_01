import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateSegmentDto } from './dto/create-segment.dto';
import { PreviewSegmentDto } from './dto/preview-segment.dto';
import { UpdateSegmentDto } from './dto/update-segment.dto';
import { SegmentsService } from './segments.service';

type CurrentAuthUser = {
  sub: string;
  workspaceId?: string | null;
};

@ApiTags('Segments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'segments', version: '1' })
export class SegmentsController {
  constructor(private readonly segmentsService: SegmentsService) {}

  @Get()
  list(@CurrentUser() user: CurrentAuthUser) {
    return this.segmentsService.listSegments(user.workspaceId ?? '');
  }

  @Post()
  create(@CurrentUser() user: CurrentAuthUser, @Body() body: CreateSegmentDto) {
    return this.segmentsService.createSegment(user.workspaceId ?? '', user.sub, body);
  }

  @Post('preview')
  preview(@CurrentUser() user: CurrentAuthUser, @Body() body: PreviewSegmentDto) {
    return this.segmentsService.preview(user.workspaceId ?? '', body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: CurrentAuthUser,
    @Param('id') id: string,
    @Body() body: UpdateSegmentDto,
  ) {
    return this.segmentsService.updateSegment(user.workspaceId ?? '', id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.segmentsService.deleteSegment(user.workspaceId ?? '', id);
  }
}
