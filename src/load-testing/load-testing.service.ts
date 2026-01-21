import { Injectable, Logger } from '@nestjs/common';
import { chromium, Browser, BrowserContext, Page } from 'playwright';

// Extended window types for metrics exposure
interface MitsiConfig {
  userId: string;
  userName: string;
  autoJoin: boolean;
  enableCamera?: boolean;
  enableMic?: boolean;
  exposeMetrics?: boolean;
}

interface MitsiStore {
  getState: () => {
    peers: {
      others: Record<string, unknown>;
    };
  };
}

interface MitsiPerformanceMetrics {
  peersCount: number;
  activeSpeakers?: number;
  memory: number;
  fps?: number;
}

interface ExtendedWindow extends Window {
  mitsiConfig?: MitsiConfig;
  mitsiJoined?: boolean;
  __mitsiStore__?: MitsiStore;
  __mitsiMediaService__?: unknown;
  __mitsiPerformanceMetrics__?: MitsiPerformanceMetrics;
}

interface ExtendedPerformance extends Performance {
  memory?: {
    usedJSHeapSize: number;
    totalJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
}

interface PageWithInterval extends Page {
  __metricsInterval?: NodeJS.Timeout;
}

export interface BotConfig {
  meetingId: string;
  authKey: string;
  userId: string;
  name: string;
  shouldEnableCamera?: boolean;
  shouldEnableMic?: boolean;
  headless?: boolean;
}

export interface LoadTestMetrics {
  botId: string;
  connected: boolean;
  connectionTime: number; // ms to join
  peersCount: number;
  bandwidth: {
    download: number; // Mbps
    upload: number;
  };
  cpu: number; // percentage
  memory: number; // MB
  fps: number;
  errors: string[];
}

@Injectable()
export class LoadTestingService {
  private readonly logger = new Logger(LoadTestingService.name);
  private browsers: Map<string, Browser> = new Map();
  private contexts: Map<string, BrowserContext> = new Map();
  private pages: Map<string, PageWithInterval> = new Map();
  private metrics: Map<string, LoadTestMetrics> = new Map();

  async launchBot(config: BotConfig): Promise<string> {
    const botId = `bot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    try {
      this.logger.log(`[${botId}] Starting bot launch...`);

      // Launch browser with fake media stream
      const isHeadless = config.headless !== false; // default to true
      this.logger.log(
        `[${botId}] Launching Chromium browser (${isHeadless ? 'headless' : 'headful'})...`,
      );
      const browser = await chromium.launch({
        headless: isHeadless,
        args: [
          '--use-fake-ui-for-media-stream',
          '--use-fake-device-for-media-stream',
          '--allow-running-insecure-content',
          '--no-sandbox',
          '--autoplay-policy=no-user-gesture-required',
          '--disable-dev-shm-usage',
          '--disable-gpu',
        ],
      });
      this.logger.log(`[${botId}] Browser launched successfully`);

      this.logger.log(`[${botId}] Creating browser context...`);
      const context = await browser.newContext({
        permissions: ['camera', 'microphone'],
        viewport: { width: 1280, height: 720 },
      });
      this.logger.log(`[${botId}] Context created successfully`);

      this.logger.log(`[${botId}] Creating new page...`);
      const page = await context.newPage();
      this.logger.log(`[${botId}] Page created successfully`);

      // Listen to console messages from the browser
      page.on('console', (msg) => {
        const type = msg.type();
        const text = msg.text();
        if (
          type === 'error' ||
          type === 'warning' ||
          text.includes('mitsi') ||
          text.includes('error')
        ) {
          this.logger.log(`[${botId}] Browser ${type}: ${text}`);
        }
      });

      // Listen to page errors
      page.on('pageerror', (error) => {
        this.logger.error(
          `[${botId}] Page error: ${error.message}`,
          error.stack,
        );
      });

      // Store references
      this.browsers.set(botId, browser);
      this.contexts.set(botId, context);
      this.pages.set(botId, page);

      // Navigate to room URL
      const baseUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      const roomUrl = `${baseUrl}/${config.meetingId}`;
      this.logger.log(`[${botId}] Navigating to ${roomUrl}...`);

      // Inject configuration before navigation
      await page.addInitScript((cfg) => {
        (window as ExtendedWindow).mitsiConfig = {
          userId: cfg.userId,
          userName: cfg.name,
          autoJoin: true,
          enableCamera: cfg.shouldEnableCamera,
          enableMic: cfg.shouldEnableMic,
          exposeMetrics: true,
        };
      }, config);

      await page.goto(roomUrl, { waitUntil: 'networkidle' });
      this.logger.log(`[${botId}] Navigation successful`);

      // Debug: Check if config was injected
      const configCheck = await page.evaluate(() => {
        return (window as ExtendedWindow).mitsiConfig;
      });
      this.logger.log(`[${botId}] Config check:`, JSON.stringify(configCheck));

      // Wait a bit for React to render
      await page.waitForTimeout(2000);

      // Debug: Check page state
      const pageState = await page.evaluate(() => {
        const w = window as ExtendedWindow;
        return {
          mitsiJoined: w.mitsiJoined,
          hasStore: !!w.__mitsiStore__,
          hasMetrics: !!w.__mitsiPerformanceMetrics__,
          url: window.location.href,
        };
      });
      this.logger.log(`[${botId}] Page state:`, JSON.stringify(pageState));

      // Wait for successful join
      this.logger.log(`[${botId}] Waiting for join completion...`);
      const startTime = Date.now();
      await page.waitForFunction(
        () => (window as ExtendedWindow).mitsiJoined === true,
        { timeout: 30000 },
      );
      const connectionTime = Date.now() - startTime;
      this.logger.log(`[${botId}] Join completed in ${connectionTime}ms`);

      // Initialize metrics
      this.metrics.set(botId, {
        botId,
        connected: true,
        connectionTime,
        peersCount: 0,
        bandwidth: { download: 0, upload: 0 },
        cpu: 0,
        memory: 0,
        fps: 0,
        errors: [],
      });

      // Start metrics collection
      this.startMetricsCollection(botId, page);

      this.logger.log(
        `Bot ${botId} joined successfully in ${connectionTime}ms`,
      );
      return botId;
    } catch (error) {
      this.logger.error(`Failed to launch bot ${botId}:`, error);
      throw error;
    }
  }

  private startMetricsCollection(botId: string, page: Page): void {
    // Collect metrics every 5 seconds
    const interval = setInterval(() => {
      void (async () => {
        try {
          const metrics = await page.evaluate(() => {
            // Access performance monitor or inject metrics collector
            const w = window as ExtendedWindow;
            const perf = performance as ExtendedPerformance;
            const perfMonitor = w.__mitsiPerformanceMetrics__;
            if (perfMonitor) {
              return perfMonitor;
            }

            // Fallback: get basic metrics
            return {
              peersCount: Object.keys(
                w.__mitsiStore__?.getState()?.peers?.others || {},
              ).length,
              memory: perf.memory?.usedJSHeapSize
                ? perf.memory.usedJSHeapSize / (1024 * 1024)
                : 0,
              fps: 0,
            };
          });

          // Get WebRTC stats for bandwidth
          const rtcStats = await this.getWebRTCStats(page);

          this.metrics.set(botId, {
            ...this.metrics.get(botId)!,
            peersCount: metrics.peersCount,
            bandwidth: rtcStats.bandwidth,
            memory: metrics.memory,
            fps: metrics.fps || 0,
          });
        } catch (error) {
          this.logger.error(`Failed to collect metrics for ${botId}:`, error);
        }
      })();
    }, 5000);

    // Store interval for cleanup
    const pageWithInterval = this.pages.get(botId);
    if (pageWithInterval) {
      pageWithInterval.__metricsInterval = interval;
    }
  }

  private async getWebRTCStats(
    page: Page,
  ): Promise<{ bandwidth: { download: number; upload: number } }> {
    return page.evaluate(() => {
      // Access MediaService stats
      const w = window as ExtendedWindow;
      const mediaService = w.__mitsiMediaService__;
      if (!mediaService) {
        return { bandwidth: { download: 0, upload: 0 } };
      }

      // Get all peer connections and calculate total bandwidth
      // This would need to be implemented in MediaService to expose stats
      // For now, return mock data
      return {
        bandwidth: {
          download: 0,
          upload: 0,
        },
      };
    });
  }

  async terminateBot(botId: string): Promise<void> {
    const page = this.pages.get(botId);
    const context = this.contexts.get(botId);
    const browser = this.browsers.get(botId);

    // Clear metrics interval
    if (page?.__metricsInterval) {
      clearInterval(page.__metricsInterval);
    }

    // Clean up
    await page?.close();
    await context?.close();
    await browser?.close();

    this.pages.delete(botId);
    this.contexts.delete(botId);
    this.browsers.delete(botId);
    this.metrics.delete(botId);

    this.logger.log(`Bot ${botId} terminated`);
  }

  getMetrics(botId?: string): LoadTestMetrics | LoadTestMetrics[] {
    if (botId) {
      return this.metrics.get(botId)!;
    }
    return Array.from(this.metrics.values());
  }

  async terminateAll(): Promise<void> {
    const botIds = Array.from(this.browsers.keys());
    await Promise.all(botIds.map((id) => this.terminateBot(id)));
    this.logger.log('All bots terminated');
  }
}
