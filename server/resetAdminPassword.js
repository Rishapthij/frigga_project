const path = require('node:path');
const readline = require('node:readline/promises');
const { Writable } = require('node:stream');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('./config/db');

// This maintenance script only needs to update an existing document.
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);
const User = require('./models/User');

async function promptForReset() {
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (hidden) {
        callback();
      } else {
        process.stdout.write(chunk, encoding, callback);
      }
    },
  });
  const terminal = readline.createInterface({ input: process.stdin, output, terminal: true });
  const controller = new AbortController();
  terminal.on('SIGINT', () => terminal.close());
  terminal.once('close', () => controller.abort());
  const options = { signal: controller.signal };

  async function askPassword(prompt) {
    process.stdout.write(prompt);
    try {
      return await terminal.question('', options);
    } finally {
      process.stdout.write('\n');
    }
  }

  try {
    const email = (await terminal.question('Admin email: ', options)).trim().toLowerCase();
    hidden = true;
    const password = await askPassword('New password: ');
    const confirmation = await askPassword('Confirm new password: ');
    return { email, password, confirmation };
  } finally {
    terminal.close();
  }
}

async function run() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('Run the password reset directly in an interactive terminal.');
    process.exitCode = 1;
    return;
  }

  let input;
  try {
    input = await promptForReset();
  } catch {
    console.error('Password reset cancelled or terminal input unavailable.');
    process.exitCode = 1;
    return;
  }

  const { email, password, confirmation } = input;
  if (!email || password !== confirmation) {
    console.error('Enter an admin email and matching passwords.');
    process.exitCode = 1;
    return;
  }
  if (!password.trim() || Array.from(password).length < 8 || bcrypt.truncates(password)) {
    console.error('Password must have at least 8 characters and fit within 72 UTF-8 bytes.');
    process.exitCode = 1;
    return;
  }

  dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });
  try {
    await connectDB();
    const hash = await bcrypt.hash(password, 12);
    const result = await User.updateOne(
      { email, role: 'admin' },
      { $set: { password: hash } },
      { upsert: false, runValidators: true, timestamps: false },
    );

    if (result.matchedCount === 0) {
      console.error('No existing admin account matches that email.');
      process.exitCode = 1;
      return;
    }
    console.log('Admin password reset successfully.');
  } catch {
    console.error('Admin password reset failed. Check the database configuration and connection.');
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
