import { Injectable, Logger } from '@nestjs/common';
import { runCommandWithProgress } from '../utils/run-command-with-progress';
import { ffmpegProgressParser, FfmpegProgress } from '../utils/ffmpeg-progress';
import { ProcessRegistryService } from '../../common/services/process-registry.service';

@Injectable()
export class ClipCuttingService {
  private readonly logger = new Logger(ClipCuttingService.name);

  constructor(private processRegistry: ProcessRegistryService) {}

  /**
   * Cut and vertically crop a clip from a source video.
   *
   * @param cropX Optional pixel X offset (number) or dynamic FFmpeg crop expression
   *   (string) for the 9:16 crop window. When omitted the existing center-crop
   *   behaviour is preserved.
   */
  async cutClip(
    sourceVideoPath: string,
    startTime: number,
    endTime: number,
    outputPath: string,
    onProgress?: (progress: FfmpegProgress) => void,
    cropX?: number | string,
  ): Promise<string> {
    const duration = endTime - startTime;
    if (duration <= 0) {
      throw new Error(
        `Invalid clip range: startTime=${startTime}, endTime=${endTime}`,
      );
    }

    this.logger.log(
      `Cutting clip: ${/^https?:/.test(sourceVideoPath) ? 'private R2 source' : sourceVideoPath} [${startTime}s - ${endTime}s] -> ${outputPath}${cropX !== undefined ? ` cropX=${cropX}` : ''}`,
    );
    // Crop the Shorts window to the supplied left-edge offset or center it.
    const cropFilter =
      cropX !== undefined
        ? `crop=ih*9/16:ih:${cropX}:0,scale=1080:1920:flags=lanczos`
        : 'crop=ih*9/16:ih,scale=1080:1920:flags=lanczos';
    await this.cutWithFfmpeg(
      sourceVideoPath,
      startTime,
      duration,
      outputPath,
      onProgress,
      cropFilter,
    );
    return outputPath;
  }

  async cutSourceRange(
    sourceVideoPath: string,
    startTime: number,
    endTime: number,
    outputPath: string,
  ): Promise<void> {
    const duration = endTime - startTime;
    if (!Number.isFinite(duration) || startTime < 0 || duration <= 0)
      throw new Error('Invalid source clip range');
    await this.cutWithFfmpeg(
      sourceVideoPath,
      startTime,
      duration,
      outputPath,
      undefined,
      'scale=ceil(iw/2)*2:ceil(ih/2)*2',
      ['-map', '0:V:0', '-map', '0:a:0', '-pix_fmt', 'yuv420p'],
    );
  }

  private async cutWithFfmpeg(
    sourceVideoPath: string,
    startTime: number,
    duration: number,
    outputPath: string,
    onProgress: ((progress: FfmpegProgress) => void) | undefined,
    videoFilter: string,
    sourceOptions: string[] = [],
  ): Promise<void> {
    await runCommandWithProgress(
      'ffmpeg',
      [
        ...(sourceOptions.length
          ? [
              '-protocol_whitelist',
              'file,pipe',
              '-f',
              'mov',
              '-enable_drefs',
              '0',
              '-use_absolute_path',
              '0',
            ]
          : []),
        '-ss',
        String(startTime),
        '-i',
        sourceVideoPath,
        '-t',
        String(duration),
        ...sourceOptions,
        '-vf',
        videoFilter,
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '23',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-movflags',
        '+faststart',
        '-progress',
        'pipe:1',
        '-nostats',
        '-y',
        outputPath,
      ],
      ffmpegProgressParser(duration, onProgress),
      this.processRegistry,
    );
  }
}
