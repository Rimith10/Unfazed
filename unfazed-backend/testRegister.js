const crypto = require('crypto')

async function testRegistration() {

  try {

    const response = await fetch(
      'http://localhost:5000/api/auth/register',
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({
          name: 'Dr. Priya Sharma',
          email: 'priya.demo@example.com',
          password: crypto.randomBytes(20).toString('hex')
        })
      }
    )

    const data = await response.json()

    console.log('Status:', response.status)
    console.log('Response:', data)

  } catch (error) {

    console.error('Test failed:', error.message)

  }
}

testRegistration()