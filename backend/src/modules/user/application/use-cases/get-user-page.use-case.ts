import { Inject, Injectable } from '@nestjs/common'
import { UserPageQueryDto } from '@/modules/user/application/dtos/user-page-query.dto'
import { UserPageResponseDto } from '@/modules/user/application/dtos/user-page-response.dto'
import { UserRepository } from '@/modules/user/domain/repositories/user.repository'

@Injectable()
export class GetUserPageUseCase {
  constructor(
    @Inject('UserRepository') private readonly userRepository: UserRepository
  ) {}

  async execute(query: UserPageQueryDto): Promise<UserPageResponseDto> {
    const page = await this.userRepository.findPage(query)
    return {
      items: page.items,
      total: page.total,
      page: query.page ?? 1,
      limit: query.limit ?? 50,
      statusCounts: page.statusCounts
    }
  }
}
