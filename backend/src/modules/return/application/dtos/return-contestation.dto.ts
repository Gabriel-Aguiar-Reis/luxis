import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator'
import { UUID } from 'crypto'

export class CreateReturnContestationDto {
  @ApiProperty({ example: 'A peça voltou mas eu não tinha devolvido essa.' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string
}

export class ResolveReturnContestationDto {
  @ApiPropertyOptional({ example: 'Peça reenviada no romaneio #12.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string
}

export class ReturnContestationDto {
  @ApiProperty() id: UUID
  @ApiProperty() returnId: UUID
  @ApiProperty() resellerId: UUID
  @ApiProperty() resellerName: string
  @ApiProperty() reason: string
  @ApiProperty({ enum: ['OPEN', 'RESOLVED'] }) status: 'OPEN' | 'RESOLVED'
  @ApiProperty() createdAt: Date
  @ApiProperty({ nullable: true, type: Date }) resolvedAt: Date | null
  @ApiProperty({ nullable: true, type: String }) resolutionNote: string | null
}
