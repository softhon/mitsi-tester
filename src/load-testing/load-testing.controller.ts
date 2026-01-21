import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { LoadTestingService } from './load-testing.service';

interface LaunchBotsDto {
  meetingId: string;
  authKey: string;
  count: number;
  enableCamera?: boolean;
  enableMic?: boolean;
  rampUpDelay?: number; // ms between launches
  headless?: boolean; // run browsers in headless mode (default: true)
}

interface LoadTestScenarioDto {
  meetingId: string;
  authKey: string;
  scenario: 'quick' | 'standard' | 'stress' | 'extreme';
  headless?: boolean;
}

@Controller('load-testing')
export class LoadTestingController {
  constructor(private readonly loadTestingService: LoadTestingService) {}

  @Post('launch-bots')
  async launchBots(@Body() dto: LaunchBotsDto) {
    try {
      console.log('[LoadTestingController] Launching bots:', dto);
      const {
        meetingId,
        authKey,
        count,
        enableCamera = false,
        enableMic = true,
        rampUpDelay = 1000,
        headless = true,
      } = dto;

      const botIds: string[] = [];

      for (let i = 0; i < count; i++) {
        const botId = await this.loadTestingService.launchBot({
          meetingId,
          authKey,
          userId: `bot_${i}`,
          name: `Bot ${i}`,
          shouldEnableCamera: enableCamera,
          shouldEnableMic: enableMic,
          headless,
        });

        botIds.push(botId);

        // Delay between launches to avoid overwhelming the server
        if (i < count - 1) {
          await new Promise((resolve) => setTimeout(resolve, rampUpDelay));
        }
      }

      return {
        success: true,
        botIds,
        count: botIds.length,
      };
    } catch (error) {
      console.error('[LoadTestingController] Error launching bots:', error);
      throw error;
    }
  }

  @Post('scenario')
  async runScenario(@Body() dto: LoadTestScenarioDto) {
    const scenarios = {
      quick: { count: 10, rampUpDelay: 500, enableCamera: false },
      standard: { count: 50, rampUpDelay: 1000, enableCamera: false },
      stress: { count: 100, rampUpDelay: 1500, enableCamera: true },
      extreme: { count: 200, rampUpDelay: 2000, enableCamera: true },
    };

    const config = scenarios[dto.scenario];

    return this.launchBots({
      meetingId: dto.meetingId,
      authKey: dto.authKey,
      ...config,
      headless: dto.headless,
    });
  }

  @Get('metrics')
  getMetrics(@Query('botId') botId?: string) {
    return this.loadTestingService.getMetrics(botId);
  }

  @Delete('bots/:botId')
  async terminateBot(@Param('botId') botId: string) {
    await this.loadTestingService.terminateBot(botId);
    return { success: true };
  }

  @Delete('bots')
  async terminateAll() {
    await this.loadTestingService.terminateAll();
    return { success: true };
  }
}
