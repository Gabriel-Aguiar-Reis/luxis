import { ProductModel } from '@/modules/product-model/domain/entities/product-model.entity'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { UUID } from 'crypto'
import { UpdateProductModelDto } from '@/modules/product-model/application/dtos/update-product-model.dto'
import { CloudinaryService } from '@/shared/infra/cloudinary/cloudinary.service'
import { ImageURL } from '@/modules/product-model/domain/value-objects/image-url.vo'
import { Currency } from '@/shared/common/value-object/currency.vo'
import { Description } from '@/shared/common/value-object/description.vo'
import { generateUniqueSlug } from '@/modules/product-model/domain/services/generate-unique-slug'
import { ModelName } from '@/modules/product-model/domain/value-objects/model-name.vo'

@Injectable()
export class UpdateProductModelUseCase {
  constructor(
    @Inject('ProductModelRepository')
    private readonly productModelRepository: ProductModelRepository,
    @Inject('CloudinaryService')
    private readonly cloudinaryService: CloudinaryService
  ) {}

  async execute(id: UUID, input: UpdateProductModelDto): Promise<ProductModel> {
    let model = await this.productModelRepository.findById(id)
    if (!model) {
      throw new NotFoundException('Model not found')
    }

    let photoUrl: ImageURL | undefined = undefined
    if (input.photoUrl) {
      photoUrl = new ImageURL(input.photoUrl)
    } else if (input.photo) {
      photoUrl = new ImageURL(
        await this.cloudinaryService.uploadImage(input.photo, 'product-models')
      )
    }

    const nameChanged = !!input.name && input.name !== model.name.getValue()
    // URL estável: o slug de um modelo publicado não muda ao renomear.
    const slug =
      nameChanged && !model.isPublished
        ? await generateUniqueSlug(input.name!, this.productModelRepository, id)
        : model.slug

    const previous = model
    model = new ProductModel(
      id,
      input.name ? new ModelName(input.name) : model.name,
      input.categoryId ?? model.categoryId,
      input.suggestedPrice
        ? new Currency(input.suggestedPrice)
        : model.suggestedPrice,
      input.status ?? model.status,
      input.description
        ? new Description(input.description)
        : model.description,
      photoUrl ?? model.photoUrl,
      slug,
      previous.publishedAt,
      previous.isFeatured,
      previous.sortOrder,
      previous.images
    )
    // Trocar a foto principal reflete na imagem de posição 0 da galeria.
    if (photoUrl && previous.images.length > 0) {
      model.setImages(
        previous.images.map((img, i) => ({
          url: i === 0 ? photoUrl.getValue() : img.url,
          alt: img.alt
        }))
      )
    } else if (photoUrl) {
      model.setImages([{ url: photoUrl.getValue() }])
    }
    return await this.productModelRepository.update(model)
  }
}
