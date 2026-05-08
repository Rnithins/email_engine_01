import type { StartContactImportRequest } from '@platform/shared';
import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { UploadsService } from '../uploads/uploads.service';
import { ContactsService } from './contacts.service';
import { BulkAssignTagsDto } from './dto/bulk-assign-tags.dto';
import { BulkDeleteContactsDto } from './dto/bulk-delete-contacts.dto';
import { ContactQueryDto } from './dto/contact-query.dto';
import { UpdateContactStatusDto } from './dto/update-contact-status.dto';
import { StartContactImportDto } from '../uploads/dto/start-contact-import.dto';

type CurrentAuthUser = {
  sub: string;
  email: string;
  role: string;
  workspaceId?: string | null;
};

@ApiTags('Contacts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'contacts', version: '1' })
export class ContactsController {
  constructor(
    private readonly contactsService: ContactsService,
    private readonly uploadsService: UploadsService,
  ) {}

  @Get()
  listContacts(
    @CurrentUser() user: CurrentAuthUser,
    @Query() query: ContactQueryDto,
  ) {
    return this.contactsService.listContacts(user.workspaceId ?? '', query);
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportContacts(
    @CurrentUser() user: CurrentAuthUser,
    @Query() query: ContactQueryDto,
  ) {
    return this.contactsService.exportContactsCsv(user.workspaceId ?? '', query);
  }

  @Post('upload/preview')
  @ApiOperation({ summary: 'Upload a contacts file and preview smart field mappings' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
      required: ['file'],
    },
  })
  previewUpload(
    @Req() request: Request,
    @CurrentUser() user: CurrentAuthUser,
  ) {
    return this.uploadsService.handlePreview(request, user);
  }

  @Post('upload/import')
  @ApiOperation({ summary: 'Queue a previewed contacts upload after mapping validation' })
  queuePreviewImport(
    @CurrentUser() user: CurrentAuthUser,
    @Body() body: StartContactImportDto,
  ) {
    return this.uploadsService.startImportFromPreview(
      user.workspaceId ?? '',
      user.sub,
      body as StartContactImportRequest,
    );
  }

  @Get(':id')
  getContact(@CurrentUser() user: CurrentAuthUser, @Param('id') id: string) {
    return this.contactsService.getContact(user.workspaceId ?? '', id);
  }

  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: CurrentAuthUser,
    @Param('id') id: string,
    @Body() body: UpdateContactStatusDto,
  ) {
    return this.contactsService.updateStatus(
      user.workspaceId ?? '',
      user.sub,
      id,
      body,
    );
  }

  @Post('bulk/tags')
  assignTags(
    @CurrentUser() user: CurrentAuthUser,
    @Body() body: BulkAssignTagsDto,
  ) {
    return this.contactsService.bulkAssignTags(user.workspaceId ?? '', user.sub, body);
  }

  @Post('bulk/tags/remove')
  unassignTags(
    @CurrentUser() user: CurrentAuthUser,
    @Body() body: BulkAssignTagsDto,
  ) {
    return this.contactsService.bulkUnassignTags(
      user.workspaceId ?? '',
      user.sub,
      body,
    );
  }

  @Post('bulk/delete')
  softDelete(
    @CurrentUser() user: CurrentAuthUser,
    @Body() body: BulkDeleteContactsDto,
  ) {
    return this.contactsService.softDeleteContacts(
      user.workspaceId ?? '',
      user.sub,
      body,
    );
  }

  @Post('bulk/restore')
  restore(
    @CurrentUser() user: CurrentAuthUser,
    @Body() body: BulkDeleteContactsDto,
  ) {
    return this.contactsService.restoreContacts(user.workspaceId ?? '', user.sub, body);
  }
}
