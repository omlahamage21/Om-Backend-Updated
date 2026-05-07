const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const config = require('../config');
const { getCollection, toId } = require('../db');
const {
  sendVerificationEmail,
  sendPasswordResetEmail,
  isEmailConfigured,
} = require('../services/emailService');

const ROLES = ['master_admin', 'gym_admin', 'trainer', 'member'];

function signToken(user) {
  const payload = { sub: user._id.toString(), role: user.role };
  const expiresIn = config.accessTokenExpireMinutes * 60;
  return jwt.sign(payload, config.secretKey, { expiresIn });
}

function toUserResponse(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    gym_id: user.gym_id ? user.gym_id.toString() : undefined,
    onboarding_completed: user.onboarding_completed !== false,
    profile_image_url: user.profile_image_url || null,
  };
}

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function checkEmail(req, res, next) {
  try {
    const email = (req.query.email || req.body?.email || '').toString().trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ detail: 'Email is required' });
    }
    const users = getCollection('users');
    const existing = await users.findOne({ email });
    res.json({ available: !existing });
  } catch (err) {
    next(err);
  }
}

async function register(req, res, next) {
  try {
    const { name, email, password, phone, role = 'member', gym_name, gym_location, gym_id: bodyGymId } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ detail: 'Name, email and password are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ detail: 'Password must be at least 8 characters' });
    }
    const normalizedRole = ROLES.includes(role) ? role : 'member';

    const users = getCollection('users');
    const existing = await users.findOne({ email });
    if (existing) {
      return res.status(400).json({ detail: 'Email already registered' });
    }

    let gymId = null;
    let createdGymId = null;
    if (normalizedRole === 'gym_admin' && gym_name) {
      const gyms = getCollection('gyms');
      const address = gym_location && String(gym_location).trim() ? String(gym_location).trim() : null;
      const { insertedId } = await gyms.insertOne({
        name: gym_name.trim(),
        address,
        plan: 'basic',
        status: 'active',
        is_verified: false,
        verified_at: null,
        verified_by: null,
        created_at: new Date(),
      });
      gymId = insertedId;
      createdGymId = insertedId;
    }
    if ((normalizedRole === 'trainer' || normalizedRole === 'member') && bodyGymId) {
      const gyms = getCollection('gyms');
      const gid = toId(bodyGymId);
      if (gid) {
        const gym = await gyms.findOne({ _id: gid });
        if (gym && gym.is_verified !== false && gym.status !== 'suspended') gymId = gid;
      }
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const now = new Date();
    const { insertedId } = await users.insertOne({
      name,
      email,
      hashed_password: hashedPassword,
      phone: phone !== undefined ? (String(phone).trim() || null) : null,
      role: normalizedRole,
      gym_id: gymId,
      is_active: true,
      email_verified: false,
      approval_status: normalizedRole === 'trainer' || normalizedRole === 'member' ? 'pending' : 'approved',
      approved_at: null,
      approved_by: null,
      rejected_at: null,
      rejected_by: null,
      rejection_reason: null,
      created_at: now,
      updated_at: now,
    });

    // Backfill gym ownership metadata for master-admin review (registration creates the gym before the user exists).
    if (createdGymId) {
      try {
        const gyms = getCollection('gyms');
        await gyms.updateOne(
          { _id: createdGymId },
          {
            $set: {
              created_by: insertedId,
              created_by_name: name,
              created_by_email: email,
              updated_at: now,
            },
          }
        );
      } catch {
        // Non-blocking; gym still exists and can be verified by master admin.
      }
    }

    const user = await users.findOne(
      { _id: insertedId },
      { projection: { hashed_password: 0 } }
    );

    const codesCol = getCollection('email_verifications');
    const code = generateCode();
    const expires = new Date(Date.now() + 10 * 60 * 1000);
    await codesCol.deleteMany({ user_id: insertedId });
    await codesCol.insertOne({
      user_id: insertedId,
      email,
      code,
      expires_at: expires,
      created_at: now,
    });

    try {
      await sendVerificationEmail({ to: email, name, code });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Failed to send verification email:', err.message);
      if (config.nodeEnv === 'development') {
        // eslint-disable-next-line no-console
        console.log('\n[GymPoint] Verification email failed. Use this code on verify-email page:');
        // eslint-disable-next-line no-console
        console.log(`  Email: ${email}  |  Code: ${code}\n`);
      } else if (isEmailConfigured()) {
        return res.status(503).json({
          detail: 'We could not send the verification email. Please try again later or contact support.',
        });
      }
    }

    res.status(201).json({
      message: 'Account created. Please verify your email using the 6-digit code sent to you.',
      requires_verification: true,
      email: user.email,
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

    if (user.email_verified === false) {
      return res.status(403).json({
        detail: 'Email not verified. Please verify your email using the 6-digit code we sent.',
      });
    }

    const approval = user.approval_status || 'approved';
    if ((user.role === 'trainer' || user.role === 'member') && approval !== 'approved') {
      return res.status(403).json({
        detail: approval === 'rejected'
          ? 'Your account was rejected by the gym admin. Please contact the gym for help.'
          : 'Your account is pending approval by the gym admin. Please wait for approval to sign in.',
        approval_status: approval,
      });
    }

    // Expiry enforcement: trainer/member access expires (effective = min(user.access_expires_at, gym.subscription_expiry)).
    if ((user.role === 'trainer' || user.role === 'member') && user.gym_id) {
      const gyms = getCollection('gyms');
      const gym = await gyms.findOne({ _id: toId(user.gym_id) }, { projection: { subscription_expiry: 1 } });
      const userExp = user.access_expires_at ? new Date(user.access_expires_at) : null;
      const gymExp = gym?.subscription_expiry ? new Date(gym.subscription_expiry) : null;
      const candidates = [userExp, gymExp].filter((d) => d && !Number.isNaN(d.getTime()));
      const effective = candidates.length ? new Date(Math.min(...candidates.map((d) => d.getTime()))) : null;
      if (effective && effective.getTime() < Date.now()) {
        return res.status(403).json({
          detail: 'Your account access has expired. Please contact your gym admin.',
          access_expires_at: effective.toISOString(),
          access_status: 'expired',
        });
      }
    }

    // Gym trial: start 14-day trial on first gym_admin login (idempotent).
    if (user.role === 'gym_admin' && user.gym_id) {
      try {
        const gyms = getCollection('gyms');
        const gid = toId(user.gym_id);
        if (gid) {
          const gym = await gyms.findOne(
            { _id: gid },
            { projection: { trial_started_at: 1, trial_expires_at: 1, subscription_expiry: 1, plan_id: 1 } }
          );
          const hasActiveSub =
            gym?.subscription_expiry && new Date(gym.subscription_expiry).getTime() > Date.now();
          const hasTrial = Boolean(gym?.trial_started_at && gym?.trial_expires_at);

          if (!hasActiveSub && !hasTrial) {
            const now = new Date();
            const expires = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
            await gyms.updateOne(
              { _id: gid },
              {
                $set: {
                  trial_started_at: now,
                  trial_expires_at: expires,
                  updated_at: now,
                },
              }
            );
          }
        }
      } catch {
        // Non-blocking: login must still succeed.
      }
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
        onboarding_completed: user.onboarding_completed !== false,
        profile_image_url: user.profile_image_url || null,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getGoogleAuthUrl(req, res, next) {
  try {
    const frontendCallback = `${config.appBaseUrl}/auth/callback`;
    if (!config.googleClientId || !config.googleClientSecret) {
      console.error('[OAuth Error] Google credentials not configured');
      return res.redirect(`${frontendCallback}#error=not_configured`);
    }
    const redirectUri = `${config.backendPublicUrl}/auth/google/callback`;
    console.log('[OAuth] Initiating Google auth flow:', { redirectUri });
    const state = jwt.sign(
      { r: crypto.randomBytes(16).toString('hex'), t: Date.now() },
      config.secretKey,
      { expiresIn: '10m' }
    );
    const client = new OAuth2Client(
      config.googleClientId,
      config.googleClientSecret,
      redirectUri
    );
    const url = client.generateAuthUrl({
      access_type: 'offline',
      scope: ['openid', 'email', 'profile'],
      state,
      prompt: 'consent',
    });
    res.redirect(url);
  } catch (err) {
    console.error('[OAuth Error] Failed to generate auth URL:', err.message);
    next(err);
  }
}

async function googleCallback(req, res, next) {
  try {
    const { code, state } = req.query;
    const frontendCallback = `${config.appBaseUrl}/auth/callback`;
    console.log('[OAuth Callback] Received request');
    
    if (!code || typeof code !== 'string') {
      console.error('[OAuth Callback] Missing or invalid code');
      return res.redirect(`${frontendCallback}#error=missing_code`);
    }
    
    let decoded;
    try {
      decoded = jwt.verify(state, config.secretKey);
      if (!decoded || !decoded.r) throw new Error('Invalid state');
    } catch (err) {
      console.error('[OAuth Callback] Invalid state:', err.message);
      return res.redirect(`${frontendCallback}#error=invalid_state`);
    }

    const redirectUri = `${config.backendPublicUrl}/auth/google/callback`;
    const client = new OAuth2Client(
      config.googleClientId,
      config.googleClientSecret,
      redirectUri
    );
    
    const { tokens } = await client.getToken({ code, redirect_uri: redirectUri });
    client.setCredentials({ tokens });
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: config.googleClientId,
    });
    const payload = ticket.getPayload();
    const email = payload.email && payload.email.trim();
    const name = (payload.name || payload.given_name || email || 'User').trim();
    
    if (!email) {
      console.error('[OAuth Callback] No email from Google payload');
      return res.redirect(`${frontendCallback}#error=no_email`);
    }

    console.log('[OAuth Callback] Processing user:', email);
    const users = getCollection('users');
    let user = await users.findOne({ email });
    const now = new Date();

    if (!user) {
      console.log('[OAuth Callback] Creating new user:', email);
      const { insertedId } = await users.insertOne({
        name,
        email,
        hashed_password: null,
        role: 'member',
        gym_id: null,
        is_active: true,
        email_verified: true,
        auth_provider: 'google',
        onboarding_completed: false,
        created_at: now,
        updated_at: now,
      });
      user = await users.findOne({ _id: insertedId }, { projection: { hashed_password: 0 } });
    } else {
      if (user.auth_provider !== 'google' && user.hashed_password) {
        console.error('[OAuth Callback] Email exists with different auth provider:', email);
        return res.redirect(`${frontendCallback}#error=email_exists`);
      }
      console.log('[OAuth Callback] Updating existing user:', email);
      await users.updateOne(
        { _id: user._id },
        { $set: { name, updated_at: now, auth_provider: 'google' } }
      );
      user = await users.findOne({ _id: user._id }, { projection: { hashed_password: 0 } });
    }

    const accessToken = signToken(user);
    const onboardingRequired = user.onboarding_completed === false;
    const hash = `token=${encodeURIComponent(accessToken)}&onboarding_required=${onboardingRequired}`;
    console.log('[OAuth Callback] Redirecting to frontend:', `${frontendCallback}#${hash.substring(0, 50)}...`);
    res.redirect(`${frontendCallback}#${hash}`);
  } catch (err) {
    console.error('[OAuth Callback] Error:', err.message);
    const frontendCallback = `${config.appBaseUrl}/auth/callback`;
    res.redirect(`${frontendCallback}#error=server_error`);
    next(err);
  }
}

async function completeOnboarding(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });

    const users = getCollection('users');
    const user = await users.findOne({ _id: toId(userId) }, { projection: { hashed_password: 0 } });
    if (!user) return res.status(404).json({ detail: 'User not found' });
    if (user.onboarding_completed !== false) {
      return res.status(400).json({ detail: 'Onboarding already completed.' });
    }

    const { role, gym_name, gym_location, gym_id, phone } = req.body;
    const normalizedRole = ROLES.includes(role) ? role : 'member';
    if (normalizedRole === 'master_admin') {
      return res.status(400).json({ detail: 'Invalid role for onboarding.' });
    }

    let gymId = null;
    if (normalizedRole === 'gym_admin' && gym_name && gym_name.trim()) {
      const gyms = getCollection('gyms');
      const { insertedId } = await gyms.insertOne({
        name: gym_name.trim(),
        address: gym_location && gym_location.trim() ? gym_location.trim() : null,
        logo_url: null,
        plan: 'basic',
        status: 'active',
        is_verified: false,
        verified_at: null,
        verified_by: null,
        created_at: new Date(),
      });
      gymId = insertedId;
    } else if ((normalizedRole === 'trainer' || normalizedRole === 'member') && gym_id) {
      const gyms = getCollection('gyms');
      const gid = toId(String(gym_id).trim());
      if (!gid) return res.status(400).json({ detail: 'Invalid gym ID' });
      const gym = await gyms.findOne({ _id: gid });
      if (!gym) return res.status(400).json({ detail: 'Gym not found' });
      if (gym.status === 'suspended') return res.status(400).json({ detail: 'Gym is suspended' });
      if (gym.is_verified === false) return res.status(400).json({ detail: 'Gym is not verified yet' });
      gymId = gid;
    }

    await users.updateOne(
      { _id: user._id },
      {
        $set: {
          role: normalizedRole,
          gym_id: gymId,
          onboarding_completed: true,
          phone: phone !== undefined ? (String(phone).trim() || null) : (user.phone || null),
          ...(normalizedRole === 'trainer' || normalizedRole === 'member'
            ? {
                approval_status: 'pending',
                approved_at: null,
                approved_by: null,
                rejected_at: null,
                rejected_by: null,
                rejection_reason: null,
              }
            : { approval_status: 'approved' }),
          updated_at: new Date(),
        },
      }
    );
    const updated = await users.findOne({ _id: user._id }, { projection: { hashed_password: 0 } });

    res.json({
      detail: 'Onboarding completed.',
      user: toUserResponse(updated),
    });
  } catch (err) {
    next(err);
  }
}

const RESEND_COOLDOWN_SECONDS = 60;

async function resendVerification(req, res, next) {
  try {
    const { email } = req.body;
    const users = getCollection('users');
    const user = await users.findOne({ email: email.trim() });
    if (!user) {
      return res.status(400).json({ detail: 'No account found for this email.' });
    }
    if (user.email_verified) {
      return res.status(400).json({ detail: 'Email is already verified. You can sign in.' });
    }

    const codesCol = getCollection('email_verifications');
    const lastSent = await codesCol.findOne(
      { user_id: user._id },
      { sort: { created_at: -1 }, projection: { created_at: 1 } }
    );
    if (lastSent && lastSent.created_at) {
      const elapsed = (Date.now() - lastSent.created_at.getTime()) / 1000;
      if (elapsed < RESEND_COOLDOWN_SECONDS) {
        const retryAfter = Math.ceil(RESEND_COOLDOWN_SECONDS - elapsed);
        return res.status(429).json({
          detail: `Please wait before requesting another code. Try again in ${retryAfter} seconds.`,
          retry_after_seconds: retryAfter,
        });
      }
    }

    const code = generateCode();
    const now = new Date();
    const expires = new Date(Date.now() + 10 * 60 * 1000);
    await codesCol.deleteMany({ user_id: user._id });
    await codesCol.insertOne({
      user_id: user._id,
      email: user.email,
      code,
      expires_at: expires,
      created_at: now,
    });

    try {
      await sendVerificationEmail({ to: user.email, name: user.name, code });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Failed to send verification email:', err.message);
      if (config.nodeEnv === 'development') {
        // eslint-disable-next-line no-console
        console.log('\n[GymPoint] Resend failed. Use this code on verify-email page:', user.email, '| Code:', code, '\n');
      } else {
        return res.status(503).json({
          detail: 'We could not send the verification email. Please try again in a few minutes.',
        });
      }
    }

    res.json({
      detail: config.nodeEnv === 'development'
        ? 'Check server console for the verification code if email did not arrive.'
        : 'Verification code sent. Check your email and enter the 6-digit code.',
      retry_after_seconds: RESEND_COOLDOWN_SECONDS,
    });
  } catch (err) {
    next(err);
  }
}

async function verifyEmail(req, res, next) {
  try {
    const { email, code } = req.body;
    const users = getCollection('users');
    const user = await users.findOne({ email: email.trim() });
    if (!user) {
      return res.status(400).json({ detail: 'Invalid email or code' });
    }
    if (user.email_verified) {
      return res.status(200).json({ detail: 'Email already verified' });
    }

    const codesCol = getCollection('email_verifications');
    const record = await codesCol.findOne(
      { user_id: user._id },
      { sort: { created_at: -1 } }
    );
    if (!record || record.code !== code) {
      return res.status(400).json({ detail: 'Invalid verification code' });
    }
    if (record.expires_at && record.expires_at < new Date()) {
      return res.status(400).json({ detail: 'Verification code has expired' });
    }

    await users.updateOne({ _id: user._id }, { $set: { email_verified: true, updated_at: new Date() } });
    await codesCol.deleteMany({ user_id: user._id });

    res.json({ detail: 'Email verified successfully' });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ detail: 'Email is required' });
    }

    const isDev = config.nodeEnv === 'development';
    if (!isEmailConfigured() && !isDev) {
      return res.status(503).json({
        detail: 'Password reset email service is not configured. Please set SMTP_USER, SMTP_PASS, and EMAIL_FROM.',
      });
    }

    const users = getCollection('users');
    const user = await users.findOne({ email });

    if (user) {
      const resets = getCollection('password_resets');
      const code = generateCode();
      const expires = new Date(Date.now() + 15 * 60 * 1000);
      await resets.insertOne({
        user_id: user._id,
        email: user.email,
        code,
        expires_at: expires,
        used: false,
        created_at: new Date(),
      });
      const resetUrl = `${config.appBaseUrl}/reset-password?email=${encodeURIComponent(user.email)}`;
      try {
        await sendPasswordResetEmail({ to: user.email, name: user.name, code, resetUrl });
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('Failed to send password reset email:', err.message, err.response ? err.response : '');

        if (!isDev) {
          return res.status(503).json({
            detail: 'We could not send the password reset email. Please try again later or contact support.',
          });
        }

        // eslint-disable-next-line no-console
        console.log('\n[GymPoint] Dev fallback: password reset email failed, using reset code directly:');
        // eslint-disable-next-line no-console
        console.log(`  Email: ${user.email}  |  Code: ${code}  |  URL: ${resetUrl}\n`);

        return res.json({
          detail: 'Development mode: email delivery failed. Use the reset code from backend logs.',
          dev_fallback: true,
        });
      }
    }

    res.json({
      detail: 'If an account exists for that email, a reset code has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const { code, new_password } = req.body;
    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ detail: 'Password must be at least 6 characters' });
    }

    const users = getCollection('users');
    const user = await users.findOne({ email });
    if (!user) {
      return res.status(400).json({ detail: 'Invalid email or code' });
    }

    const resets = getCollection('password_resets');
    const record = await resets.findOne(
      { user_id: user._id, used: false },
      { sort: { created_at: -1 } }
    );
    if (!record || record.code !== code) {
      return res.status(400).json({ detail: 'Invalid reset code' });
    }
    if (record.expires_at && record.expires_at < new Date()) {
      return res.status(400).json({ detail: 'Reset code has expired' });
    }

    const hashedPassword = bcrypt.hashSync(new_password, 10);
    await users.updateOne(
      { _id: user._id },
      { $set: { hashed_password: hashedPassword, updated_at: new Date() } }
    );
    await resets.updateMany({ user_id: user._id }, { $set: { used: true } });

    res.json({ detail: 'Password has been reset successfully' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  checkEmail,
  register,
  login,
  getGoogleAuthUrl,
  googleCallback,
  completeOnboarding,
  resendVerification,
  verifyEmail,
  forgotPassword,
  resetPassword,
};
