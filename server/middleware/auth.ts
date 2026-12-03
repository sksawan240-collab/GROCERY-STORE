import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { AuditLog, User, type IUser } from '../models/index';
import { hasRoleAccess, type UserRole } from '../utils/businessLogic';

const RUNTIME_JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export interface AuthPayload {
  userId: string;
  role: UserRole;
  email: string;
}

export interface AuthRequest extends Request {
  user?: IUser;
  authPayload?: AuthPayload;
}

export function signAccessToken(user: { _id: mongoose.Types.ObjectId | string; role: UserRole; email: string }): string {
  const payload: AuthPayload = {
    userId: String(user._id),
    role: user.role,
    email: user.email,
  };
  return jwt.sign(payload, RUNTIME_JWT_SECRET, { expiresIn: '24h' });
}

export function verifyAccessToken(token: string): AuthPayload {
  return jwt.verify(token, RUNTIME_JWT_SECRET) as AuthPayload;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const token = authHeader.slice(7).trim();
    const decoded = verifyAccessToken(token);
    if (!mongoose.Types.ObjectId.isValid(decoded.userId)) {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }
    if (user.isBlocked || !user.isActive) {
      res.status(403).json({ error: 'Your account is deactivated or blocked. Contact support.' });
      return;
    }

    req.user = user;
    req.authPayload = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const decoded = verifyAccessToken(authHeader.slice(7).trim());
      if (mongoose.Types.ObjectId.isValid(decoded.userId)) {
        const user = await User.findById(decoded.userId);
        if (user && !user.isBlocked && user.isActive) {
          req.user = user;
          req.authPayload = decoded;
        }
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasRoleAccess(req.user.role, allowedRoles)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export async function logAudit(
  user: IUser,
  action: string,
  resource: string,
  details: string,
  resourceId?: string
): Promise<void> {
  try {
    await AuditLog.create({
      actor: user._id,
      actorName: user.name,
      actorRole: user.role,
      action,
      resource,
      resourceId,
      details,
    });
  } catch (err) {
    console.warn('[GreenCart Audit] Failed to record audit log:', (err as Error).message);
  }
}
