const mongoose = require('mongoose')

async function connectDB() {

  try {

    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is missing')
    }

    await mongoose.connect(process.env.MONGO_URI, {
      dbName: 'unfazed',
      serverSelectionTimeoutMS: 10000
    })

    console.log('MongoDB Connected Successfully')
    console.log('Database:', mongoose.connection.name)

  } catch (error) {

    console.error('MongoDB Connection Failed')
    console.error('Error type:', error.name)

    console.error(
      'Check your MongoDB credentials and IP access list.'
    )

    process.exit(1)
  }
}

module.exports = connectDB