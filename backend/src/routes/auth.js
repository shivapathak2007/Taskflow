import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getSupabaseClient } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128)
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1)
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase()
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  code: z.string().trim().regex(/^\d{6}$/, 'Reset code must be 6 digits'),
  newPassword: z.string().min(6).max(128)
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(128)
});

function signToken(user) {
  return jwt.sign(
    { email: user.email, name: user.name },
    env.jwtSecret,
    { subject: user.id, expiresIn: '7d' }
  );
}

/**
 * Compares a candidate plain password against current and stored previous bcrypt hashes.
 * Returns true if the password matches any previous password hash.
 */
export async function matchesPreviousPasswordHash(candidatePassword, currentHash, previousHashes = []) {
  const hashes = [currentHash, ...(Array.isArray(previousHashes) ? previousHashes : [])].filter(Boolean);
  for (const h of hashes) {
    if (await bcrypt.compare(candidatePassword, h)) {
      return true;
    }
  }
  return false;
}

async function sendResetCodeEmail(email, code) {
  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: { user: env.smtpUser, pass: env.smtpPass }
  });

  await transporter.sendMail({
    from: env.smtpFrom || env.smtpUser,
    to: email,
    subject: 'TaskFlow AI — Password Reset Code',
    text: `Your TaskFlow AI password reset code is: ${code}\n\nThis code expires in 15 minutes. If you did not request this, ignore this email.`
  });
}

router.post('/register', authLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    const { name, email, password } = req.validatedBody;
    const supabase = getSupabaseClient();

    const { data: existing, error: lookupError } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { data: user, error: insertError } = await supabase
      .from('users')
      .insert({ name, email, password_hash: passwordHash })
      .select('id, name, email, created_at')
      .single();

    if (insertError) throw insertError;

    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody;
    const supabase = getSupabaseClient();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, name, email, password_hash, created_at')
      .eq('email', email)
      .maybeSingle();

    if (error) throw error;
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      created_at: user.created_at
    };
    const token = signToken(safeUser);
    return res.json({ token, user: safeUser });
  } catch (err) {
    return next(err);
  }
});

router.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), async (req, res, next) => {
  try {
    if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
      return res.status(503).json({
        error:
          'Password reset email delivery (SMTP) is not configured on the backend yet. Add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in environment variables to send OTP emails.'
      });
    }

    const { email } = req.validatedBody;
    const supabase = getSupabaseClient();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, email')
      .eq('email', email)
      .maybeSingle();

    if (error) throw error;

    if (user) {
      const code = String(crypto.randomInt(100000, 1000000));
      const codeHash = await bcrypt.hash(code, 10);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      const { error: resetInsertErr } = await supabase.from('password_resets').insert({
        user_id: user.id,
        code_hash: codeHash,
        expires_at: expiresAt
      });
      if (resetInsertErr) throw resetInsertErr;

      await sendResetCodeEmail(user.email, code);
    }

    return res.json({
      sent: true,
      message: 'If an account exists for that email, a 6-digit reset code has been sent.'
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', authLimiter, validateBody(resetPasswordSchema), async (req, res, next) => {
  try {
    const { email, code, newPassword } = req.validatedBody;
    const supabase = getSupabaseClient();

    const { data: user, error: userErr } = await supabase
      .from('users')
      .select('id, email, password_hash, previous_password_hashes')
      .eq('email', email)
      .maybeSingle();

    if (userErr) throw userErr;
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or reset code' });
    }

    const { data: tokenRow, error: tokenErr } = await supabase
      .from('password_resets')
      .select('*')
      .eq('user_id', user.id)
      .eq('used', false)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (tokenErr) throw tokenErr;
    if (!tokenRow || !(await bcrypt.compare(code, tokenRow.code_hash))) {
      return res.status(400).json({ error: 'Invalid or expired reset code' });
    }

    const reused = await matchesPreviousPasswordHash(
      newPassword,
      user.password_hash,
      user.previous_password_hashes
    );
    if (reused) {
      return res.status(400).json({
        error: 'New password cannot be the same as your previous password.'
      });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    const updatedHistory = [
      user.password_hash,
      ...(Array.isArray(user.previous_password_hashes) ? user.previous_password_hashes : [])
    ].slice(0, 5);

    const { error: updateErr } = await supabase
      .from('users')
      .update({
        password_hash: nextHash,
        previous_password_hashes: updatedHistory
      })
      .eq('id', user.id);

    if (updateErr) throw updateErr;

    await supabase.from('password_resets').update({ used: true }).eq('id', tokenRow.id);

    return res.json({
      reset: true,
      message: 'Password updated successfully. You can now sign in with your new password.'
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/change-password', requireAuth, validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.validatedBody;
    const supabase = getSupabaseClient();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, password_hash, previous_password_hashes')
      .eq('id', req.user.id)
      .single();

    if (error) throw error;

    const validCurrent = await bcrypt.compare(currentPassword, user.password_hash);
    if (!validCurrent) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const reused = await matchesPreviousPasswordHash(
      newPassword,
      user.password_hash,
      user.previous_password_hashes
    );
    if (reused) {
      return res.status(400).json({
        error: 'New password cannot match your current or previous password.'
      });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    const updatedHistory = [
      user.password_hash,
      ...(Array.isArray(user.previous_password_hashes) ? user.previous_password_hashes : [])
    ].slice(0, 5);

    const { error: updateErr } = await supabase
      .from('users')
      .update({
        password_hash: nextHash,
        previous_password_hashes: updatedHistory
      })
      .eq('id', user.id);

    if (updateErr) throw updateErr;
    return res.json({ changed: true, message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data: user, error } = await supabase
      .from('users')
      .select('id, name, email, created_at')
      .eq('id', req.user.id)
      .single();

    if (error) throw error;
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

export default router;
