import express, { Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import nodemailer from 'nodemailer';
import { AdminSessionExitReason } from '@prisma/client';
import { prisma } from '../database';
import { authLimiter } from '../middleware/rateLimiter';
import { createAccessToken, createRefreshTokenValue, createSessionTokens, hashRefreshToken, isAdminAccount, verifyAccessToken } from '../lib/tokens';
import { AuthRequest as VerifiedAuthRequest, getBearerToken, getIp, verifyToken } from '../middleware/auth';
import { getPermissionsForRole } from '../types/roles';
import { closeAdminSession, forceCloseAdminSessions } from '../websocket/adminPresence';

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  username: z.string().trim().min(3).max(32).regex(/^[A-Za-z0-9._-]+$/)
    .refine((value) => /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value), {
      message: 'Username must contain uppercase, lowercase and a number',
    }),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(72),
  phone: z.string().max(30).optional(),
  userType: z.enum(['user', 'investor']).optional(),
}).strict();
const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254).optional(),
  email: z.string().trim().min(1).max(254).optional(),
  password: z.string().min(1).max(72),
}).strict().refine((data) => Boolean(data.identifier || data.email), {
  message: 'Username or email is required',
});
const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254),
}).strict();
const resetPasswordSchema = z.object({
  token: z.string().length(64).regex(/^[a-f0-9]+$/),
  password: z.string().min(6).max(72),
}).strict();
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const PASSWORD_RESET_RESPONSE = 'If an eligible account exists for that email, a password reset link has been sent.';

interface AuthRequest extends Request {
  user?: any;
  sessionId?: string;
}

// Register endpoint
router.post('/register', authLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = registrationSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Invalid registration details' });
    const { name, username, email, password, phone, userType = 'user' } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();
    const normalizedPhone = phone ? String(phone).replace(/(?!^\+)\D/g, '') : null;

    if (normalizedPhone && !/^\+[1-9]\d{6,14}$/.test(normalizedPhone)) {
      return res.status(400).json({ success: false, message: 'Phone must include a valid country code' });
    }

    // Check whether email or username is already registered
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: normalizedEmail },
          { username: normalizedUsername },
        ],
      },
      select: { id: true, email: true, username: true },
    });

    if (existingUser?.email === normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered',
      });
    }
    if (existingUser?.username === normalizedUsername) {
      return res.status(409).json({
        success: false,
        message: 'Username already taken',
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const user = await prisma.user.create({
      data: {
        id: randomUUID(),
        name: name.trim(),
        username: normalizedUsername,
        email: normalizedEmail,
        password: hashedPassword,
        phone: normalizedPhone,
        role: userType,
        status: 'active',
      },
    });

    // Create JWT token
    const tokens = await createSessionTokens(user);
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        phone: user.phone,
        ...tokens,
      },
    });
  } catch (error: any) {
    console.error('Registration failed');
    res.status(500).json({
      success: false,
      message: 'Registration failed',
    });
  }
});

// Login endpoint
router.post('/login', authLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Username/email and password are required' });
    const identifier = (parsed.data.identifier || parsed.data.email || '').trim().toLowerCase();
    const password = parsed.data.password;

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { username: identifier },
        ],
      },
      include: {
        adminPermissions: { select: { permission: true } },
        userRole: {
          include: {
            rolePermissions: { include: { permission: true } },
          },
        },
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Check password
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Check if user is active
    if (user.status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Your account is not active',
      });
    }

    // Create JWT token
    const tokens = await createSessionTokens(user, {
      ipAddress: getIp(req),
      userAgent: req.get('user-agent') || null,
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        adminScope: user.adminScope,
        adminPermissionsConfigured: user.adminPermissionsConfigured,
        permissions: user.adminPermissionsConfigured
          ? user.adminPermissions.map(({ permission }) => permission)
          : user.userRole
            ? user.userRole.rolePermissions.map(({ permission }) => permission.name)
            : getPermissionsForRole(user.role),
        phone: user.phone,
        ...tokens,
      },
    });
  } catch (error: any) {
    console.error('Login failed');
    res.status(500).json({
      success: false,
      message: 'Login failed',
    });
  }
});

router.post('/logout', verifyToken, async (req: VerifiedAuthRequest, res: Response, next) => {
  try {
    if (req.sessionId) {
      await closeAdminSession(req.sessionId, req.user!.userId, AdminSessionExitReason.LOGOUT);
      await prisma.refreshToken.updateMany({
        where: { sessionId: req.sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

router.post('/forgot-password', authLimiter, async (req: Request, res: Response) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: 'Enter a valid email address' });
  }

  try {
    await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true, email: true, status: true },
    });

    if (user?.email && ['active', 'inactive'].includes(user.status)) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
        prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
          },
        }),
      ]);

      try {
        const smtpHost = process.env.SMTP_HOST?.trim();
        const smtpUser = process.env.SMTP_USER?.trim();
        const smtpPassword = process.env.SMTP_PASSWORD;
        const smtpFrom = process.env.SMTP_FROM?.trim() || smtpUser;
        const frontendUrl = process.env.FRONTEND_URL?.trim() ||
          (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
        if (!smtpHost || !smtpUser || !smtpPassword || !smtpFrom || !frontendUrl) {
          throw new Error('Password reset email is not configured');
        }

        const port = Number(process.env.SMTP_PORT) || 587;
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port,
          secure: port === 465,
          auth: { user: smtpUser, pass: smtpPassword },
        });
        const resetUrl = new URL('/forgot-password', frontendUrl);
        resetUrl.searchParams.set('token', token);
        await transporter.sendMail({
          from: smtpFrom,
          to: user.email,
          subject: 'Reset your Empire of Forex password',
          text: `Use this link to reset your password: ${resetUrl.toString()}\nThis link expires in 30 minutes. If you did not request a reset, you can ignore this email.`,
          html: `<p>We received a request to reset your Empire of Forex password.</p><p><a href="${resetUrl.toString()}">Reset your password</a></p><p>This link expires in 30 minutes. If you did not request a reset, you can ignore this email.</p>`,
        });
      } catch (emailError) {
        await prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
        console.error('Password reset email delivery failed');
      }
    }

    return res.json({ success: true, message: PASSWORD_RESET_RESPONSE });
  } catch (error) {
    console.error('Password reset request failed');
    return res.status(500).json({ success: false, message: 'Unable to process the password reset request' });
  }
});

router.post('/reset-password', authLimiter, async (req: Request, res: Response) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: 'Invalid password reset request' });
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');
    const resetToken = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!resetToken || resetToken.expiresAt <= new Date()) {
      return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired' });
    }

    const hashedPassword = await bcrypt.hash(parsed.data.password, 12);
    const resetSucceeded = await prisma.$transaction(async (transaction) => {
      const consumed = await transaction.passwordResetToken.deleteMany({
        where: { id: resetToken.id, expiresAt: { gt: new Date() } },
      });
      if (consumed.count !== 1) return false;

      const updated = await transaction.user.updateMany({
        where: { id: resetToken.userId, status: { in: ['active', 'inactive'] } },
        data: {
          password: hashedPassword,
          status: 'active',
          isActive: true,
          tokenVersion: { increment: 1 },
          permissionsVersion: { increment: 1 },
        },
      });
      if (updated.count !== 1) return false;

      await transaction.refreshToken.updateMany({
        where: { userId: resetToken.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await transaction.passwordResetToken.deleteMany({ where: { userId: resetToken.userId } });
      return true;
    });

    if (!resetSucceeded) {
      return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired' });
    }
    return res.json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    console.error('Password reset failed');
    return res.status(500).json({ success: false, message: 'Unable to reset the password' });
  }
});

router.post('/refresh', authLimiter, async (req: Request, res: Response) => {
  const parsed = z.object({ refreshToken: z.string().min(40).max(2048) }).strict().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: 'Invalid refresh token request' });
  }

  const now = new Date();
  const tokenHash = hashRefreshToken(parsed.data.refreshToken);
  try {
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            roleId: true,
            adminScope: true,
            permissionsVersion: true,
            status: true,
            isActive: true,
            tokenVersion: true,
          },
        },
      },
    });
    if (!stored) return res.status(401).json({ success: false, message: 'Invalid refresh token' });

    if (stored.sessionId) {
      if (!isAdminAccount(stored.user)) {
        await closeAdminSession(stored.sessionId, stored.userId, AdminSessionExitReason.FORCED);
        return res.status(401).json({ success: false, message: 'Admin access has been removed' });
      }
      const session = await prisma.adminSession.findUnique({
        where: { id: stored.sessionId },
        select: { adminId: true, logoutAt: true },
      });
      if (!session || session.adminId !== stored.userId || session.logoutAt) {
        return res.status(401).json({ success: false, message: 'Admin session is closed' });
      }
    }

    if (stored.consumedAt) {
      await prisma.$transaction(async (tx) => {
        await tx.refreshToken.updateMany({ where: { familyId: stored.familyId, revokedAt: null }, data: { revokedAt: now } });
        await tx.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: now } });
        await tx.user.update({
          where: { id: stored.userId },
          data: { tokenVersion: { increment: 1 }, permissionsVersion: { increment: 1 } },
        });
      });
      await forceCloseAdminSessions(stored.userId);
      return res.status(401).json({ success: false, message: 'Refresh token reuse detected' });
    }

    if (
      stored.revokedAt ||
      stored.user.status !== 'active' ||
      !stored.user.isActive ||
      stored.tokenVersion !== stored.user.tokenVersion ||
      !stored.user.roleId
    ) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }
    if (stored.expiresAt <= now) {
      if (stored.sessionId) {
        await closeAdminSession(stored.sessionId, stored.userId, AdminSessionExitReason.TOKEN_EXPIRED);
      }
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }

    const nextRefreshToken = createRefreshTokenValue(
      stored.userId,
      stored.user.tokenVersion,
      stored.sessionId || undefined
    );
    const nextTokenHash = hashRefreshToken(nextRefreshToken);
    const rotated = await prisma.$transaction(async (tx) => {
      const consumed = await tx.refreshToken.updateMany({
        where: { id: stored.id, consumedAt: null, revokedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) return false;
      await tx.refreshToken.create({
        data: {
          id: randomUUID(),
          userId: stored.userId,
          sessionId: stored.sessionId,
          tokenHash: nextTokenHash,
          familyId: stored.familyId,
          tokenVersion: stored.user.tokenVersion,
          expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        },
      });
      return true;
    });

    if (!rotated) {
      await prisma.$transaction(async (tx) => {
        await tx.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: now } });
        await tx.user.update({
          where: { id: stored.userId },
          data: { tokenVersion: { increment: 1 }, permissionsVersion: { increment: 1 } },
        });
      });
      await forceCloseAdminSessions(stored.userId);
      return res.status(401).json({ success: false, message: 'Refresh token reuse detected' });
    }

    const refreshedUser = stored.user;
    if (!refreshedUser.roleId) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }

    return res.json({
      success: true,
      data: {
        token: createAccessToken({
          ...refreshedUser,
          roleId: refreshedUser.roleId,
          sessionId: stored.sessionId || undefined,
        }),
        refreshToken: nextRefreshToken,
        ...(stored.sessionId ? { sid: stored.sessionId } : {}),
      },
    });
  } catch (error) {
    console.error('Refresh token processing failed');
    return res.status(500).json({ success: false, message: 'Unable to refresh session' });
  }
});

// Verify token endpoint
router.get('/verify', async (req: AuthRequest, res: Response) => {
  try {
    const token = getBearerToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided',
      });
    }

    const decoded = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        roleId: true,
        permissionsVersion: true,
        adminScope: true,
        status: true,
        isActive: true,
      },
    });

    if (
      !user ||
      user.status !== 'active' ||
      !user.isActive ||
      user.roleId !== decoded.roleId ||
      user.permissionsVersion !== decoded.permissionsVersion
    ) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
      });
    }

    const { status: _status, roleId: _roleId, permissionsVersion: _permissionsVersion, ...publicUser } = user;

    res.json({
      success: true,
      data: publicUser,
    });
  } catch (error: any) {
    console.error('Verify error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid token',
    });
  }
});

// Get current user endpoint
router.get('/me', async (req: AuthRequest, res: Response) => {
  try {
    const token = getBearerToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided',
      });
    }

    const decoded = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        roleId: true,
        permissionsVersion: true,
        status: true,
        isActive: true,
        adminScope: true,
      },
    });

    if (
      !user ||
      user.status !== 'active' ||
      !user.isActive ||
      user.roleId !== decoded.roleId ||
      user.permissionsVersion !== decoded.permissionsVersion
    ) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
      });
    }

    const { roleId: _roleId, permissionsVersion: _permissionsVersion, ...publicUser } = user;

    res.json({
      success: true,
      data: publicUser,
    });
  } catch (error: any) {
    console.error('Get user error:', error);
    res.status(401).json({
      success: false,
      message: 'Unauthorized',
    });
  }
});

// Google OAuth endpoint
router.post('/google', authLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = z.object({ idToken: z.string().min(20).max(8192) }).strict().safeParse(req.body);
    if (!parsed.success || !process.env.GOOGLE_CLIENT_ID) {
      return res.status(parsed.success ? 503 : 400).json({
        success: false,
        message: parsed.success ? 'Google login is not configured' : 'A valid Google ID token is required',
      });
    }

    let ticket;
    try {
      ticket = await googleClient.verifyIdToken({ idToken: parsed.data.idToken, audience: process.env.GOOGLE_CLIENT_ID });
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid Google ID token' });
    }
    const payload = ticket.getPayload();
    if (!payload?.email || payload.email_verified !== true) {
      return res.status(401).json({ success: false, message: 'Google account email is not verified' });
    }
    const email = payload.email.trim().toLowerCase();

    // Check if user exists
    let user = await prisma.user.findUnique({
      where: { email },
    });

    // If user doesn't exist, create one
    if (!user) {
      const hashedPassword = await bcrypt.hash(randomUUID(), 12);
      
      user = await prisma.user.create({
        data: {
          id: randomUUID(),
          name: payload.name?.slice(0, 100) || email.split('@')[0],
          email,
          password: hashedPassword,
          role: 'user',
          status: 'active',
        },
      });
    }

    if (user.status !== 'active') {
      return res.status(401).json({ success: false, message: 'Your account is not active' });
    }

    // Generate JWT token
    const tokens = await createSessionTokens(user, {
      ipAddress: getIp(req),
      userAgent: req.get('user-agent') || null,
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    res.json({
      success: true,
      message: 'Google login successful',
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        ...tokens,
      },
    });
  } catch {
    console.error('Google OAuth verification failed');
    res.status(500).json({
      success: false,
      message: 'Google OAuth login failed',
    });
  }
});

export default router;
