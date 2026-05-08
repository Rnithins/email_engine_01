import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';
import { TagsService } from './tags.service';

type CurrentAuthUser = {
  sub: string;
  workspaceId?: string | null;
};

@ApiTags('Tags')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'tags', version: '1' })
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Get()
  list(@CurrentUser() user: CurrentAuthUser) {
    return this.tagsService.listTags(user.workspaceId ?? '');
  }

  @Post()
  create(@CurrentUser() user: CurrentAuthUser, @Body() body: CreateTagDto) {
    return this.tagsService.createTag(user.workspaceId ?? '', user.sub, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: CurrentAuthUser,
    @Param('id') id: string,
    @Body() body: UpdateTagDto,
  ) {
    return this.tagsService.updateTag(user.workspaceId ?? '', id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.tagsService.deleteTag(user.workspaceId ?? '', id);
  }
}
