import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RetryJobDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}
