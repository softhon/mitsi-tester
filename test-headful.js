const axios = require('axios');

async function testHeadful() {
  try {
    console.log('🎬 Testing headful mode - launching 2 visible browser bots\n');
    console.log('⚠️  Browser windows will appear on your screen\n');

    const response = await axios.post('http://localhost:3002/load-testing/launch-bots', {
      meetingId: 'headful-test',
      authKey: 'test-key',
      count: 2,
      headless: false, // This enables visible browsers
      enableCamera: false,
      enableMic: true,
      rampUpDelay: 2000,
    });

    console.log('✅ Success! Bots launched:', response.data);
    console.log('\nYou should now see 2 browser windows with the Mitsi interface');
    console.log('\nPress Ctrl+C when done, then run:');
    console.log('curl -X DELETE http://localhost:3002/load-testing/bots\n');
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

testHeadful();
