const mongoose = require('mongoose');
const dns = require('dns');

// Configure resilient public DNS resolvers for MongoDB Atlas SRV lookups
try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch (dnsErr) {
  console.warn('DNS server configuration warning:', dnsErr.message);
}

const connectDB = async (retryCount = 0) => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 15000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error (${error.code || error.message})`);
    if (retryCount < 5) {
      console.log(`Retrying MongoDB connection in 3 seconds (attempt ${retryCount + 1}/5)...`);
      setTimeout(() => connectDB(retryCount + 1), 3000);
    } else {
      console.error('Max MongoDB connection retries reached.');
    }
  }
};

module.exports = connectDB;

