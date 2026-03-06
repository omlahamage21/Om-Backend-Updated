/**
 * Seeds the database with default gym and users: master_admin, gym_admin, trainer, member.
 * Run: npm run seed
 * Default password for all seed users: GymPoint@123
 */
require('dotenv').config();
const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const config = {
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017',
  mongodbDbName: process.env.MONGODB_DB_NAME || 'gympoint',
};

const SEED_PASSWORD = process.env.SEED_PASSWORD || 'GymPoint@123';
const hashedPassword = bcrypt.hashSync(SEED_PASSWORD, 10);

const seedUsers = [
  {
    name: 'Master Admin',
    email: 'master@gympoint.com',
    hashed_password: hashedPassword,
    role: 'master_admin',
    gym_id: null,
    is_active: true,
    created_at: new Date(),
  },
  {
    name: 'FitZone Admin',
    email: 'admin@gympoint.com',
    hashed_password: hashedPassword,
    role: 'gym_admin',
    gym_id: null,
    is_active: true,
    created_at: new Date(),
  },
  {
    name: 'Rajesh Kumar',
    email: 'trainer@gympoint.com',
    hashed_password: hashedPassword,
    role: 'trainer',
    gym_id: null,
    is_active: true,
    created_at: new Date(),
  },
  {
    name: 'Rahul Sharma',
    email: 'member@gympoint.com',
    hashed_password: hashedPassword,
    role: 'member',
    gym_id: null,
    is_active: true,
    created_at: new Date(),
  },
];

async function seed() {
  const client = new MongoClient(config.mongodbUri);
  try {
    await client.connect();
    const db = client.db(config.mongodbDbName);
    const usersCol = db.collection('users');
    const gymsCol = db.collection('gyms');

    const existing = await usersCol.findOne({ email: seedUsers[0].email });
    if (existing) {
      console.log('Seed data already exists. Skipping seed. (Delete seed users to re-run.)');
      process.exit(0);
      return;
    }

    const { insertedId: gymId } = await gymsCol.insertOne({
      name: 'FitZone Gym',
      address: '123 Fitness Avenue',
      created_at: new Date(),
    });

    seedUsers[1].gym_id = gymId;
    seedUsers[2].gym_id = gymId;
    seedUsers[3].gym_id = gymId;

    await usersCol.insertMany(seedUsers);
    console.log('Seed completed successfully.');
    console.log('Gym created: FitZone Gym (id: ' + gymId + ')');
    console.log('Users created (password for all: ' + SEED_PASSWORD + '):');
    console.log('  - master@gympoint.com (master_admin)');
    console.log('  - admin@gympoint.com (gym_admin)');
    console.log('  - trainer@gympoint.com (trainer)');
    console.log('  - member@gympoint.com (member)');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

seed();
