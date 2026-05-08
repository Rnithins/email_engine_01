import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ImportsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn([
    'UPLOADING',
    'QUEUED',
    'PROCESSING',
    'PAUSED',
    'COMPLETED',
    'FAILED',
    'PARTIAL_SUCCESS',
    'CANCELED',
  ])
  status?: string;
}
