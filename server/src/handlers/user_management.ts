import { db } from '../db';
import { usersTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { 
  type CreateUserInput, 
  type UpdateUserInput,
  type User 
} from '../schema';

export async function createUser(input: CreateUserInput): Promise<User> {
  try {
    // Hash password (in a real app, use bcrypt or similar)
    const hashedPassword = await hashPassword(input.password);

    const result = await db.insert(usersTable)
      .values({
        role: input.role,
        login_identifier: input.login_identifier,
        password: hashedPassword,
        nama_lengkap: input.nama_lengkap
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('User creation failed:', error);
    throw error;
  }
}

export async function getUsers(): Promise<User[]> {
  try {
    const users = await db.select()
      .from(usersTable)
      .execute();

    return users;
  } catch (error) {
    console.error('Failed to fetch users:', error);
    throw error;
  }
}

export async function getUserById(id: number): Promise<User | null> {
  try {
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .execute();

    return users.length > 0 ? users[0] : null;
  } catch (error) {
    console.error('Failed to fetch user by ID:', error);
    throw error;
  }
}

export async function updateUser(input: UpdateUserInput): Promise<User> {
  try {
    // Build update object with only provided fields
    const updateData: Partial<typeof usersTable.$inferInsert> = {
      updated_at: new Date()
    };

    if (input.role !== undefined) {
      updateData.role = input.role;
    }

    if (input.login_identifier !== undefined) {
      updateData.login_identifier = input.login_identifier;
    }

    if (input.nama_lengkap !== undefined) {
      updateData.nama_lengkap = input.nama_lengkap;
    }

    const result = await db.update(usersTable)
      .set(updateData)
      .where(eq(usersTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error('User not found');
    }

    return result[0];
  } catch (error) {
    console.error('User update failed:', error);
    throw error;
  }
}

export async function deleteUser(id: number): Promise<{ success: boolean; message: string }> {
  try {
    // Check if user exists first
    const existingUser = await getUserById(id);
    if (!existingUser) {
      return {
        success: false,
        message: 'User not found'
      };
    }

    await db.delete(usersTable)
      .where(eq(usersTable.id, id))
      .execute();

    return {
      success: true,
      message: 'User deleted successfully'
    };
  } catch (error) {
    console.error('User deletion failed:', error);
    throw error;
  }
}

// Simple password hashing function (in production, use bcrypt)
async function hashPassword(password: string): Promise<string> {
  // For this implementation, we'll use a simple prefix to simulate hashing
  // In production, use bcrypt.hash(password, saltRounds)
  return `hashed_${password}`;
}