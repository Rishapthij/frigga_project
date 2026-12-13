const path = require('node:path');
const readline = require('node:readline/promises');
const { Writable } = require('node:stream');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');

async function promptForStaff() {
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
    const name = await terminal.question('Staff name: ', options);
    const email = await terminal.question('Staff email: ', options);
    hidden = true;
    const password = await askPassword('Staff password: ');
    const confirmation = await askPassword('Confirm password: ');
    return { name, email, password, confirmation };
  } finally {
    terminal.close();
  }
}

async function run() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('Run the Staff setup directly in an interactive terminal.');
    process.exitCode = 1;
    return;
  }

  let input;
  try {
    input = await promptForStaff();
  } catch {
    console.error('Staff setup cancelled or terminal input unavailable.');
    process.exitCode = 1;
    return;
  }

  const { name, email, password, confirmation } = input;
  if (!password.trim() || Array.from(password).length < 8 || bcrypt.truncates(password)) {
    console.error('Password must have at least 8 characters and fit within 72 UTF-8 bytes.');
    process.exitCode = 1;
    return;
  }
  if (password !== confirmation) {
    console.error('The passwords must match.');
    process.exitCode = 1;
    return;
  }

  const staff = new User({ name, email, password, role: 'staff' });
  try {
    await staff.validate();
  } catch {
    console.error('Enter a name and a valid email address.');
    process.exitCode = 1;
    return;
  }

  const duplicateMessage = 'An account with this email already exists.';
  try {
    dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });
    await connectDB();
    // Wait for the unique email index before attempting an insert.
    await User.init();
    if (await User.exists({ email: staff.email })) {
      console.error(duplicateMessage);
      process.exitCode = 1;
      return;
    }

    staff.password = await bcrypt.hash(password, 12);
    await staff.save();
    console.log('Staff account created successfully.');
  } catch (error) {
    console.error(error.code === 11000
      ? duplicateMessage
      : 'Staff account setup failed. Check the database connection and permissions.');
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
