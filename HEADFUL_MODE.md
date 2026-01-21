# Headful Mode - Load Testing with Visible Browsers

By default, all bots run in headless mode (no visible browser windows). For debugging and visualization, you can run bots in **headful mode** where browser windows are visible.

## Quick Start

### Option 1: Use npm scripts (recommended)

```bash
# Debug mode - 10 bots with visible browsers
npm run load-test:debug

# Quick scenario (10 bots) - headful
npm run load-test:quick:headful

# Standard scenario (50 bots) - headful
npm run load-test:standard:headful
```

### Option 2: Use environment variable

```bash
# Run any scenario in headful mode
HEADLESS=false npm run load-test:quick
HEADLESS=false npm run load-test:standard
HEADLESS=false npm run load-test:stress
```

### Option 3: Use the API directly

```bash
# Launch 3 bots in headful mode
curl -X POST http://localhost:3002/load-testing/launch-bots \
  -H "Content-Type: application/json" \
  -d '{
    "meetingId": "test-room",
    "authKey": "test-key",
    "count": 3,
    "headless": false
  }'

# Run a scenario in headful mode
curl -X POST http://localhost:3002/load-testing/scenario \
  -H "Content-Type: application/json" \
  -d '{
    "meetingId": "test-room",
    "authKey": "test-key",
    "scenario": "quick",
    "headless": false
  }'
```

## When to Use Headful Mode

✅ **DO use headful mode for:**
- Debugging bot behavior
- Verifying UI rendering
- Demonstrating the load testing system
- Testing with small numbers of bots (1-10)
- Visual inspection of the meeting interface

❌ **DON'T use headful mode for:**
- Large-scale load tests (50+ bots)
- Automated CI/CD testing
- Performance benchmarking
- Extended duration tests

## Performance Impact

Headful mode has additional overhead:
- **Memory:** ~50% more RAM per bot (35-40 MB vs 24-25 MB)
- **CPU:** Higher CPU usage for rendering
- **Screen space:** Each bot opens a visible window

**Recommendation:** Limit to 10-20 bots maximum when using headful mode.

## Tips

1. **Window Management:** The browser windows will stack on top of each other. You can arrange them manually or use window management tools.

2. **Monitor Resources:** Keep an eye on your system's CPU and memory when running headful tests.

3. **Kill Bots:** If you need to stop the test early:
   ```bash
   curl -X DELETE http://localhost:3002/load-testing/bots
   ```

4. **Mixed Mode:** You can't mix headless and headful bots in a single test run. All bots in a batch will use the same mode.

## Example: Debug Single Bot

For maximum debugging visibility, launch just 1 bot:

```bash
curl -X POST http://localhost:3002/load-testing/launch-bots \
  -H "Content-Type: application/json" \
  -d '{
    "meetingId": "debug-room",
    "authKey": "test-key",
    "count": 1,
    "headless": false,
    "enableCamera": true,
    "enableMic": true
  }'
```

Then you can:
- Open DevTools in the browser window
- Inspect the console logs
- Check network requests
- Verify WebRTC connections
- See the actual UI rendering
