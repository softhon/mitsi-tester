import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LoadTestingModule } from './load-testing/load-testing.module';

@Module({
  imports: [LoadTestingModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
