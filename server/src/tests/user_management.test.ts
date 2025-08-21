import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { 
  type CreateUserInput, 
  type UpdateUserInput,
  type User
} from '../schema';
import { 
  createUser, 
  getUsers, 
  getUserById, 
  updateUser, 
  deleteUser 
} from '../handlers/user_management';

// Test input data
const testCreateInput: CreateUserInput = {
  role: 'admin',
  login_identifier: 'testuser123',
  password: 'password123',
  nama_lengkap: 'Test User'
};

const testGuruInput: CreateUserInput = {
  role: 'guru',
  login_identifier: 'guru001',
  password: 'gurupass123',
  nama_lengkap: 'Test Guru'
};

const testSiswaInput: CreateUserInput = {
  role: 'siswa',
  login_identifier: '12345678',
  password: 'siswapass123',
  nama_lengkap: 'Test Siswa'
};

describe('User Management', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createUser', () => {
    it('should create a user with admin role', async () => {
      const result = await createUser(testCreateInput);

      expect(result.role).toEqual('admin');
      expect(result.login_identifier).toEqual('testuser123');
      expect(result.nama_lengkap).toEqual('Test User');
      expect(result.password).toMatch(/^hashed_/); // Check password is hashed
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should create a user with guru role', async () => {
      const result = await createUser(testGuruInput);

      expect(result.role).toEqual('guru');
      expect(result.login_identifier).toEqual('guru001');
      expect(result.nama_lengkap).toEqual('Test Guru');
      expect(result.id).toBeDefined();
    });

    it('should create a user with siswa role', async () => {
      const result = await createUser(testSiswaInput);

      expect(result.role).toEqual('siswa');
      expect(result.login_identifier).toEqual('12345678');
      expect(result.nama_lengkap).toEqual('Test Siswa');
      expect(result.id).toBeDefined();
    });

    it('should save user to database', async () => {
      const result = await createUser(testCreateInput);

      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, result.id))
        .execute();

      expect(users).toHaveLength(1);
      expect(users[0].login_identifier).toEqual('testuser123');
      expect(users[0].role).toEqual('admin');
    });

    it('should reject duplicate login_identifier', async () => {
      await createUser(testCreateInput);

      await expect(createUser(testCreateInput)).rejects.toThrow();
    });
  });

  describe('getUsers', () => {
    it('should return empty array when no users exist', async () => {
      const result = await getUsers();

      expect(result).toEqual([]);
    });

    it('should return all users', async () => {
      await createUser(testCreateInput);
      await createUser(testGuruInput);
      await createUser(testSiswaInput);

      const result = await getUsers();

      expect(result).toHaveLength(3);
      expect(result.map(u => u.role)).toContain('admin');
      expect(result.map(u => u.role)).toContain('guru');
      expect(result.map(u => u.role)).toContain('siswa');
    });

    it('should return users with all required fields', async () => {
      await createUser(testCreateInput);

      const result = await getUsers();

      expect(result).toHaveLength(1);
      const user = result[0];
      expect(user.id).toBeDefined();
      expect(user.role).toBeDefined();
      expect(user.login_identifier).toBeDefined();
      expect(user.password).toBeDefined();
      expect(user.nama_lengkap).toBeDefined();
      expect(user.created_at).toBeInstanceOf(Date);
      expect(user.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('getUserById', () => {
    it('should return null for non-existent user', async () => {
      const result = await getUserById(999);

      expect(result).toBeNull();
    });

    it('should return user by ID', async () => {
      const createdUser = await createUser(testCreateInput);

      const result = await getUserById(createdUser.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdUser.id);
      expect(result!.login_identifier).toEqual('testuser123');
      expect(result!.role).toEqual('admin');
    });

    it('should return correct user among multiple users', async () => {
      const user1 = await createUser(testCreateInput);
      const user2 = await createUser(testGuruInput);

      const result = await getUserById(user2.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(user2.id);
      expect(result!.role).toEqual('guru');
      expect(result!.login_identifier).toEqual('guru001');
    });
  });

  describe('updateUser', () => {
    it('should update user role', async () => {
      const createdUser = await createUser(testCreateInput);

      const updateInput: UpdateUserInput = {
        id: createdUser.id,
        role: 'guru'
      };

      const result = await updateUser(updateInput);

      expect(result.id).toEqual(createdUser.id);
      expect(result.role).toEqual('guru');
      expect(result.login_identifier).toEqual(createdUser.login_identifier);
      expect(result.nama_lengkap).toEqual(createdUser.nama_lengkap);
      expect(result.updated_at.getTime()).toBeGreaterThan(createdUser.updated_at.getTime());
    });

    it('should update login_identifier', async () => {
      const createdUser = await createUser(testCreateInput);

      const updateInput: UpdateUserInput = {
        id: createdUser.id,
        login_identifier: 'newusername123'
      };

      const result = await updateUser(updateInput);

      expect(result.login_identifier).toEqual('newusername123');
      expect(result.role).toEqual(createdUser.role);
    });

    it('should update nama_lengkap', async () => {
      const createdUser = await createUser(testCreateInput);

      const updateInput: UpdateUserInput = {
        id: createdUser.id,
        nama_lengkap: 'Updated Name'
      };

      const result = await updateUser(updateInput);

      expect(result.nama_lengkap).toEqual('Updated Name');
      expect(result.role).toEqual(createdUser.role);
      expect(result.login_identifier).toEqual(createdUser.login_identifier);
    });

    it('should update multiple fields', async () => {
      const createdUser = await createUser(testCreateInput);

      const updateInput: UpdateUserInput = {
        id: createdUser.id,
        role: 'guru',
        login_identifier: 'newteacher001',
        nama_lengkap: 'New Teacher Name'
      };

      const result = await updateUser(updateInput);

      expect(result.role).toEqual('guru');
      expect(result.login_identifier).toEqual('newteacher001');
      expect(result.nama_lengkap).toEqual('New Teacher Name');
    });

    it('should persist updates to database', async () => {
      const createdUser = await createUser(testCreateInput);

      const updateInput: UpdateUserInput = {
        id: createdUser.id,
        role: 'siswa',
        nama_lengkap: 'Database Update Test'
      };

      await updateUser(updateInput);

      const dbUser = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, createdUser.id))
        .execute();

      expect(dbUser).toHaveLength(1);
      expect(dbUser[0].role).toEqual('siswa');
      expect(dbUser[0].nama_lengkap).toEqual('Database Update Test');
    });

    it('should throw error for non-existent user', async () => {
      const updateInput: UpdateUserInput = {
        id: 999,
        nama_lengkap: 'Non-existent User'
      };

      await expect(updateUser(updateInput)).rejects.toThrow(/User not found/i);
    });
  });

  describe('deleteUser', () => {
    it('should delete existing user', async () => {
      const createdUser = await createUser(testCreateInput);

      const result = await deleteUser(createdUser.id);

      expect(result.success).toBe(true);
      expect(result.message).toEqual('User deleted successfully');

      // Verify user is deleted from database
      const dbUsers = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, createdUser.id))
        .execute();

      expect(dbUsers).toHaveLength(0);
    });

    it('should return failure for non-existent user', async () => {
      const result = await deleteUser(999);

      expect(result.success).toBe(false);
      expect(result.message).toEqual('User not found');
    });

    it('should only delete specified user', async () => {
      const user1 = await createUser(testCreateInput);
      const user2 = await createUser(testGuruInput);

      await deleteUser(user1.id);

      // Verify only user1 is deleted
      const remainingUsers = await getUsers();
      expect(remainingUsers).toHaveLength(1);
      expect(remainingUsers[0].id).toEqual(user2.id);
    });

    it('should handle deletion of user with different roles', async () => {
      const adminUser = await createUser(testCreateInput);
      const guruUser = await createUser(testGuruInput);
      const siswaUser = await createUser(testSiswaInput);

      // Delete guru user
      const result = await deleteUser(guruUser.id);

      expect(result.success).toBe(true);

      // Verify other users still exist
      const remainingUsers = await getUsers();
      expect(remainingUsers).toHaveLength(2);
      expect(remainingUsers.map(u => u.id)).toContain(adminUser.id);
      expect(remainingUsers.map(u => u.id)).toContain(siswaUser.id);
      expect(remainingUsers.map(u => u.id)).not.toContain(guruUser.id);
    });
  });
});