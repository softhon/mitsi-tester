const axios = require('axios');

async function testAPI() {
  try {
    console.log('Testing API at http://localhost:3002/load-testing/scenario');
    const response = await axios.post('http://localhost:3002/load-testing/scenario', {
      meetingId: 'test-room',
      authKey: 'test-key',
      scenario: 'quick'
    });
    console.log('✅ Success:', response.data);
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
    console.error('Status:', error.response?.status);
    console.error('Full error:', error.message);
  }
}

testAPI();
