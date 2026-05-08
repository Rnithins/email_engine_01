import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateSegmentDto {
  @IsString()
  @MaxLength(128)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: ['DYNAMIC', 'STATIC'], required: false })
  @IsOptional()
  @IsIn(['DYNAMIC', 'STATIC'])
  type?: 'DYNAMIC' | 'STATIC';

  @IsObject()
  definition!: Record<string, unknown>;
}
