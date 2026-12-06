import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException
} from '@nestjs/common'
import { UUID } from 'crypto'
import { QualityOccurrenceDto } from '@/modules/quality/application/dtos/quality-occurrence.dto'
import { OpenQualityOccurrenceUseCase } from '@/modules/quality/application/use-cases/open-quality-occurrence.use-case'
import { QualityOrigin } from '@/modules/quality/domain/enums/quality-origin.enum'
import { QualityReason } from '@/modules/quality/domain/enums/quality-reason.enum'
import { blockerOf } from '@/modules/quality/domain/services/open-blockers'
import {
  OpenOutOfSpecOccurrencesDto,
  OpenOutOfSpecOccurrencesResultDto,
  SkippedPieceDto
} from '@/modules/specs/application/dto/specs-comparison.dto'
import { toBatchItemSpecDto } from '@/modules/specs/application/use-cases/batch-item-spec.mapper'
import { BatchItemSpecRepository } from '@/modules/specs/domain/repositories/batch-item-spec.repository'
import { ItemPiecesQueryRepository } from '@/modules/specs/domain/repositories/item-pieces.repository'

@Injectable()
export class OpenOutOfSpecOccurrencesUseCase {
  constructor(
    @Inject('BatchItemSpecRepository')
    private readonly items: BatchItemSpecRepository,
    @Inject('ItemPiecesQueryRepository')
    private readonly pieces: ItemPiecesQueryRepository,
    private readonly openOccurrence: OpenQualityOccurrenceUseCase
  ) {}

  /**
   * Abre uma ocorrência OUT_OF_SPEC (origem ARRIVAL) por peça livre do item
   * fora do combinado. Uma transação por peça (o `open` de sempre): erro numa
   * peça não derruba as outras. Peça que o `open` recusaria vai em `skipped`
   * com o motivo (mesma fonte das guardas); só erro inesperado é relançado,
   * depois de processar todas.
   */
  async execute(
    batchId: UUID,
    modelId: UUID,
    dto: OpenOutOfSpecOccurrencesDto,
    userId: UUID
  ): Promise<OpenOutOfSpecOccurrencesResultDto> {
    const item = (await this.items.listItems(batchId)).find(
      (i) => i.modelId === modelId
    )
    if (!item) throw new NotFoundException('Item não encontrado neste lote.')
    if (toBatchItemSpecDto(item).evaluation.status !== 'OUT') {
      throw new ConflictException(
        'O item está dentro do combinado ou sem conferência; não há ocorrência a abrir.'
      )
    }
    const opened: QualityOccurrenceDto[] = []
    const skipped: SkippedPieceDto[] = []
    let unexpected: unknown = null
    for (const piece of await this.pieces.listItemPieces(batchId, modelId)) {
      if (piece.blocker) {
        skipped.push({
          productId: piece.productId,
          serialNumber: piece.serialNumber,
          reason: piece.blocker
        })
        continue
      }
      try {
        opened.push(
          await this.openOccurrence.execute(
            {
              productId: piece.productId,
              reason: QualityReason.OUT_OF_SPEC,
              reasonNote: dto.note,
              origin: QualityOrigin.ARRIVAL
            },
            userId
          )
        )
      } catch (error) {
        // Corrida entre a consulta e o `open`: a peça deixou de estar livre.
        const blocker =
          blockerOf(error) ??
          (error instanceof NotFoundException ? 'NOT_IN_STOCK' : null)
        if (blocker) {
          skipped.push({
            productId: piece.productId,
            serialNumber: piece.serialNumber,
            reason: blocker
          })
        } else {
          unexpected ??= error
        }
      }
    }
    if (unexpected !== null) {
      throw new InternalServerErrorException(
        'Algumas peças podem ter sido abertas, mas uma delas falhou; confira a lista de ocorrências.'
      )
    }
    return { opened, skipped }
  }
}
