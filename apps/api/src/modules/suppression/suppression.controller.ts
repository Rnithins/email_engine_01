import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateSuppressionEntryDto } from './dto/create-suppression-entry.dto';
import { SuppressionService } from './suppression.service';

type CurrentAuthUser = {
  sub: string;
  workspaceId?: string | null;
};

@ApiTags('Suppression')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'suppression-list', version: '1' })
export class SuppressionController {
  constructor(private readonly suppressionService: SuppressionService) {}

  @Get()
  list(@CurrentUser() user: CurrentAuthUser) {
    return this.suppressionService.list(user.workspaceId ?? '');
  }

  @Post()
  create(
    @CurrentUser() user: CurrentAuthUser,
    @Body() body: CreateSuppressionEntryDto,
  ) {
    return this.suppressionService.create(user.workspaceId ?? '', user.sub, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.suppressionService.remove(user.workspaceId ?? '', id);
  }
}
