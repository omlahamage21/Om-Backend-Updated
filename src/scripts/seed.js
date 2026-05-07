/**
 * Seeds the database with default gym and users: master_admin, gym_admin, trainer, member.
 * Also seeds 5 gyms with 3 trainers and 10 members each (if not already present).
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
    yearly_amount_paise: 1499000,
    max_members: 150,
    max_trainers: 25,
    created_at: now,
    updated_at: now,
  },
  {
    name: 'Growth Gym Plus',
    price_display: '₹2,999',
    period_label: '/month',
    annual_display: '₹29,990/year (save 17%)',
    annual_display_alt: 'Billed annually as ₹29,990',
    description: 'Best for growing gyms in cities like Pune, Delhi, and Bengaluru that want AI-powered experiences.',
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
    yearly_amount_paise: 2999000,
    max_members: 600,
    max_trainers: 60,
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
    max_members: null,
    max_trainers: null,
    created_at: now,
    updated_at: now,
  },
];

const seedTestimonials = [
  {
    name: 'Rajesh Kumar',
    role: 'Gym Owner, PowerFit Pune',
    text: 'GymPoint transformed how I manage my gym. The AI plans are a game-changer — members love the personalized experience!',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop&crop=face',
    sort_order: 1,
    created_at: now,
    updated_at: now,
  },
  {
    name: 'Priya Sharma',
    role: 'Fitness Trainer',
    text: 'I can now focus on training while GymPoint handles everything from diet plans to payment tracking. Absolutely brilliant!',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop&crop=face',
    sort_order: 2,
    created_at: now,
    updated_at: now,
  },
  {
    name: 'Arjun Patel',
    role: 'Gym Chain Manager',
    text: 'Managing 5 gym locations from one dashboard is incredible. The analytics help me make data-driven decisions every day.',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=face',
    sort_order: 3,
    created_at: now,
    updated_at: now,
  },
  {
    name: 'Neha Singh',
    role: 'Owner, Flex Fitness Bangalore',
    text: 'From member onboarding to AI-generated workout plans, everything is in one place. Our retention has improved significantly.',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80&h=80&fit=crop&crop=face',
    sort_order: 4,
    created_at: now,
    updated_at: now,
  },
  {
    name: 'Vikram Reddy',
    role: 'Founder, Iron Gym Hyderabad',
    text: 'Best investment we made for our gym. Payment tracking and member management are seamless. Highly recommend GymPoint.',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&h=80&fit=crop&crop=face',
    sort_order: 5,
    created_at: now,
    updated_at: now,
  },
];

// 5 gyms to seed; each will get 3 trainers and 10 members (platform users with gym_id)
const seedGymsWithStaff = [
  { name: 'FitZone Gym', address: '123 Fitness Avenue, Hinjewadi, Pune' },
  { name: 'PowerHouse Delhi', address: '45 Connaught Place, New Delhi' },
  { name: 'Iron Gym Pune', address: '78 FC Road, Pune' },
  { name: 'Flex Fitness Bangalore', address: '12 Koramangala 5th Block, Bangalore' },
  { name: 'Alpha Gym Hyderabad', address: '56 Jubilee Hills, Hyderabad' },
];

const memberFirstNames = ['Aarav', 'Vihaan', 'Arjun', 'Kabir', 'Ishaan', 'Vivaan', 'Aditya', 'Sai', 'Rohan', 'Karan'];
const memberLastNames = ['Sharma', 'Patel', 'Singh', 'Gupta', 'Verma', 'Reddy', 'Iyer', 'Mehta', 'Nair', 'Khan'];

function makeSeedMemberDocument(gymIndex, memberIndex, gymId, gymName) {
  const firstName = memberFirstNames[(gymIndex + memberIndex) % memberFirstNames.length];
  const lastName = memberLastNames[(gymIndex * 3 + memberIndex) % memberLastNames.length];
  const name = `${firstName} ${lastName}`;
  const email = `seed_member_${gymIndex + 1}_${memberIndex + 1}@seed.gympoint.com`;
  const joinMonth = (memberIndex % 9) + 1;
  const createdAt = new Date(Date.UTC(2026, joinMonth, Math.min(28, memberIndex + 1), 8, 30, 0));

  return {
    gym_id: gymId,
    name,
    email,
    phone: `+91 98${String(gymIndex + 1).padStart(2, '0')}${String(memberIndex + 1).padStart(4, '0')}`,
    status: 'active',
    city: gymName.includes('Mumbai') ? 'Mumbai' : gymName.includes('Delhi') ? 'Delhi' : gymName.includes('Pune') ? 'Pune' : gymName.includes('Bangalore') ? 'Bangalore' : 'Hyderabad',
    created_at: createdAt,
  };
}

function makeSeedAiPlan(memberDoc, gymName, memberIndex) {
  const goals = ['Fat Loss', 'Muscle Gain', 'Strength Building', 'Mobility', 'General Fitness'];
  const preferences = ['Vegetarian', 'High Protein', 'Balanced Meals', 'Low Carb', 'Performance Focus'];
  const goal = goals[memberIndex % goals.length];
  const preference = preferences[(memberIndex + gymName.length) % preferences.length];
  const createdAt = new Date(Date.UTC(2026, (memberIndex % 9) + 1, Math.min(28, memberIndex + 1), 10, 0, 0));

  return {
    member_id: memberDoc._id,
    gym_id: memberDoc.gym_id,
    goal,
    preferences: preference,
    workout_plan: `AI-generated workout plan for ${memberDoc.name} focusing on ${goal.toLowerCase()}.`,
    meal_plan: `AI-generated meal plan for ${memberDoc.name} with ${preference.toLowerCase()} meals.`,
    created_by: null,
    created_at: createdAt,
    updated_at: createdAt,
  };
}

function makeSeedTrainer(gymIndex, trainerIndex, gymId) {
  return {
    name: `Trainer ${trainerIndex} Gym${gymIndex + 1}`,
    email: `seed_t${trainerIndex}_gym${gymIndex + 1}@seed.gympoint.com`,
    hashed_password: hashedPassword,
    role: 'trainer',
    gym_id: gymId,
    is_active: true,
    email_verified: true,
    created_at: now,
    updated_at: now,
  };
}

function makeSeedMember(gymIndex, memberIndex, gymId) {
  return {
    name: `Member ${memberIndex} Gym${gymIndex + 1}`,
    email: `seed_m${memberIndex}_gym${gymIndex + 1}@seed.gympoint.com`,
    hashed_password: hashedPassword,
    role: 'member',
    gym_id: gymId,
    is_active: true,
    email_verified: true,
    created_at: now,
    updated_at: now,
  };
}

async function seed() {
  const client = new MongoClient(config.mongodbUri);
  try {
    await client.connect();
    const db = client.db(config.mongodbDbName);
    const usersCol = db.collection('users');
    const gymsCol = db.collection('gyms');
    const membersCol = db.collection('members');
    const aiPlansCol = db.collection('ai_plans');
    const plansCol = db.collection('plans');
    const testimonialsCol = db.collection('testimonials');

    // Ensure pricing plans exist (idempotent)
    const existingPlans = await plansCol.countDocuments();
    if (existingPlans === 0) {
      await plansCol.insertMany(seedPlans);
      console.log('Seeded pricing plans for public pricing page.');
    } else {
      console.log('Pricing plans already exist, skipping plan seed.');
    }

    // Ensure testimonials exist (idempotent)
    const existingTestimonials = await testimonialsCol.countDocuments();
    if (existingTestimonials === 0) {
      await testimonialsCol.insertMany(seedTestimonials);
      console.log('Seeded 5 testimonials for home page (Loved by Gym Owners).');
    } else {
      console.log('Testimonials already exist, skipping testimonial seed.');
    }

    const existing = await usersCol.findOne({ email: seedUsers[0].email });
    if (existing) {
      console.log('Seed users already exist. Skipping user seed. (Delete seed users to re-run.)');
    } else {
      const { insertedId: gymId } = await gymsCol.insertOne({
        name: 'FitZone Gym',
        address: '123 Fitness Avenue, Hinjewadi, Pune',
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

    // Ensure 5 gyms exist with 3 trainers and 10 members each (idempotent)
    for (const g of seedGymsWithStaff) {
      const found = await gymsCol.findOne({ name: g.name });
      if (!found) {
        await gymsCol.insertOne({
          name: g.name,
          address: g.address,
          created_at: now,
        });
        console.log('Created gym: ' + g.name);
      }
    }
    const allGyms = await gymsCol.find({}).sort({ _id: 1 }).toArray();
    const gymsToPopulate = allGyms.slice(0, 5);

    for (let gi = 0; gi < gymsToPopulate.length; gi++) {
      const gym = gymsToPopulate[gi];
      const gymId = gym._id;
      const existingTrainers = await usersCol.countDocuments({ gym_id: gymId, role: 'trainer' });
      const existingMembers = await usersCol.countDocuments({ gym_id: gymId, role: 'member' });
      const trainersNeeded = Math.max(0, 3 - existingTrainers);
      const membersNeeded = Math.max(0, 10 - existingMembers);
      if (trainersNeeded === 0 && membersNeeded === 0) continue;
      const toInsert = [];
      for (let t = 1; t <= 3 && toInsert.filter((u) => u.role === 'trainer').length < trainersNeeded; t++) {
        const email = `seed_t${t}_gym${gi + 1}@seed.gympoint.com`;
        const exists = await usersCol.findOne({ email });
        if (!exists) toInsert.push(makeSeedTrainer(gi, t, gymId));
      }
      for (let m = 1; m <= 10 && toInsert.filter((u) => u.role === 'member').length < membersNeeded; m++) {
        const email = `seed_m${m}_gym${gi + 1}@seed.gympoint.com`;
        const exists = await usersCol.findOne({ email });
        if (!exists) toInsert.push(makeSeedMember(gi, m, gymId));
      }
      if (toInsert.length > 0) {
        await usersCol.insertMany(toInsert);
        const addedT = toInsert.filter((u) => u.role === 'trainer').length;
        const addedM = toInsert.filter((u) => u.role === 'member').length;
        console.log('Gym "' + gym.name + '": added ' + addedT + ' trainers, ' + addedM + ' members.');
      }
    }

    // Seed public homepage metrics with real member and AI plan records.
    const seedMembersExistingCount = await membersCol.countDocuments({});
    if (seedMembersExistingCount === 0) {
      const memberDocs = [];
      for (let gi = 0; gi < gymsToPopulate.length; gi++) {
        const gym = gymsToPopulate[gi];
        for (let mi = 0; mi < 10; mi++) {
          memberDocs.push(makeSeedMemberDocument(gi, mi, gym._id, gym.name || 'Gym'));
        }
      }
      const insertedMembers = await membersCol.insertMany(memberDocs);
      console.log('Seeded member records for homepage metrics: ' + insertedMembers.insertedCount + ' members.');

      const memberRecords = await membersCol.find({}).sort({ created_at: 1 }).toArray();
      const aiPlanDocs = memberRecords.map((memberDoc, index) => {
        const gymName = gymsToPopulate.find((gym) => gym._id.toString() === memberDoc.gym_id.toString())?.name || 'Gym';
        return makeSeedAiPlan(memberDoc, gymName, index);
      });
      if (aiPlanDocs.length > 0) {
        const insertedPlans = await aiPlansCol.insertMany(aiPlanDocs);
        console.log('Seeded AI plan history for homepage metrics: ' + insertedPlans.insertedCount + ' plans.');
      }
    } else {
      console.log('Member records already exist, skipping member metric seed.');

      const existingPlansCount = await aiPlansCol.countDocuments({});
      if (existingPlansCount === 0) {
        const memberRecords = await membersCol.find({}).sort({ created_at: 1 }).toArray();
        const aiPlanDocs = memberRecords.map((memberDoc, index) => {
          const gymName = gymsToPopulate.find((gym) => gym._id.toString() === memberDoc.gym_id.toString())?.name || 'Gym';
          return makeSeedAiPlan(memberDoc, gymName, index);
        });
        if (aiPlanDocs.length > 0) {
          const insertedPlans = await aiPlansCol.insertMany(aiPlanDocs);
          console.log('Seeded AI plan history for homepage metrics: ' + insertedPlans.insertedCount + ' plans.');
        }
      } else {
        console.log('AI plan records already exist, skipping AI plan metric seed.');
      }
    }
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

seed();
