import { IsObject } from 'class-validator';

export class PreviewSegmentDto {
  @IsObject()
  definition!: Record<string, unknown>;
}
