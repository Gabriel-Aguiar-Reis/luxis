import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { CloudinaryService } from '@/shared/infra/cloudinary/cloudinary.service'
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { UUID } from 'crypto'

@Injectable()
export class DeleteProductModelUseCase {
  constructor(
    @Inject('ProductModelRepository')
    private readonly productModelRepository: ProductModelRepository,
    @Inject('CloudinaryService')
    private readonly cloudinaryService: CloudinaryService
  ) {}

  async execute(id: UUID): Promise<void> {
    let productModel = await this.productModelRepository.findById(id)
    if (!productModel) {
      throw new NotFoundException('Product Model not found')
    }
    // Antes de apagar qualquer coisa (inclusive a imagem): as FKs de combinado e
    // conferência são RESTRICT, então o DELETE falharia depois da imagem já ter ido.
    if (await this.productModelRepository.hasSpecs(id)) {
      throw new ConflictException(
        'Este modelo tem combinado ou conferência registrados. Remova o combinado do modelo e use um modelo novo; a conferência de lotes já feita não pode ser apagada.'
      )
    }
    if (productModel.photoUrl) {
      await this.cloudinaryService.deleteImage(productModel.photoUrl.getValue())
    }
    return await this.productModelRepository.delete(id)
  }
}
