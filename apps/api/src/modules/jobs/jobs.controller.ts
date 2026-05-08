import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { JobsService } from './jobs.service';
import { RetryJobDto } from './dto/retry-job.dto';

@ApiTags('Jobs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'jobs', version: '1' })
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  listJobs(
    @Query()
    query: PaginationQueryDto & {
      status?: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'PARTIAL_SUCCESS';
      search?: string;
    },
  ) {
    return this.jobsService.listJobs(query);
  }

  @Get('summary')
  summary() {
    return this.jobsService.summary();
  }

  @Get('failed')
  @Roles('ADMIN', 'MANAGER', 'AUDITOR')
  listFailed(@Query() query: PaginationQueryDto) {
    return this.jobsService.listFailedJobs(query);
  }

  @Get('dead-letter')
  @Roles('ADMIN', 'MANAGER')
  listDeadLetters(@Query() query: PaginationQueryDto) {
    return this.jobsService.listDeadLetters(query);
  }

  @Post('dead-letter/:id/recover')
  @Roles('ADMIN', 'MANAGER')
  recoverDeadLetter(
    @Param('id') deadLetterId: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.jobsService.recoverDeadLetter(deadLetterId, user.sub);
  }

  @Post(':id/retry')
  retryJob(
    @Param('id') jobId: string,
    @Body() body: RetryJobDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.jobsService.retryJob(jobId, user.sub, body.reason);
  }

  @Get(':id')
  getJob(@Param('id') id: string) {
    return this.jobsService.getJob(id);
  }
}
