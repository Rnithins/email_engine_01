import { Type } from 'class-transformer';
import {
  IsBooleanString,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ContactQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  tagIds?: string;

  @IsOptional()
  @IsString()
  sourceJobId?: string;

  @IsOptional()
  @IsString()
  sourceImportId?: string;

  @IsOptional()
  @IsString()
  domain?: string;

  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @IsOptional()
  @IsIn([
    'SUBSCRIBED',
    'UNSUBSCRIBED',
    'BOUNCED',
    'COMPLAINED',
    'PENDING',
    'DELETED',
  ])
  status?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBooleanString()
  includeDeleted?: string;
}
