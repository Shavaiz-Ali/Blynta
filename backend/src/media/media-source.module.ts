import { Module } from '@nestjs/common';
import { VideoDownloadService } from './services/video-download.service';

@Module({
  providers: [VideoDownloadService],
  exports: [VideoDownloadService],
})
export class MediaSourceModule {}
