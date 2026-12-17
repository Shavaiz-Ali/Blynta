import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from '../users/schemas/user.schema';
import {
  CreditEntrySchema,
  CreditOperationSchema,
  ProcessingUsageSchema,
} from './credit.schemas';
import { CreditsService } from './credits.service';
import { CreditsController } from './credits.controller';
import { Customer, CustomerSchema } from './schemas/customer.schema';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [
    RedisModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: 'CreditEntry', schema: CreditEntrySchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: 'CreditOperation', schema: CreditOperationSchema },
      { name: 'ProcessingUsage', schema: ProcessingUsageSchema },
    ]),
  ],
  providers: [CreditsService],
  controllers: [CreditsController],
  exports: [CreditsService, MongooseModule],
})
export class CreditsModule {}
