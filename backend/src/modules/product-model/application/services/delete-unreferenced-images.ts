import { Logger } from '@nestjs/common'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { MediaService } from '@/shared/infra/media/media.service'

/**
 * Apaga do S3 só as URLs que NENHUM registro (galeria ou foto principal de
 * qualquer modelo) referencia mais: a mesma imagem pode estar em vários
 * modelos. Chamar DEPOIS de gravar a mudança. Nunca lança.
 */
export async function deleteUnreferencedImages(
  repository: Pick<ProductModelRepository, 'isImageUrlReferenced'>,
  media: Pick<MediaService, 'deleteByPublicUrl'>,
  urls: Iterable<string>
): Promise<void> {
  for (const url of new Set(urls)) {
    try {
      if (await repository.isImageUrlReferenced(url)) continue
      await media.deleteByPublicUrl(url)
    } catch (error) {
      new Logger('deleteUnreferencedImages').warn(
        `Não consegui limpar a imagem ${url}: ${(error as Error).message}`
      )
    }
  }
}
