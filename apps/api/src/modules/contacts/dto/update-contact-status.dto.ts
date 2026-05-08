import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

export class UpdateContactStatusDto {
  @ApiProperty({
    enum: [
      'SUBSCRIBED',
      'UNSUBSCRIBED',
      'BOUNCED',
      'COMPLAINED',
      'PENDING',
      'DELETED',
    ],
  })
  @IsIn([
    'SUBSCRIBED',
    'UNSUBSCRIBED',
    'BOUNCED',
    'COMPLAINED',
    'PENDING',
    'DELETED',
  ])
  status!: 'SUBSCRIBED' | 'UNSUBSCRIBED' | 'BOUNCED' | 'COMPLAINED' | 'PENDING' | 'DELETED';

  @IsOptional()
  @IsString()
  note?: string;
}
