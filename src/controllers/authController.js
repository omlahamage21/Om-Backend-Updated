const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { getCollection, ObjectId, toId } = require('../db');

const ROLES = ['master_admin', 'gym_admin', 'trainer', 'member'];

async function register(req, res, next) {
  try {
    const { name, email, password, role = 'member', gym_name } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ detail: 'Name, email and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ detail: 'Password must be at least 6 characters' });
    }
    const normalizedRole = ROLES.includes(role) ? role : 'member';

    const users = getCollection('users');
    const existing = await users.findOne({ email });
    if (existing) {
      return res.status(400).json({ detail: 'Email already registered' });
    }

    let gymId = null;
    if (gym_name) {
      const gyms = getCollection('gyms');
      const { insertedId } = await gyms.insertOne({
        name: gym_name,
        address: null,
        created_at: new Date(),
      });
      gymId = insertedId;
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const { insertedId } = await users.insertOne({
      name,
      email,
      hashed_password: hashedPassword,
      role: normalizedRole,
      gym_id: gymId,
      is_active: true,
      created_at: new Date(),
    });

    const user = await users.findOne(
      { _id: insertedId },
      { projection: { hashed_password: 0 } }
    );
    res.status(201).json({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      gym_id: user.gym_id ? user.gym_id.toString() : undefined,
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ detail: 'Email and password are required' });
    }

    const users = getCollection('users');
    const user = await users.findOne({ email: email.trim() });
    if (!user) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }
    if (!user.hashed_password) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    let passwordValid = false;
    try {
      passwordValid = bcrypt.compareSync(password, user.hashed_password);
    } catch (_) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }
    if (!passwordValid) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    const secretKey = config.secretKey || 'change_me';
    const payload = { sub: user._id.toString(), role: user.role };
    const expiresIn = config.accessTokenExpireMinutes * 60;
    const accessToken = jwt.sign(payload, secretKey, { expiresIn });

    res.json({
      access_token: accessToken,
      token_type: 'bearer',
      token: accessToken,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        gym_id: user.gym_id ? user.gym_id.toString() : undefined,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login };
