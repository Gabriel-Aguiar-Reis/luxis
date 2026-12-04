import { ApiProperty } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator'
import { UUID } from 'crypto'

const toList = ({ value }: { value: unknown }) => {
  const raw = Array.isArray(value) ? value : [value]
  return raw.flatMap((item) => String(item ?? '').split(',')).filter(Boolean)
}

export class ProductHoldersQueryDto {
  @ApiProperty({
    type: [String],
    description: 'Ids das peças (até 200, as da página que está na tela).'
  })
  @Transform(toList)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  ids: UUID[]
}

export class ProductHolderDto {
  @ApiProperty({ type: String })
  productId: string

  @ApiProperty({ type: String, description: 'Revendedora com a peça.' })
  name: string

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Desde quando (romaneio ou transferência concluída).'
  })
  since: string
}
