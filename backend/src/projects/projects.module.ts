import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/activities.module';
import { CreditsModule } from '../billing/credits.module';
import { JobsModule } from '../jobs/jobs.module';
import { LongClipsCoreModule } from '../long-clips/long-clips.module';
import { MediaSourceModule } from '../media/media-source.module';
import { StorageModule } from '../storage/storage.module';
import { UsersModule } from '../users/users.module';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [
    JobsModule,
    LongClipsCoreModule,
    UsersModule,
    CreditsModule,
    MediaSourceModule,
    StorageModule,
    ActivitiesModule,
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
