const path = require('node:path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');

dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });

// MongoDB's unique _id prevents two simultaneous runs from creating two admins.
const FIRST_ADMIN_ID = '000000000000000000000001';

async function seedAdmin() {
  const { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if ([name, email, password].some((value) => !value?.trim())) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in server/.env.');
  }

  if (Array.from(password).length < 8 || bcrypt.truncates(password)) {
    throw new Error('Admin password must have at least 8 characters and fit within 72 UTF-8 bytes.');
  }

  const admin = new User({ _id: FIRST_ADMIN_ID, name, email, password, role: 'admin' });
  try {
    await admin.validate();
  } catch {
    throw new Error('Check that ADMIN_NAME and ADMIN_EMAIL are valid.');
  }

  await connectDB();
  try {
    await User.init();
    if (await User.exists({ role: 'admin' })) {
      console.log('An admin account already exists. No account was created.');
      return;
    }

    admin.password = await bcrypt.hash(password, 12);
    await admin.save();
    console.log('Admin account created successfully.');
  } catch (error) {
    if (error.code === 11000 && await User.exists({ role: 'admin' })) {
      console.log('An admin account already exists. No account was created.');
      return;
    }

    if (error.code === 11000) {
      throw new Error('The admin email or initial account ID is already in use.');
    }
    throw new Error('Could not save the admin account. Check the database permissions and connection.');
  }
}

async function run() {
  try {
    await seedAdmin();
  } catch (error) {
    console.error(`Admin setup failed. ${error.message}`);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
    } catch {
      console.error('Could not close the MongoDB connection.');
      process.exitCode = 1;
    }
  }
}

run();
