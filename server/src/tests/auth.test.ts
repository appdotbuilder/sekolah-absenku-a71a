import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput } from '../schema';
import { login, logout, verifyToken, hashPassword, createJWT } from '../handlers/auth';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  role: 'admin' as const,
  login_identifier: 'admin123',
  password: 'password123',
  nama_lengkap: 'Test Admin User'
};

const testGuru = {
  role: 'guru' as const,
  login_identifier: 'guru001',
  password: 'teacher123',
  nama_lengkap: 'Test Guru'
};

const testSiswa = {
  role: 'siswa' as const,
  login_identifier: 'siswa001',
  password: 'student123',
  nama_lengkap: 'Test Siswa'
};

// JWT secret for testing
const JWT_SECRET = process.env['JWT_SECRET'] || 'your-secret-key';

describe('Authentication Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('login', () => {
    it('should login successfully with valid admin credentials', async () => {
      // Create test admin user
      const hashedPassword = hashPassword(testUser.password);
      await db.insert(usersTable).values({
        ...testUser,
        password: hashedPassword
      }).execute();

      const loginInput: LoginInput = {
        login_identifier: testUser.login_identifier,
        password: testUser.password
      };

      const result = await login(loginInput);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Login successful');
      expect(result.user).toBeDefined();
      expect(result.user?.role).toBe('admin');
      expect(result.user?.login_identifier).toBe(testUser.login_identifier);
      expect(result.user?.nama_lengkap).toBe(testUser.nama_lengkap);
      expect(result.token).toBeDefined();
      expect(typeof result.token).toBe('string');
      
      // Ensure password is not included in response
      expect((result.user as any)?.password).toBeUndefined();
    });

    it('should login successfully with valid guru credentials', async () => {
      // Create test guru user
      const hashedPassword = hashPassword(testGuru.password);
      await db.insert(usersTable).values({
        ...testGuru,
        password: hashedPassword
      }).execute();

      const loginInput: LoginInput = {
        login_identifier: testGuru.login_identifier,
        password: testGuru.password
      };

      const result = await login(loginInput);

      expect(result.success).toBe(true);
      expect(result.user?.role).toBe('guru');
      expect(result.token).toBeDefined();
    });

    it('should login successfully with valid siswa credentials', async () => {
      // Create test siswa user
      const hashedPassword = hashPassword(testSiswa.password);
      await db.insert(usersTable).values({
        ...testSiswa,
        password: hashedPassword
      }).execute();

      const loginInput: LoginInput = {
        login_identifier: testSiswa.login_identifier,
        password: testSiswa.password
      };

      const result = await login(loginInput);

      expect(result.success).toBe(true);
      expect(result.user?.role).toBe('siswa');
      expect(result.token).toBeDefined();
    });

    it('should fail login with invalid login identifier', async () => {
      const loginInput: LoginInput = {
        login_identifier: 'nonexistent',
        password: 'somepassword'
      };

      const result = await login(loginInput);

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid credentials');
      expect(result.user).toBeUndefined();
      expect(result.token).toBeUndefined();
    });

    it('should fail login with wrong password', async () => {
      // Create test user
      const hashedPassword = hashPassword(testUser.password);
      await db.insert(usersTable).values({
        ...testUser,
        password: hashedPassword
      }).execute();

      const loginInput: LoginInput = {
        login_identifier: testUser.login_identifier,
        password: 'wrongpassword'
      };

      const result = await login(loginInput);

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid credentials');
      expect(result.user).toBeUndefined();
      expect(result.token).toBeUndefined();
    });

    it('should verify user data is saved correctly in database', async () => {
      // Create test user
      const hashedPassword = hashPassword(testUser.password);
      const insertResult = await db.insert(usersTable).values({
        ...testUser,
        password: hashedPassword
      }).returning().execute();

      const loginInput: LoginInput = {
        login_identifier: testUser.login_identifier,
        password: testUser.password
      };

      const result = await login(loginInput);

      // Verify database record exists and matches
      const dbUser = insertResult[0];
      expect(result.success).toBe(true);
      expect(result.user?.id).toBe(dbUser.id);
      expect(result.user?.created_at).toBeInstanceOf(Date);
      expect(result.user?.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('logout', () => {
    it('should logout successfully', async () => {
      const result = await logout();

      expect(result.success).toBe(true);
      expect(result.message).toBe('Logged out successfully');
    });
  });

  describe('verifyToken', () => {
    it('should verify valid token successfully', async () => {
      // Create test user
      const hashedPassword = hashPassword(testUser.password);
      const insertResult = await db.insert(usersTable).values({
        ...testUser,
        password: hashedPassword
      }).returning().execute();

      const user = insertResult[0];

      // Generate valid token
      const token = createJWT(
        { 
          userId: user.id, 
          role: user.role,
          login_identifier: user.login_identifier
        },
        JWT_SECRET,
        '1h'
      );

      const result = await verifyToken(token);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Token is valid');
      expect(result.user).toBeDefined();
      expect(result.user?.id).toBe(user.id);
      expect(result.user?.role).toBe(testUser.role);
      expect(result.user?.login_identifier).toBe(testUser.login_identifier);
      
      // Ensure password is not included in response
      expect((result.user as any)?.password).toBeUndefined();
    });

    it('should fail with invalid token', async () => {
      const invalidToken = 'invalid-token';

      const result = await verifyToken(invalidToken);

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid or expired token');
      expect(result.user).toBeUndefined();
    });

    it('should fail with malformed token', async () => {
      const malformedToken = 'malformed.token';

      const result = await verifyToken(malformedToken);

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid or expired token');
      expect(result.user).toBeUndefined();
    });

    it('should fail when user no longer exists', async () => {
      // Generate token for non-existent user
      const token = createJWT(
        { 
          userId: 99999, 
          role: 'admin',
          login_identifier: 'nonexistent'
        },
        JWT_SECRET,
        '1h'
      );

      const result = await verifyToken(token);

      expect(result.success).toBe(false);
      expect(result.message).toBe('User not found');
      expect(result.user).toBeUndefined();
    });

    it('should return fresh user data from database', async () => {
      // Create test user
      const hashedPassword = hashPassword(testUser.password);
      const insertResult = await db.insert(usersTable).values({
        ...testUser,
        password: hashedPassword
      }).returning().execute();

      const user = insertResult[0];

      // Generate token
      const token = createJWT(
        { 
          userId: user.id, 
          role: user.role,
          login_identifier: user.login_identifier
        },
        JWT_SECRET,
        '1h'
      );

      // Update user data in database
      await db.update(usersTable)
        .set({ nama_lengkap: 'Updated Name' })
        .where(eq(usersTable.id, user.id))
        .execute();

      const result = await verifyToken(token);

      expect(result.success).toBe(true);
      expect(result.user?.nama_lengkap).toBe('Updated Name'); // Should reflect database update
    });
  });

  describe('integration tests', () => {
    it('should complete full auth flow: login -> verify token -> logout', async () => {
      // Create test user
      const hashedPassword = hashPassword(testUser.password);
      await db.insert(usersTable).values({
        ...testUser,
        password: hashedPassword
      }).execute();

      // Step 1: Login
      const loginInput: LoginInput = {
        login_identifier: testUser.login_identifier,
        password: testUser.password
      };

      const loginResult = await login(loginInput);
      expect(loginResult.success).toBe(true);
      expect(loginResult.token).toBeDefined();

      // Step 2: Verify token
      if (loginResult.token && loginResult.user) {
        const verifyResult = await verifyToken(loginResult.token);
        expect(verifyResult.success).toBe(true);
        expect(verifyResult.user?.id).toBe(loginResult.user.id);
      }

      // Step 3: Logout
      const logoutResult = await logout();
      expect(logoutResult.success).toBe(true);
    });

    it('should handle different user roles correctly', async () => {
      // Create users with different roles
      const users = [testUser, testGuru, testSiswa];
      
      for (const userData of users) {
        const hashedPassword = hashPassword(userData.password);
        await db.insert(usersTable).values({
          ...userData,
          password: hashedPassword
        }).execute();

        // Test login for each role
        const loginResult = await login({
          login_identifier: userData.login_identifier,
          password: userData.password
        });

        expect(loginResult.success).toBe(true);
        expect(loginResult.user?.role).toBe(userData.role);

        // Test token verification for each role
        if (loginResult.token) {
          const verifyResult = await verifyToken(loginResult.token);
          expect(verifyResult.success).toBe(true);
          expect(verifyResult.user?.role).toBe(userData.role);
        }
      }
    });

    it('should handle password hashing correctly', async () => {
      const password = 'testpassword123';
      const hashedPassword = hashPassword(password);
      
      // Hash should be different from original password
      expect(hashedPassword).not.toBe(password);
      expect(hashedPassword).toContain(':'); // Should contain salt separator
      expect(hashedPassword.length).toBeGreaterThan(password.length);
      
      // Create user with hashed password
      await db.insert(usersTable).values({
        ...testUser,
        password: hashedPassword
      }).execute();

      // Should be able to login with original password
      const loginResult = await login({
        login_identifier: testUser.login_identifier,
        password: password
      });

      expect(loginResult.success).toBe(true);
    });

    it('should generate valid JWT tokens', async () => {
      const payload = { userId: 1, role: 'admin', login_identifier: 'test' };
      const token = createJWT(payload, JWT_SECRET, '1h');

      // Token should have 3 parts separated by dots
      const parts = token.split('.');
      expect(parts).toHaveLength(3);
      
      // Each part should be base64url encoded (no +, /, or = characters)
      parts.forEach(part => {
        expect(part).not.toMatch(/[+/=]/);
        expect(part.length).toBeGreaterThan(0);
      });
    });
  });
});