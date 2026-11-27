import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { BillingRateLimitGuard } from '../billing/billing-rate-limit.guard';
import {
  LongClipEstimateDto,
  LongClipExportDto,
  LongClipExportEstimateDto,
  LongClipListDto,
  RetryLongClipExportDto,
  StartLongClipDto,
} from './long-clips.dto';
import { LongClipsService } from './long-clips.service';

type OwnerRequest = { user: { userId: string } };

@Controller('long-clips')
@UseGuards(AuthGuard('jwt'), BillingRateLimitGuard)
export class LongClipsController {
  constructor(private readonly longClips: LongClipsService) {}

  @Post('estimate')
  estimate(@Request() req: OwnerRequest, @Body() input: LongClipEstimateDto) {
    return this.longClips.estimateAnalysis(req.user.userId, input);
  }

  @Post()
  start(@Request() req: OwnerRequest, @Body() input: StartLongClipDto) {
    return this.longClips.startAnalysis(req.user.userId, input);
  }

  @Get()
  list(@Request() req: OwnerRequest, @Query() query: LongClipListDto) {
    return this.longClips.listJobs(req.user.userId, query);
  }

  @Get(':jobId')
  get(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.longClips.getJob(req.user.userId, jobId);
  }

  @Get(':jobId/preview')
  @Header('Cache-Control', 'private, no-store')
  preview(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.longClips.preview(req.user.userId, jobId);
  }

  @Post(':jobId/cancel')
  cancel(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.longClips.cancelJob(req.user.userId, jobId);
  }

  @Post(':jobId/exports/estimate')
  estimateExport(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() input: LongClipExportEstimateDto,
  ) {
    return this.longClips.estimateExport(req.user.userId, jobId, input);
  }

  @Post(':jobId/exports')
  requestExport(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() input: LongClipExportDto,
  ) {
    return this.longClips.requestExport(req.user.userId, jobId, input);
  }

  @Get(':jobId/exports')
  listExports(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Query() query: LongClipListDto,
  ) {
    return this.longClips.listExports(req.user.userId, jobId, query);
  }

  @Get(':jobId/exports/:exportId')
  getExport(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Param('exportId', ParseUUIDPipe) exportId: string,
  ) {
    return this.longClips.getExport(req.user.userId, jobId, exportId);
  }

  @Post(':jobId/exports/:exportId/retry')
  retryExport(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Param('exportId', ParseUUIDPipe) exportId: string,
    @Body() input: RetryLongClipExportDto,
  ) {
    return this.longClips.retryExport(
      req.user.userId,
      jobId,
      exportId,
      input.attempt,
    );
  }

  @Post(':jobId/exports/:exportId/cancel')
  cancelExport(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Param('exportId', ParseUUIDPipe) exportId: string,
  ) {
    return this.longClips.cancelExport(req.user.userId, jobId, exportId);
  }

  @Get(':jobId/exports/:exportId/download')
  @Header('Cache-Control', 'private, no-store')
  download(
    @Request() req: OwnerRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Param('exportId', ParseUUIDPipe) exportId: string,
  ) {
    return this.longClips.downloadExport(req.user.userId, jobId, exportId);
  }
}
