import { config } from 'dotenv';
config(); // Load .env file

import axios from 'axios';

const LOAD_TEST_API = process.env.LOAD_TEST_API || 'http://localhost:3002';

// Type definitions
interface LaunchBotsResponse {
  success: boolean;
  botIds: string[];
  count: number;
}

interface LoadTestMetrics {
  botId: string;
  connected: boolean;
  connectionTime: number;
  peersCount: number;
  bandwidth: {
    download: number;
    upload: number;
  };
  cpu: number;
  memory: number;
  fps: number;
  errors: string[];
}

interface LoadTestScenarioRequest {
  meetingId: string;
  authKey: string;
  scenario: 'quick' | 'standard' | 'stress' | 'extreme';
  headless?: boolean;
}

async function runLoadTest() {
  const meetingId = process.env.MEETING_ID || 'load-test-room';
  const authKey = process.env.AUTH_KEY || 'your-auth-key';
  const scenario = (process.env.SCENARIO || 'quick') as
    | 'quick'
    | 'standard'
    | 'stress'
    | 'extreme';
  const headless = process.env.HEADLESS !== 'false'; // default to true

  console.log(`\n🚀 Starting load test scenario: ${scenario}`);
  console.log(`📍 Meeting ID: ${meetingId}`);
  console.log(`🔗 API: ${LOAD_TEST_API}`);
  console.log(
    `👀 Mode: ${headless ? 'headless' : 'headful (visible browsers)'}\n`,
  );

  try {
    // Launch bots
    console.log('Launching bots...');
    const response = await axios.post<LaunchBotsResponse>(
      `${LOAD_TEST_API}/load-testing/scenario`,
      {
        meetingId,
        authKey,
        scenario,
        headless,
      } as LoadTestScenarioRequest,
    );

    console.log(`✅ Launched ${response.data.count} bots`);
    console.log(`Bot IDs: ${response.data.botIds.join(', ')}\n`);

    // Monitor metrics for 5 minutes
    const duration = 5 * 60 * 1000; // 5 minutes
    const startTime = Date.now();

    const metricsInterval = setInterval(() => {
      void (async () => {
        try {
          const metricsResponse = await axios.get<LoadTestMetrics[]>(
            `${LOAD_TEST_API}/load-testing/metrics`,
          );
          const metrics = metricsResponse.data;

          if (!Array.isArray(metrics) || metrics.length === 0) {
            console.log('⏳ Waiting for metrics data...');
            return;
          }

          // Calculate aggregate metrics
          const aggregate = {
            totalBots: metrics.length,
            connectedBots: metrics.filter((m) => m.connected).length,
            avgConnectionTime:
              metrics.reduce((sum, m) => sum + m.connectionTime, 0) /
              metrics.length,
            totalBandwidthDown: metrics.reduce(
              (sum, m) => sum + m.bandwidth.download,
              0,
            ),
            totalBandwidthUp: metrics.reduce(
              (sum, m) => sum + m.bandwidth.upload,
              0,
            ),
            avgMemory:
              metrics.reduce((sum, m) => sum + m.memory, 0) / metrics.length,
            totalErrors: metrics.reduce((sum, m) => sum + m.errors.length, 0),
          };

          console.log('\n╔══════════════════════════════════════╗');
          console.log('║       📊 METRICS UPDATE              ║');
          console.log('╠══════════════════════════════════════╣');
          console.log(
            `║  Connected: ${aggregate.connectedBots}/${aggregate.totalBots}                      ║`,
          );
          console.log(
            `║  Avg Connection Time: ${aggregate.avgConnectionTime.toFixed(0)}ms          ║`,
          );
          console.log(
            `║  Total Bandwidth: ↓${aggregate.totalBandwidthDown.toFixed(1)} Mbps ↑${aggregate.totalBandwidthUp.toFixed(1)} Mbps  ║`,
          );
          console.log(
            `║  Avg Memory: ${aggregate.avgMemory.toFixed(0)} MB                  ║`,
          );
          console.log(
            `║  Total Errors: ${aggregate.totalErrors}                    ║`,
          );
          console.log('╚══════════════════════════════════════╝\n');

          // Check if test duration elapsed
          const elapsed = Date.now() - startTime;
          const remaining = Math.max(0, duration - elapsed);
          const remainingMinutes = Math.floor(remaining / 60000);
          const remainingSeconds = Math.floor((remaining % 60000) / 1000);

          console.log(
            `⏱️  Time remaining: ${remainingMinutes}m ${remainingSeconds}s\n`,
          );

          if (elapsed >= duration) {
            clearInterval(metricsInterval);
            console.log('\n╔══════════════════════════════════════╗');
            console.log('║       ✅ TEST COMPLETE               ║');
            console.log('╚══════════════════════════════════════╝\n');

            // Terminate all bots
            console.log('Terminating all bots...');
            await axios.delete(`${LOAD_TEST_API}/load-testing/bots`);
            console.log('✅ All bots terminated\n');

            process.exit(0);
          }
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : 'Unknown error';
          console.error('❌ Error fetching metrics:', errorMessage);
        }
      })();
    }, 10000); // Every 10 seconds
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    console.error('\n❌ Load test failed:', errorMessage);
    if (axios.isAxiosError(error) && error.response) {
      console.error('Response data:', error.response.data);
    }
    process.exit(1);
  }
}

runLoadTest();
