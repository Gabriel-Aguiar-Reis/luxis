import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { UUID } from 'crypto'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { ReturnContestationTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return-contestation.typeorm.entity'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { ReturnContestationDto } from '@/modules/return/application/dtos/return-contestation.dto'

/** Regras da contestação de devolução (fila da administradora). */
@Injectable()
export class ReturnContestationsService {
  constructor(
    @InjectRepository(ReturnContestationTypeOrmEntity)
    private readonly repo: Repository<ReturnContestationTypeOrmEntity>,
    @InjectRepository(ReturnTypeOrmEntity)
    private readonly returns: Repository<ReturnTypeOrmEntity>,
    @InjectRepository(UserTypeOrmEntity)
    private readonly users: Repository<UserTypeOrmEntity>
  ) {}

  async create(
    returnId: UUID,
    reason: string,
    user: UserPayload
  ): Promise<ReturnContestationDto> {
    if (user.role !== Role.RESELLER) {
      throw new ForbiddenException(
        'Só a revendedora da devolução pode contestá-la.'
      )
    }
    const ret = await this.returns.findOne({ where: { id: returnId } })
    if (!ret) throw new NotFoundException('Devolução não encontrada.')
    if (ret.resellerId !== user.id) {
      throw new ForbiddenException(
        'Só a revendedora da devolução pode contestá-la.'
      )
    }
    if (String(ret.status) !== 'RETURNED') {
      throw new BadRequestException(
        'Só é possível contestar uma devolução já feita.'
      )
    }
    const text = reason.trim()
    if (text.length < 3) {
      throw new BadRequestException('Informe o motivo da contestação.')
    }
    const open = await this.repo.exists({
      where: { returnId, status: 'OPEN' }
    })
    if (open) {
      throw new ConflictException(
        'Já existe uma contestação em aberto para esta devolução.'
      )
    }
    const saved = await this.repo.save(
      this.repo.create({
        returnId,
        resellerId: user.id as UUID,
        reason: text,
        status: 'OPEN',
        resolvedAt: null,
        resolvedBy: null,
        resolutionNote: null
      })
    )
    return (await this.toDtos([saved]))[0]
  }

  async list(
    user: UserPayload,
    status?: 'OPEN' | 'RESOLVED'
  ): Promise<ReturnContestationDto[]> {
    const staff = user.role === Role.ADMIN || user.role === Role.ASSISTANT
    if (!staff && user.role !== Role.RESELLER) {
      throw new ForbiddenException('Você não tem permissão para esta consulta.')
    }
    const rows = await this.repo.find({
      where: {
        ...(status ? { status } : {}),
        ...(staff ? {} : { resellerId: user.id as UUID })
      },
      order: { createdAt: 'DESC' }
    })
    return this.toDtos(rows)
  }

  async resolve(
    id: UUID,
    note: string | undefined,
    user: UserPayload
  ): Promise<ReturnContestationDto> {
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Só a administradora resolve contestações.')
    }
    const row = await this.repo.findOne({ where: { id } })
    if (!row) throw new NotFoundException('Contestação não encontrada.')
    if (row.status !== 'OPEN') {
      throw new ConflictException('Esta contestação já foi resolvida.')
    }
    row.status = 'RESOLVED'
    row.resolvedAt = new Date()
    row.resolvedBy = user.id as UUID
    row.resolutionNote = note?.trim() || null
    return (await this.toDtos([await this.repo.save(row)]))[0]
  }

  private async toDtos(
    rows: ReturnContestationTypeOrmEntity[]
  ): Promise<ReturnContestationDto[]> {
    const ids = [...new Set(rows.map((r) => r.resellerId))]
    const users = ids.length
      ? await this.users
          .createQueryBuilder('user')
          .where('user.id IN (:...ids)', { ids })
          .getMany()
      : []
    const names = new Map(
      users.map((u) => [u.id as string, `${u.name} ${u.surname}`.trim()])
    )
    return rows.map((r) => ({
      id: r.id,
      returnId: r.returnId,
      resellerId: r.resellerId,
      resellerName: names.get(r.resellerId) ?? 'N/A',
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt,
      resolvedAt: r.resolvedAt,
      resolutionNote: r.resolutionNote
    }))
  }
}
