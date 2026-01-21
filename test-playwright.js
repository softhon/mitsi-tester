const { chromium } = require('playwright');

async function test() {
  console.log('Testing Playwright...');
  try {
    const browser = await chromium.launch({ headless: true });
    console.log('✅ Browser launched successfully');
    const page = await browser.newPage();
    console.log('✅ Page created successfully');
    await page.goto('https://example.com');
    console.log('✅ Navigation successful');
    await browser.close();
    console.log('✅ Playwright is working correctly!');
  } catch (error) {
    console.error('❌ Playwright error:', error.message);
    console.error(error.stack);
  }
}

test();
