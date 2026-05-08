import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  Redirect,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateEmailJobDto } from './dto/create-email-job.dto';
import { CreateEmailTemplateDto } from './dto/create-email-template.dto';
import { EmailService } from './email.service';

@ApiTags('Email')
@ApiBearerAuth()
@Controller({ path: 'email', version: '1' })
export class EmailController {
  constructor(private readonly emailService: EmailService) {}

  @UseGuards(JwtAuthGuard)
  @Post('templates')
  createTemplate(@Body() body: CreateEmailTemplateDto) {
    return this.emailService.createTemplate(body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('templates')
  listTemplates() {
    return this.emailService.listTemplates();
  }

  @UseGuards(JwtAuthGuard)
  @Post('campaigns')
  createCampaign(
    @Body() body: CreateEmailJobDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.emailService.createCampaign(body, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('campaigns')
  listCampaigns() {
    return this.emailService.listCampaigns();
  }

  @UseGuards(JwtAuthGuard)
  @Get('campaigns/:id')
  getCampaign(@Param('id') id: string) {
    return this.emailService.getCampaign(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('analytics')
  analytics() {
    return this.emailService.analyticsSummary();
  }

  @Public()
  @Get('track/open/:emailLogId')
  @Header('Content-Type', 'image/gif')
  async trackOpen(@Param('emailLogId') emailLogId: string, @Res() res: Response) {
    await this.emailService.trackOpen(emailLogId);
    const pixel = Buffer.from(
      'R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
      'base64',
    );
    res.send(pixel);
  }

  @Public()
  @Get('track/click/:emailLogId')
  @Redirect()
  async trackClick(
    @Param('emailLogId') emailLogId: string,
    @Query('url') url: string,
  ) {
    const redirectUrl = await this.emailService.trackClick(emailLogId, url);
    return { url: redirectUrl };
  }
}
