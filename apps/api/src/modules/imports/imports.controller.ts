import { Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ImportsQueryDto } from './dto/imports-query.dto';
import { ImportsService } from './imports.service';

type CurrentAuthUser = {
  sub?: string;
  workspaceId?: string | null;
};

@ApiTags('Imports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'imports', version: '1' })
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  @Get()
  list(@CurrentUser() user: CurrentAuthUser, @Query() query: ImportsQueryDto) {
    return this.importsService.list(user.workspaceId ?? '', query);
  }

  @Get(':id')
  get(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.importsService.get(user.workspaceId ?? '', id);
  }

  @Patch(':id/pause')
  pause(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.importsService.pause(user.workspaceId ?? '', id);
  }

  @Patch(':id/resume')
  resume(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.importsService.resume(user.workspaceId ?? '', id);
  }

  @Get(':id/errors/export')
  exportFailedRows(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.importsService.exportFailedRows(user.workspaceId ?? '', id);
  }

  @Post(':id/retry')
  retry(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.importsService.retry(user.workspaceId ?? '', id, user.sub ?? null);
  }
}
