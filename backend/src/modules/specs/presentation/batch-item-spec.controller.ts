import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags
} from '@nestjs/swagger'
import { UUID } from 'crypto'
import {
  BatchItemSpecDto,
  ProductMeasuredWeightDto,
  SetProductMeasuredWeightDto,
  UpsertBatchItemSpecDto
} from '@/modules/specs/application/dto/batch-item-spec.dto'
import { GetBatchItemSpecsUseCase } from '@/modules/specs/application/use-cases/get-batch-item-specs.use-case'
import { SetProductMeasuredWeightUseCase } from '@/modules/specs/application/use-cases/set-product-measured-weight.use-case'
import { UpsertBatchItemSpecUseCase } from '@/modules/specs/application/use-cases/upsert-batch-item-spec.use-case'
import { CheckPolicies } from '@/shared/infra/auth/decorators/check-policies.decorator'
import { CurrentUser } from '@/shared/infra/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '@/shared/infra/auth/guards/jwt-auth.guard'
import { PoliciesGuard } from '@/shared/infra/auth/guards/policies.guard'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { ManageQualityPolicy } from '@/shared/infra/auth/policies/quality/manage-quality.policy'
import { CustomLogger } from '@/shared/infra/logging/logger.service'

@ApiTags('Specs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PoliciesGuard)
@Controller('specs')
export class BatchItemSpecController {
  constructor(
    private readonly getUseCase: GetBatchItemSpecsUseCase,
    private readonly upsertUseCase: UpsertBatchItemSpecUseCase,
    private readonly setWeightUseCase: SetProductMeasuredWeightUseCase,
    private readonly logger: CustomLogger
  ) {}

  @ApiOperation({
    summary: 'List the conference of each item (model) of a batch',
    operationId: 'getBatchItemSpecs'
  })
  @ApiParam({ name: 'batchId', type: String })
  @ApiResponse({ status: 200, type: [BatchItemSpecDto] })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  @CheckPolicies(new ManageQualityPolicy())
  @Get('batches/:batchId/items')
  async items(
    @Param('batchId', ParseUUIDPipe) batchId: UUID
  ): Promise<BatchItemSpecDto[]> {
    return await this.getUseCase.execute(batchId)
  }

  @ApiOperation({
    summary:
      'Register the conference of a batch item (copies the current agreed spec on first save)',
    operationId: 'upsertBatchItemSpec'
  })
  @ApiParam({ name: 'batchId', type: String })
  @ApiParam({ name: 'modelId', type: String })
  @ApiResponse({ status: 200, type: BatchItemSpecDto })
  @ApiResponse({ status: 404, description: 'Batch or model not found' })
  @ApiResponse({
    status: 422,
    description: 'Invalid values or batch without supplier'
  })
  @CheckPolicies(new ManageQualityPolicy())
  @Put('batches/:batchId/items/:modelId')
  async upsertItem(
    @Param('batchId', ParseUUIDPipe) batchId: UUID,
    @Param('modelId', ParseUUIDPipe) modelId: UUID,
    @Body() dto: UpsertBatchItemSpecDto,
    @CurrentUser() user: UserPayload
  ): Promise<BatchItemSpecDto> {
    this.logger.warn(
      `Registering conference of model ${modelId} in batch ${batchId} - Requested by user ${user.id}`,
      'BatchItemSpecController'
    )
    return await this.upsertUseCase.execute(batchId, modelId, dto)
  }

  @ApiOperation({
    summary: 'Set (or remove with null) the measured weight of one piece',
    operationId: 'setProductMeasuredWeight'
  })
  @ApiParam({ name: 'productId', type: String })
  @ApiResponse({ status: 200, type: ProductMeasuredWeightDto })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @ApiResponse({ status: 422, description: 'Invalid weight' })
  @CheckPolicies(new ManageQualityPolicy())
  @Put('products/:productId/measured-weight')
  async setMeasuredWeight(
    @Param('productId', ParseUUIDPipe) productId: UUID,
    @Body() dto: SetProductMeasuredWeightDto,
    @CurrentUser() user: UserPayload
  ): Promise<ProductMeasuredWeightDto> {
    this.logger.warn(
      `Setting measured weight of product ${productId} - Requested by user ${user.id}`,
      'BatchItemSpecController'
    )
    await this.setWeightUseCase.execute(productId, dto.measuredWeightG)
    return { productId, measuredWeightG: dto.measuredWeightG }
  }
}
