import { IsInt, IsNumber, IsPositive, Max, Min } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class MarkInstallmentPaidDto {
  @ApiProperty({
    description: 'The number of installments to mark as paid',
    example: 2,
    type: Number,
    required: true
  })
  @IsNumber()
  @IsInt({ message: 'A quantidade de parcelas deve ser um número inteiro.' })
  @IsPositive()
  @Min(1)
  @Max(24)
  installmentNumber: number
}
