const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri || !uri.trim()) {
    throw new Error('MONGO_URI is missing. Add your Atlas connection string to server/.env.');
  }

  try {
    await mongoose.connect(uri, {
      dbName: 'labfix',
      serverSelectionTimeoutMS: 10000,
    });
  } catch (error) {
    if (error.name === 'MongoParseError') {
      throw new Error('MongoDB rejected the connection string format. Check MONGO_URI in server/.env.');
    }

    // Driver errors can include parts of the connection string.
    throw new Error('MongoDB connection failed. Check your Atlas credentials, IP access list, and network connection.');
  }

  console.log('Connected to MongoDB database "labfix".');
}

module.exports = connectDB;
