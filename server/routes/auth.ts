import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, signAccessToken, type AuthRequest } from '../middleware/auth';
import { Product, User } from '../models/index';
import { validatePublicRegistrationRole } from '../utils/businessLogic';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  phone: z.string().trim().min(7, 'Please provide a valid phone number').max(25),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  address: z
    .object({
      street: z.string().trim().optional(),
      city: z.string().trim().optional(),
      state: z.string().trim().optional(),
      postalCode: z.string().trim().optional(),
    })
    .optional(),
  role: z.unknown().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128),
});

const bootstrapAdminSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid admin email').toLowerCase(),
  password: z.string().min(8, 'Admin password must be at least 8 characters').max(128),
  phone: z.string().trim().max(25).optional(),
});

function sanitizeUser(user: any) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    isBlocked: Boolean(user.isBlocked),
    isActive: Boolean(user.isActive),
    addresses: user.addresses || [],
    wishlist: (user.wishlist || []).map((id: any) => String(id)),
    greenPoints: user.greenPoints || 0,
    carbonSavedKg: user.carbonSavedKg || 0,
    walletBalance: user.walletBalance || 0,
    referralCode: user.referralCode || '',
    notifications: (user.notifications || []).slice().reverse(),
    subscriptions: user.subscriptions || [],
    createdAt: user.createdAt,
  };
}

// Check if initial admin setup is needed (when ADMIN_PASSWORD env is unset and no admin exists yet)
router.get('/setup-status', async (_req, res: Response) => {
  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    const envConfigured = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
    res.json({
      needsAdminSetup: adminCount === 0 && !envConfigured,
      hasAdmin: adminCount > 0,
    });
  } catch (err) {
    res.status(500).json({ error: 'Unable to check setup status.' });
  }
});

// One-time first-run admin setup (locks permanently once any admin exists or env admin is set)
router.post('/bootstrap-admin', async (req, res: Response) => {
  try {
    const envConfigured = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
    if (envConfigured) {
      res.status(403).json({ error: 'Admin account is managed via environment configuration.' });
      return;
    }

    const existingAdmin = await User.findOne({ role: 'admin' });
    if (existingAdmin) {
      res.status(403).json({ error: 'Admin account has already been initialized.' });
      return;
    }

    const parsed = bootstrapAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin details.' });
      return;
    }

    const { name, email, password, phone } = parsed.data;
    const emailTaken = await User.findOne({ email });
    if (emailTaken) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name,
      email,
      phone: phone || '+1 (555) 234-8910',
      passwordHash,
      role: 'admin',
      isActive: true,
      isBlocked: false,
      referralCode: `GC-ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      notifications: [
        {
          title: 'GreenCart Admin Initialized',
          message: 'Your administrator workspace is ready. Start adding fresh groceries and team managers.',
          read: false,
          createdAt: new Date(),
        },
      ],
    });

    const token = signAccessToken(admin);
    res.status(201).json({
      message: 'Admin account created successfully.',
      token,
      user: sanitizeUser(admin),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to initialize admin account.' });
  }
});

// Public Registration — CUSTOMER ONLY
router.post('/register', async (req, res: Response) => {
  try {
    const roleCheck = validatePublicRegistrationRole(req.body?.role);
    if (!roleCheck.valid) {
      res.status(403).json({ error: roleCheck.error });
      return;
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
      return;
    }

    const { name, email, phone, password, address } = parsed.data;
    const existing = await User.findOne({ email });
    if (existing) {
      res.status(409).json({ error: 'An account with this email is already registered.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const addresses =
      address && address.street && address.city && address.postalCode
        ? [
            {
              label: 'Home',
              street: address.street,
              city: address.city,
              state: address.state || '',
              postalCode: address.postalCode,
              phone,
              isDefault: true,
            },
          ]
        : [];

    const user = await User.create({
      name,
      email,
      phone,
      passwordHash,
      role: 'customer', // Hardcoded customer role for all public registrations
      addresses,
      greenPoints: 25, // Welcome eco bonus points
      walletBalance: 0,
      referralCode: `GC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      notifications: [
        {
          title: 'Welcome to GreenCart',
          message: 'Thanks for choosing plastic-free grocery delivery. You earned 25 welcome Green Points.',
          read: false,
          createdAt: new Date(),
        },
      ],
    });

    res.status(201).json({
      message: 'Welcome to GreenCart! Registration successful.',
      user: sanitizeUser(user),
    });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// Login (All Roles)
router.post('/login', async (req, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter email and password.' });
      return;
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.isBlocked || !user.isActive) {
      res.status(403).json({ error: 'This account is deactivated or blocked. Contact an administrator.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signAccessToken(user);
    res.json({
      message: `Access Granted. Welcome back, ${user.name}!`,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
});

// Current authenticated user
router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.user!._id).populate('subscriptions.product', 'name price unit images');
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  } catch {
    res.status(500).json({ error: 'Failed to load account profile.' });
  }
});

// Update profile, addresses, notifications, subscriptions
router.put('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().max(25).optional(),
      addresses: z
        .array(
          z.object({
            label: z.string().trim().min(1).max(40),
            street: z.string().trim().min(2).max(160),
            city: z.string().trim().min(2).max(80),
            state: z.string().trim().max(80).optional().default(''),
            postalCode: z.string().trim().min(3).max(20),
            phone: z.string().trim().max(25).optional().default(''),
            isDefault: z.boolean().optional().default(false),
          })
        )
        .optional(),
      markNotificationsRead: z.boolean().optional(),
      walletTopUp: z.number().min(0).max(500).optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
      return;
    }

    const user = await User.findById(req.user!._id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (parsed.data.name) user.name = parsed.data.name;
    if (parsed.data.phone !== undefined) user.phone = parsed.data.phone;
    if (parsed.data.addresses) user.addresses = parsed.data.addresses;
    if (parsed.data.markNotificationsRead) {
      user.notifications.forEach((n: any) => {
        n.read = true;
      });
    }
    if (parsed.data.walletTopUp && parsed.data.walletTopUp > 0) {
      user.walletBalance = Number(((user.walletBalance || 0) + parsed.data.walletTopUp).toFixed(2));
    }

    await user.save();
    res.json({ message: 'Profile updated.', user: sanitizeUser(user) });
  } catch {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Add or toggle recurring subscription
router.post('/subscriptions', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      productId: z.string().min(1),
      quantity: z.number().int().min(1).max(50).default(1),
      frequency: z.enum(['daily', 'weekly', 'biweekly']).default('weekly'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid subscription details.' });
      return;
    }

    const product = await Product.findById(parsed.data.productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const user = await User.findById(req.user!._id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + (parsed.data.frequency === 'daily' ? 1 : parsed.data.frequency === 'weekly' ? 7 : 14));

    user.subscriptions.push({
      product: product._id,
      quantity: parsed.data.quantity,
      frequency: parsed.data.frequency,
      nextDeliveryDate: nextDate,
      active: true,
    });
    await user.save();

    const populated = await User.findById(user._id).populate('subscriptions.product', 'name price unit images');
    res.status(201).json({ message: 'Recurring delivery scheduled.', user: sanitizeUser(populated) });
  } catch {
    res.status(500).json({ error: 'Unable to create subscription.' });
  }
});

router.delete('/subscriptions/:subId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.user!._id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.subscriptions = user.subscriptions.filter((s: any) => String(s._id) !== req.params.subId);
    await user.save();
    const populated = await User.findById(user._id).populate('subscriptions.product', 'name price unit images');
    res.json({ message: 'Subscription removed.', user: sanitizeUser(populated) });
  } catch {
    res.status(500).json({ error: 'Unable to remove subscription.' });
  }
});

// Change password
router.put('/change-password', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
      return;
    }

    const user = await User.findById(req.user!._id).select('+passwordHash');
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!valid) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await user.save();
    res.json({ message: 'Password updated successfully.' });
  } catch {
    res.status(500).json({ error: 'Unable to update password.' });
  }
});

// Forgot password — generates 6-digit OTP stored securely hashed in MongoDB
router.post('/forgot-password', async (req, res: Response) => {
  try {
    const schema = z.object({ email: z.string().trim().email().toLowerCase() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const user = await User.findOne({ email: parsed.data.email }).select('+resetOtpHash +resetOtpExpires');
    if (!user) {
      // Do not reveal account existence
      res.json({ message: 'If an account matches that email, a 6-digit reset OTP has been generated.' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 999999));
    user.resetOtpHash = await bcrypt.hash(otp, 10);
    user.resetOtpExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const responseBody: Record<string, unknown> = {
      message: 'A 6-digit password reset OTP has been generated and expires in 15 minutes.',
    };
    if (process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST) {
      responseBody.previewOtp = otp;
    }
    res.json(responseBody);
  } catch {
    res.status(500).json({ error: 'Failed to generate reset OTP.' });
  }
});

// Reset password using OTP
router.post('/reset-password', async (req, res: Response) => {
  try {
    const schema = z.object({
      email: z.string().trim().email().toLowerCase(),
      otp: z.string().trim().length(6, 'Enter the 6-digit OTP'),
      newPassword: z.string().min(6, 'Password must be at least 6 characters').max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
      return;
    }

    const user = await User.findOne({ email: parsed.data.email }).select('+passwordHash +resetOtpHash +resetOtpExpires');
    if (!user || !user.resetOtpHash || !user.resetOtpExpires || user.resetOtpExpires.getTime() < Date.now()) {
      res.status(400).json({ error: 'Invalid or expired OTP.' });
      return;
    }

    const validOtp = await bcrypt.compare(parsed.data.otp, user.resetOtpHash);
    if (!validOtp) {
      res.status(400).json({ error: 'Invalid or expired OTP.' });
      return;
    }

    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    user.resetOtpHash = undefined;
    user.resetOtpExpires = undefined;
    await user.save();

    res.json({ message: 'Password reset successful. You can now sign in with your new password.' });
  } catch {
    res.status(500).json({ error: 'Password reset failed.' });
  }
});

export default router;
