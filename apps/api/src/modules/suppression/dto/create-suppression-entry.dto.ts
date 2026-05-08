import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';

export class CreateSuppressionEntryDto {
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ enum: ['UNSUBSCRIBE', 'BOUNCE', 'COMPLAINT', 'MANUAL'] })
  @IsOptional()
  @IsIn(['UNSUBSCRIBE', 'BOUNCE', 'COMPLAINT', 'MANUAL'])
  reason?: 'UNSUBSCRIBE' | 'BOUNCE' | 'COMPLAINT' | 'MANUAL';

  @ApiPropertyOptional({ enum: ['GLOBAL', 'WORKSPACE'] })
  @IsOptional()
  @IsIn(['GLOBAL', 'WORKSPACE'])
  scope?: 'GLOBAL' | 'WORKSPACE';

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  source?: string;
}
