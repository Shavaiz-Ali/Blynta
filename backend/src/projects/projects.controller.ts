import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ZodValidationPipe } from 'nestjs-zod';
import { BillingRateLimitGuard } from '../billing/billing-rate-limit.guard';
import { DownloadClipDto } from '../jobs/dto/download-clip.dto';
import {
  createProject,
  type CreateProjectInput,
  CreateProjectExportDto,
  estimateProject,
  type EstimateProjectInput,
  EstimateProjectExportDto,
  ProjectClipListDto,
  ProjectListDto,
  RetryProjectWorkDto,
} from './projects.dto';
import { ProjectsService } from './projects.service';

type OwnerRequest = { user: { userId: string } };

@Controller('projects')
@UseGuards(AuthGuard('jwt'), BillingRateLimitGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post('estimate')
  estimate(
    @Request() req: OwnerRequest,
    @Body(new ZodValidationPipe(estimateProject)) input: EstimateProjectInput,
  ) {
    return this.projects.estimate(req.user.userId, input);
  }

  @Post()
  create(
    @Request() req: OwnerRequest,
    @Body(new ZodValidationPipe(createProject)) input: CreateProjectInput,
  ) {
    return this.projects.create(req.user.userId, input);
  }

  @Get()
  list(@Request() req: OwnerRequest, @Query() query: ProjectListDto) {
    return this.projects.list(req.user.userId, query);
  }

  @Get(':projectId')
  get(@Request() req: OwnerRequest, @Param('projectId') id: string) {
    return this.projects.get(req.user.userId, id);
  }

  @Get(':projectId/progress')
  async progress(@Request() req: OwnerRequest, @Param('projectId') id: string) {
    const {
      id: projectId,
      progress,
      attempt,
      failure,
      actions,
      updatedAt,
    } = await this.projects.get(req.user.userId, id);
    return { projectId, progress, attempt, failure, actions, updatedAt };
  }

  @Get(':projectId/preview')
  @Header('Cache-Control', 'private, no-store')
  preview(@Request() req: OwnerRequest, @Param('projectId') id: string) {
    return this.projects.preview(req.user.userId, id);
  }

  @Post(':projectId/retry')
  retry(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Body() input: RetryProjectWorkDto,
  ) {
    return this.projects.retry(req.user.userId, id, input.attempt);
  }

  @Post(':projectId/cancel')
  cancel(@Request() req: OwnerRequest, @Param('projectId') id: string) {
    return this.projects.cancel(req.user.userId, id);
  }

  @Get(':projectId/clips')
  listClips(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Query() query: ProjectClipListDto,
  ) {
    return this.projects.listClips(req.user.userId, id, query);
  }

  @Get(':projectId/clips/:clipId')
  getClip(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Param('clipId') clipId: string,
  ) {
    return this.projects.getClip(req.user.userId, id, clipId);
  }

  @Post(':projectId/clips/:clipId/export/estimate')
  estimateExport(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Param('clipId') clipId: string,
    @Body() input: EstimateProjectExportDto,
  ) {
    return this.projects.estimateExport(req.user.userId, id, clipId, input);
  }

  @Post(':projectId/clips/:clipId/export')
  export(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Param('clipId') clipId: string,
    @Body() input: CreateProjectExportDto,
  ) {
    return this.projects.export(req.user.userId, id, clipId, input);
  }

  @Post(':projectId/clips/:clipId/retry')
  retryClip(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Param('clipId') clipId: string,
    @Body() input: RetryProjectWorkDto,
  ) {
    return this.projects.retryClip(req.user.userId, id, clipId, input.attempt);
  }

  @Post(':projectId/clips/:clipId/cancel')
  cancelClip(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Param('clipId') clipId: string,
  ) {
    return this.projects.cancelClip(req.user.userId, id, clipId);
  }

  @Get(':projectId/clips/:clipId/download')
  @Header('Cache-Control', 'private, no-store')
  downloadUrl(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Param('clipId') clipId: string,
  ) {
    return this.projects.downloadClip(req.user.userId, id, clipId);
  }

  @Post(':projectId/clips/:clipId/download')
  @Header('Cache-Control', 'private, no-store')
  download(
    @Request() req: OwnerRequest,
    @Param('projectId') id: string,
    @Param('clipId') clipId: string,
    @Body() input: DownloadClipDto,
  ) {
    return this.projects.downloadClip(
      req.user.userId,
      id,
      clipId,
      input.actionId,
    );
  }
}
