import { ApiProperty } from '@nestjs/swagger'

/**
 * DTOs públicos do catálogo. São a lista branca do que o site pode ver:
 * nunca serialize entidade nem linha de banco direto. Não há (e não deve
 * haver) id de produto, série, custo, quantidade, dono, lote ou fornecedor.
 */
export class PublicCatalogImageDto {
  @ApiProperty({ type: String, example: 'https://res.cloudinary.com/x/a.jpg' })
  url: string

  @ApiProperty({ type: String, nullable: true, example: 'Brinco de pérola' })
  alt: string | null
}

export class PublicCatalogCategoryDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ type: String, example: 'Brincos' })
  name: string
}

export class PublicCatalogItemDto {
  @ApiProperty({ type: String, example: 'brinco-perola' })
  slug: string

  @ApiProperty({ type: String })
  name: string

  @ApiProperty({ type: String, nullable: true })
  description: string | null

  @ApiProperty({
    type: String,
    description: 'Preço sugerido como string decimal com 2 casas',
    example: '89.90'
  })
  price: string

  @ApiProperty({ type: PublicCatalogCategoryDto })
  category: PublicCatalogCategoryDto

  @ApiProperty({
    type: [PublicCatalogImageDto],
    description: 'Ordenadas; a primeira é a principal'
  })
  images: PublicCatalogImageDto[]

  @ApiProperty({
    type: Boolean,
    description:
      'Sempre true (o catálogo só lista o que há para vender); sem quantidade'
  })
  available: boolean

  @ApiProperty({ type: Boolean })
  featured: boolean
}

export class PublicCatalogPageDto {
  @ApiProperty({ type: [PublicCatalogItemDto] })
  items: PublicCatalogItemDto[]

  @ApiProperty({ type: Number })
  total: number

  @ApiProperty({ type: Number })
  page: number

  @ApiProperty({ type: Number })
  limit: number
}
