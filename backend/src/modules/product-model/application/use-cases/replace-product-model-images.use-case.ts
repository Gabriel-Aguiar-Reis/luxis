import { ProductModel } from '@/modules/product-model/domain/entities/product-model.entity'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { UUID } from 'crypto'
import { MediaService } from '@/shared/infra/media/media.service'

@Injectable()
export class ReplaceProductModelImagesUseCase {
  constructor(
    @Inject('ProductModelRepository')
    private readonly productModelRepository: ProductModelRepository,
    private readonly media: MediaService
  ) {}

  async execute(
    id: UUID,
    images: {
      url: string
      alt?: string | null
      focusX?: number
      focusY?: number
    }[]
  ): Promise<ProductModel> {
    const model = await this.productModelRepository.findById(id)
    if (!model) {
      throw new NotFoundException('Product model not found')
    }
    const previous = model.images.map((img) => img.url)
    // URL já salva (legada ou não) pode ser reenviada; só URL nova é validada.
    const saved = new Set(previous)
    if (model.photoUrl) saved.add(model.photoUrl.getValue())
    for (const image of images) {
      if (!saved.has(image.url)) this.media.assertOwnUrl(image.url)
    }
    model.setImages(images)

    const updated = await this.productModelRepository.update(model)
    // Objetos que saíram da galeria (e não voltaram) são apagados do S3.
    const kept = new Set(images.map((img) => img.url))
    if (model.photoUrl) kept.add(model.photoUrl.getValue())
    for (const url of previous) {
      if (!kept.has(url)) await this.media.deleteByPublicUrl(url)
    }
    return updated
  }
}
