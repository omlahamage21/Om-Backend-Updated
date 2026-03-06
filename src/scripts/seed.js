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
const { PROTECTED_MASTER_EMAIL } = require('../constants');
const PROTECTED_MASTER_PASSWORD = 'Vivek@142003';
const hashedPassword = bcrypt.hashSync(SEED_PASSWORD, 10);
const protectedMasterHashedPassword = bcrypt.hashSync(PROTECTED_MASTER_PASSWORD, 10);

const now = new Date();

const seedUsers = [
  {
    name: 'Master Admin',
    email: 'master@gympoint.com',
    hashed_password: hashedPassword,
    role: 'master_admin',
    gym_id: null,
    is_active: true,
    created_at: now,
  },
  {
    name: 'FitZone Admin',
    email: 'admin@gympoint.com',
    hashed_password: hashedPassword,
    role: 'gym_admin',
    gym_id: null,
    is_active: true,
    created_at: now,
  },
  {
    name: 'Rajesh Kumar',
    email: 'trainer@gympoint.com',
    hashed_password: hashedPassword,
    role: 'trainer',
    gym_id: null,
    is_active: true,
    created_at: now,
  },
  {
    name: 'Rahul Sharma',
    email: 'member@gympoint.com',
    hashed_password: hashedPassword,
    role: 'member',
    gym_id: null,
    is_active: true,
    created_at: now,
  },
];

const seedPlans = [
  {
    name: 'Starter Studio',
    price_display: '₹1,499',
    period_label: '/month',
    annual_display: '₹14,990/year (save 17%)',
    annual_display_alt: 'Billed annually as ₹14,990',
    description: 'Ideal for boutique studios and single-location gyms starting their digital journey.',
    features: [
      'Up to 150 active members',
      'Standard analytics dashboard',
      'Payment tracking with basic reports',
      'Lead capture and inquiry management',
      'Email support (Mon–Fri, 10am–7pm IST)',
    ],
    cta_label: 'Start with Starter Studio',
    is_featured: false,
    sort_order: 1,
    amount_paise: 149900,
    created_at: now,
    updated_at: now,
  },
  {
    name: 'Growth Gym Plus',
    price_display: '₹2,999',
    period_label: '/month',
    annual_display: '₹29,990/year (save 17%)',
    annual_display_alt: 'Billed annually as ₹29,990',
    description: 'Best for growing gyms in cities like Mumbai, Delhi, and Bengaluru that want AI-powered experiences.',
    features: [
      'Up to 600 active members',
      'Advanced revenue & member analytics',
      'Automated payment reminders & GST-ready summaries',
      'AI diet & workout plans for all members',
      'Trainer and staff management',
      'Priority email & WhatsApp support',
    ],
    cta_label: 'Choose Growth Gym Plus',
    is_featured: true,
    sort_order: 2,
    amount_paise: 299900,
    created_at: now,
    updated_at: now,
  },
  {
    name: 'Elite Chain Enterprise',
    price_display: 'Talk to sales',
    period_label: '',
    annual_display: 'Custom pricing for multi-city chains',
    annual_display_alt: 'Custom annual pricing',
    description: 'Designed for chains like MetroFit, PowerHouse, and other multi-city brands across India.',
    features: [
      'Unlimited members and locations',
      'Custom BI dashboards and data warehouse exports',
      'Centralised billing and franchise-wise reporting',
      'Dedicated success manager from Rudransh Infotech Pvt. Ltd.',
      'Custom AI models tuned to your brand programs',
      '24x7 priority support with SLA',
    ],
    cta_label: 'Schedule enterprise demo',
    is_featured: false,
    sort_order: 3,
    created_at: now,
    updated_at: now,
  },
];

async function seed() {
  const client = new MongoClient(config.mongodbUri);
  try {
    await client.connect();
    const db = client.db(config.mongodbDbName);
    const usersCol = db.collection('users');
    const gymsCol = db.collection('gyms');
    const plansCol = db.collection('plans');

    // Ensure pricing plans exist (idempotent)
    const existingPlans = await plansCol.countDocuments();
    if (existingPlans === 0) {
      await plansCol.insertMany(seedPlans);
      console.log('Seeded pricing plans for public pricing page.');
    } else {
      console.log('Pricing plans already exist, skipping plan seed.');
    }

    const existing = await usersCol.findOne({ email: seedUsers[0].email });
    if (existing) {
      console.log('Seed users already exist. Skipping user seed. (Delete seed users to re-run.)');
    } else {
      const { insertedId: gymId } = await gymsCol.insertOne({
        name: 'FitZone Gym',
        address: '123 Fitness Avenue, Andheri West, Mumbai',
        created_at: now,
      });

      seedUsers[0].email_verified = true;
      seedUsers[1].email_verified = true;
      seedUsers[2].email_verified = true;
      seedUsers[3].email_verified = true;

      seedUsers[1].gym_id = gymId;
      seedUsers[2].gym_id = gymId;
      seedUsers[3].gym_id = gymId;

      await usersCol.insertMany(seedUsers);
      console.log('Seeded default gym and users.');
      console.log('Gym created: FitZone Gym (id: ' + gymId + ')');
      console.log('Users created (password for all: ' + SEED_PASSWORD + '):');
      console.log('  - master@gympoint.com (master_admin)');
      console.log('  - admin@gympoint.com (gym_admin)');
      console.log('  - trainer@gympoint.com (trainer)');
      console.log('  - member@gympoint.com (member)');
    }

    // Ensure protected master admin exists and cannot be deleted (upsert by email)
    const protectedMaster = await usersCol.findOne({ email: PROTECTED_MASTER_EMAIL });
    if (!protectedMaster) {
      await usersCol.insertOne({
        name: 'Rudransh Infotech Master',
        email: PROTECTED_MASTER_EMAIL,
        hashed_password: protectedMasterHashedPassword,
        role: 'master_admin',
        gym_id: null,
        is_active: true,
        email_verified: true,
        is_protected: true,
        created_at: now,
      });
      console.log('Protected master admin created: ' + PROTECTED_MASTER_EMAIL + ' (password: ' + PROTECTED_MASTER_PASSWORD + ')');
    } else {
      // Keep password and role in sync if already exists
      await usersCol.updateOne(
        { email: PROTECTED_MASTER_EMAIL },
        {
          $set: {
            hashed_password: protectedMasterHashedPassword,
            role: 'master_admin',
            is_active: true,
            is_protected: true,
            email_verified: true,
            updated_at: new Date(),
          },
        }
      );
      console.log('Protected master admin updated: ' + PROTECTED_MASTER_EMAIL);
    }
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

seed();
