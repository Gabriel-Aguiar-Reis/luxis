import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException
} from '@nestjs/common'
import { UUID } from 'crypto'
import {
  ConfirmOrderDto,
  ConfirmOrderResponseDto
} from '@/modules/order/application/dtos/order.dto'
import { UpdateOrderStatusUseCase } from '@/modules/order/application/use-cases/update-order-status.use-case'
import { OrderStatus } from '@/modules/order/domain/enums/order-status.enum'
import {
  ORDER_REPOSITORY,
  OrderRepository
} from '@/modules/order/domain/repositories/order.repository'
import { PricingService } from '@/modules/pricing/application/services/pricing.service'
import { PRICING_SERVICE } from '@/modules/pricing/domain/pricing.types'
import {
  PROMOTION_REPOSITORY,
  PromotionRepository
} from '@/modules/promotion/domain/repositories/promotion.repository'
import { CreateSaleDto } from '@/modules/sale/application/dtos/create-sale.dto'
import { CreateSaleUseCase } from '@/modules/sale/application/use-cases/create/create-sale.use-case'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

const MIN_KEEP_REASON = 5

@Injectable()
export class ConfirmOrderUseCase {
  private readonly logger = new Logger(ConfirmOrderUseCase.name)

  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orders: OrderRepository,
    @Inject(PRICING_SERVICE)
    private readonly pricing: PricingService,
    private readonly createSale: CreateSaleUseCase,
    private readonly updateStatus: UpdateOrderStatusUseCase,
    @Inject(PROMOTION_REPOSITORY)
    private readonly promotions: PromotionRepository
  ) {}

  /**
   * Confirma o pedido e cria a venda (revendedora: peças do inventário dela;
   * administração: estoque central, venda PENDING). Tudo que dá para validar é
   * validado ANTES de mexer no pedido. Depois, a ordem é: (NEW → CONTACTED pelo
   * caminho que põe a cliente na carteira) → compare-and-swap para CONFIRMED →
   * venda. Duas confirmações simultâneas: só uma passa do swap, a outra recebe
   * 409. Se a venda falhar, o status e as retiradas voltam ao que eram e o erro
   * sobe (a cliente que já entrou na carteira em NEW → CONTACTED fica, e o
   * pedido volta para CONTACTED).
   *
   * Promoção: depois do swap (só o vencedor chega aqui), por item com
   * `promotionTargetId` e limite, consome `quantidade − retiradas` (UPDATE
   * atômico: confirmações de pedidos diferentes disputando a última unidade,
   * só uma consome). Consumiu → preço do item, nunca acima do base atual (vale
   * mesmo vencida por tempo); não coube → preço base atual. Na administração
   * mantendo o preço, tenta consumir e segue sem falhar. Qualquer falha depois
   * do swap (preço indisponível, venda) reverte a confirmação e devolve as
   * mesmas unidades; falha ao devolver é logada, o erro original sobe. O
   * consumo é um UPDATE próprio, fora da transação da venda: queda do processo
   * entre consumir e devolver deixa unidades consumidas sem venda (limite
   * aceito, sem reconciliação).
   */
  async execute(
    user: UserPayload,
    id: string,
    dto: ConfirmOrderDto
  ): Promise<ConfirmOrderResponseDto> {
    const order = await this.orders.findById(id)
    if (
      !order ||
      (user.role === Role.RESELLER && order.resellerId !== user.id)
    ) {
      throw new NotFoundException('Order not found')
    }
    if (
      order.status !== OrderStatus.NEW &&
      order.status !== OrderStatus.CONTACTED
    ) {
      throw new ConflictException(
        `O pedido está ${order.status} e não pode ser confirmado`
      )
    }

    // preço: KEEP_ORDER só da administração, com motivo; migrado sempre usa o atual
    const keep = dto.priceMode === 'KEEP_ORDER'
    if (keep && user.role !== Role.ADMIN) {
      throw new ForbiddenException(
        'Só a administração pode manter o preço do pedido'
      )
    }
    const reason = dto.keepPriceReason?.trim() ?? ''
    if (keep && reason.length < MIN_KEEP_REASON) {
      throw new BadRequestException(
        `Informe o motivo de manter o preço do pedido (mínimo ${MIN_KEEP_REASON} caracteres)`
      )
    }
    const useOrderPrice = keep && !order.migrated

    // retiradas: itens deste pedido, de 0 a quantidade
    const itemById = new Map<string, (typeof order.items)[number]>(
      order.items.map((i) => [i.id, i])
    )
    const retiredByItem = new Map<string, number>()
    for (const r of dto.retired ?? []) {
      const item = itemById.get(r.itemId)
      if (!item) {
        throw new BadRequestException('Item retirado não pertence ao pedido')
      }
      if (
        !Number.isInteger(r.quantity) ||
        r.quantity < 0 ||
        r.quantity > item.quantity
      ) {
        throw new BadRequestException(
          'Quantidade retirada deve ir de 0 até a quantidade do item'
        )
      }
      if (retiredByItem.has(r.itemId)) {
        throw new BadRequestException('Item retirado repetido')
      }
      retiredByItem.set(r.itemId, r.quantity)
    }

    // peças: contagem por item e modelo certo
    const piecesByItem = new Map<string, string[]>()
    for (const p of dto.pieces) {
      if (!itemById.has(p.itemId)) {
        throw new BadRequestException(
          'Peças informadas para item de outro pedido'
        )
      }
      if (piecesByItem.has(p.itemId)) {
        throw new BadRequestException('Item repetido na lista de peças')
      }
      piecesByItem.set(p.itemId, p.productIds)
    }
    const allPieces = [...piecesByItem.values()].flat()
    if (new Set(allPieces).size !== allPieces.length) {
      throw new BadRequestException('Há peças repetidas na confirmação')
    }
    if (allPieces.length === 0) {
      throw new BadRequestException(
        'Nenhuma peça na confirmação: se nada será vendido, marque o pedido como Perdido'
      )
    }
    const modelOf = await this.orders.findProductModelIds(allPieces)
    for (const item of order.items) {
      const chosen = piecesByItem.get(item.id) ?? []
      const expected = item.quantity - (retiredByItem.get(item.id) ?? 0)
      if (chosen.length !== expected) {
        throw new BadRequestException(
          `O item precisa de exatamente ${expected} peça(s), vieram ${chosen.length}`
        )
      }
      for (const productId of chosen) {
        const model = modelOf.get(productId)
        if (!model) {
          throw new BadRequestException(
            'Uma das peças informadas não foi encontrada.'
          )
        }
        if (model !== item.productModelId) {
          throw new BadRequestException(
            'A peça escolhida não é do modelo do item'
          )
        }
      }
    }

    // preço aplicado por peça + consumo do limite das promoções
    const promoTargetIds = [
      ...new Set(
        order.items.flatMap((i) =>
          i.promotionTargetId ? [i.promotionTargetId] : []
        )
      )
    ]
    const usage = new Map(
      (promoTargetIds.length > 0
        ? await this.promotions.findTargetUsage(promoTargetIds)
        : []
      ).map((u) => [u.targetId, u])
    )
    // NEW → CONTACTED (entra na carteira), depois o swap para CONFIRMED. O swap
    // vem ANTES do consumo: só quem o vence consome e decide o preço, então duas
    // confirmações do mesmo pedido nunca disputam as mesmas unidades.
    let from = order.status
    if (from === OrderStatus.NEW) {
      await this.updateStatus.execute(user, id, OrderStatus.CONTACTED)
      from = OrderStatus.CONTACTED
    }
    const retired = order.items
      .filter((i) => retiredByItem.has(i.id))
      .map((i) => ({ itemId: i.id, quantity: retiredByItem.get(i.id) ?? 0 }))
    const confirmed = await this.orders.confirm(
      id,
      from,
      new Date(),
      useOrderPrice ? reason : null,
      retired
    )
    if (!confirmed) throw new ConflictException('O pedido mudou de status')

    // unidades de fato consumidas: é o que `release` devolve em qualquer falha
    const consumed: { targetId: UUID; units: number }[] = []
    try {
      const appliedPrices = new Map<UUID, string>()
      const current = useOrderPrice
        ? new Map<UUID, string>()
        : await this.pricing.currentPrices([
            ...new Set(order.items.map((i) => i.productModelId as UUID))
          ])
      for (const item of order.items) {
        // só saem na venda quantidade − retiradas; retirada nunca consome
        const units = item.quantity - (retiredByItem.get(item.id) ?? 0)
        const targetId = item.promotionTargetId
        let exhausted = false
        if (targetId && units > 0 && usage.get(targetId)?.unitLimit != null) {
          if (await this.promotions.consume(undefined, targetId, units)) {
            consumed.push({ targetId, units })
          } else {
            exhausted = true
          }
        }
        // promoção que cabe (ou vencida por tempo, ou sem limite) mantém o
        // preço do pedido, nunca acima do preço base atual; esgotada cai para o
        // preço base atual. Na administração mantendo o preço, esgotar não
        // impede nada: a venda pode passar do limite e essa venda não é
        // contada (consume falhou).
        const keepsItemPrice = useOrderPrice || (!!targetId && !exhausted)
        const currentPrice = current.get(item.productModelId as UUID)
        let price: string | undefined
        if (useOrderPrice) {
          price = item.unitPrice
        } else if (keepsItemPrice) {
          price =
            currentPrice !== undefined &&
            Number(currentPrice) < Number(item.unitPrice)
              ? currentPrice
              : item.unitPrice
        } else {
          price = currentPrice
        }
        // preço atual zero conta como indisponível, como no checkout
        if (price === undefined || (!useOrderPrice && !(Number(price) > 0))) {
          throw new ConflictException(
            'Preço atual do modelo indisponível para este item'
          )
        }
        for (const productId of piecesByItem.get(item.id) ?? []) {
          appliedPrices.set(productId as UUID, price)
        }
      }

      const saleDto = Object.assign(new CreateSaleDto(), {
        productIds: allPieces as UUID[],
        saleDate: dto.saleDate,
        paymentMethod: dto.paymentMethod,
        numberInstallments: dto.numberInstallments,
        installmentsInterval: dto.installmentsInterval,
        customerId: order.customerId
      })
      const sale = await this.createSale.execute(saleDto, user, {
        orderId: order.id,
        appliedPrices
      })
      return { saleId: sale.id }
    } catch (error) {
      try {
        await this.orders.revertConfirmation(
          id,
          from,
          order.items.map((i) => ({
            itemId: i.id,
            quantity: i.retiredQuantity
          }))
        )
      } catch (revertError) {
        // pedido fica CONFIRMED sem venda: logar os dois erros e subir o original
        this.logger.error(
          `Falha ao reverter a confirmação do pedido ${id} (erro original: ${error instanceof Error ? error.message : String(error)})`,
          revertError instanceof Error ? revertError.stack : String(revertError)
        )
      }
      await this.releaseUnits(id, consumed, error)
      throw error
    }
  }

  /**
   * Devolve as unidades consumidas (mesmas quantidades). Uma falha aqui é
   * logada e engolida: o erro original é o que precisa subir.
   */
  private async releaseUnits(
    orderId: string,
    consumed: { targetId: UUID; units: number }[],
    original: unknown
  ): Promise<void> {
    for (const c of consumed) {
      try {
        await this.promotions.release(undefined, c.targetId, c.units)
      } catch (releaseError) {
        this.logger.error(
          `Falha ao devolver ${c.units} unidade(s) do alvo ${c.targetId} do pedido ${orderId} (erro original: ${original instanceof Error ? original.message : String(original)})`,
          releaseError instanceof Error
            ? releaseError.stack
            : String(releaseError)
        )
      }
    }
  }
}
