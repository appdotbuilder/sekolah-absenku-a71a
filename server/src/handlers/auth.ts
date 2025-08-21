import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput, type AuthResponse, type User } from '../schema';
import { eq } from 'drizzle-orm';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

// Simple JWT implementation using Node.js crypto
const JWT_SECRET = process.env['JWT_SECRET'] || 'your-secret-key';

// Simple base64url encoding
function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

function base64UrlDecode(str: string): string {
  str += new Array(5 - str.length % 4).join('=');
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
}

// Simple JWT implementation
function createJWT(payload: any, secret: string, expiresIn: string = '24h'): string {
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  };

  const now = Math.floor(Date.now() / 1000);
  const exp = now + (expiresIn === '24h' ? 24 * 60 * 60 : 60 * 60); // 24h or 1h

  const jwtPayload = {
    ...payload,
    iat: now,
    exp: exp
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(jwtPayload));
  
  const signature = createHash('sha256')
    .update(`${encodedHeader}.${encodedPayload}.${secret}`)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

function verifyJWT(token: string, secret: string): any {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }

  const [encodedHeader, encodedPayload, signature] = parts;
  
  // Verify signature
  const expectedSignature = createHash('sha256')
    .update(`${encodedHeader}.${encodedPayload}.${secret}`)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

  if (signature !== expectedSignature) {
    throw new Error('Invalid signature');
  }

  // Decode payload
  const payload = JSON.parse(base64UrlDecode(encodedPayload));
  
  // Check expiration
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) {
    throw new Error('Token expired');
  }

  return payload;
}

// Simple password hashing using Node.js crypto
function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = createHash('sha256').update(password + salt).digest('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, hashedPassword: string): boolean {
  const [salt, hash] = hashedPassword.split(':');
  if (!salt || !hash) return false;
  
  const expectedHash = createHash('sha256').update(password + salt).digest('hex');
  
  // Use timing-safe comparison
  return timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(expectedHash, 'hex'));
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  try {
    // Find user by login identifier
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.login_identifier, input.login_identifier))
      .execute();

    if (users.length === 0) {
      return {
        success: false,
        message: 'Invalid credentials'
      };
    }

    const user = users[0];

    // Verify password
    const passwordValid = verifyPassword(input.password, user.password);
    if (!passwordValid) {
      return {
        success: false,
        message: 'Invalid credentials'
      };
    }

    // Generate JWT token
    const token = createJWT(
      { 
        userId: user.id, 
        role: user.role,
        login_identifier: user.login_identifier
      },
      JWT_SECRET,
      '24h'
    );

    // Return success response (exclude password from user data)
    const { password, ...userWithoutPassword } = user;
    
    return {
      success: true,
      user: userWithoutPassword as User,
      token,
      message: 'Login successful'
    };
  } catch (error) {
    console.error('Login failed:', error);
    return {
      success: false,
      message: 'Login failed due to server error'
    };
  }
}

export async function logout(): Promise<{ success: boolean; message: string }> {
  // In a stateless JWT implementation, logout is handled client-side by removing the token
  // In production, you might want to implement token blacklisting
  return {
    success: true,
    message: 'Logged out successfully'
  };
}

export async function verifyToken(token: string): Promise<AuthResponse> {
  try {
    // Verify JWT token
    const decoded = verifyJWT(token, JWT_SECRET);

    // Fetch fresh user data from database
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, decoded.userId))
      .execute();

    if (users.length === 0) {
      return {
        success: false,
        message: 'User not found'
      };
    }

    const user = users[0];
    const { password, ...userWithoutPassword } = user;

    return {
      success: true,
      user: userWithoutPassword as User,
      message: 'Token is valid'
    };
  } catch (error) {
    console.error('Token verification failed:', error);
    return {
      success: false,
      message: 'Invalid or expired token'
    };
  }
}

// Export utility functions for testing
export { hashPassword, verifyPassword, createJWT, verifyJWT };