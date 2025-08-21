import { db } from '../db';
import { usersTable, guruTable, guruKelasAksesTable } from '../db/schema';
import { eq, and } from 'drizzle-orm';
import { 
  type CreateGuruInput,
  type UpdateGuruInput,
  type Guru,
  type CreateGuruKelasAksesInput,
  type GuruKelasAkses
} from '../schema';

export async function createGuru(input: CreateGuruInput): Promise<Guru> {
  try {
    // Create user and guru records in a transaction
    const result = await db.transaction(async (tx) => {
      // Create user record first
      const userResult = await tx.insert(usersTable)
        .values({
          role: 'guru',
          login_identifier: input.nip, // Use NIP as login identifier
          password: input.password, // Should be hashed in production
          nama_lengkap: input.nama
        })
        .returning()
        .execute();

      const user = userResult[0];

      // Create guru record
      const guruResult = await tx.insert(guruTable)
        .values({
          nama: input.nama,
          nip: input.nip,
          user_id: user.id
        })
        .returning()
        .execute();

      return guruResult[0];
    });

    return result;
  } catch (error) {
    console.error('Guru creation failed:', error);
    throw error;
  }
}

export async function getGuru(): Promise<Guru[]> {
  try {
    const result = await db.select()
      .from(guruTable)
      .execute();

    return result;
  } catch (error) {
    console.error('Failed to fetch guru:', error);
    throw error;
  }
}

export async function getGuruById(id: number): Promise<Guru | null> {
  try {
    const result = await db.select()
      .from(guruTable)
      .where(eq(guruTable.id, id))
      .execute();

    return result[0] || null;
  } catch (error) {
    console.error('Failed to fetch guru by ID:', error);
    throw error;
  }
}

export async function getGuruByUserId(userId: number): Promise<Guru | null> {
  try {
    const result = await db.select()
      .from(guruTable)
      .where(eq(guruTable.user_id, userId))
      .execute();

    return result[0] || null;
  } catch (error) {
    console.error('Failed to fetch guru by user ID:', error);
    throw error;
  }
}

export async function updateGuru(input: UpdateGuruInput): Promise<Guru> {
  try {
    // Build update object with only provided fields
    const updateData: Partial<typeof guruTable.$inferInsert> = {
      updated_at: new Date()
    };

    if (input.nama !== undefined) {
      updateData.nama = input.nama;
    }
    
    if (input.nip !== undefined) {
      updateData.nip = input.nip;
    }

    const result = await db.update(guruTable)
      .set(updateData)
      .where(eq(guruTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error('Guru not found');
    }

    return result[0];
  } catch (error) {
    console.error('Guru update failed:', error);
    throw error;
  }
}

export async function deleteGuru(id: number): Promise<{ success: boolean; message: string }> {
  try {
    await db.transaction(async (tx) => {
      // Get guru record to find associated user
      const guruResult = await tx.select()
        .from(guruTable)
        .where(eq(guruTable.id, id))
        .execute();

      if (guruResult.length === 0) {
        throw new Error('Guru not found');
      }

      const guru = guruResult[0];

      // Delete guru record first (this will handle FK constraints)
      await tx.delete(guruTable)
        .where(eq(guruTable.id, id))
        .execute();

      // Delete associated user record
      await tx.delete(usersTable)
        .where(eq(usersTable.id, guru.user_id))
        .execute();
    });

    return {
      success: true,
      message: 'Teacher deleted successfully'
    };
  } catch (error) {
    console.error('Guru deletion failed:', error);
    throw error;
  }
}

export async function assignGuruToKelas(input: CreateGuruKelasAksesInput): Promise<GuruKelasAkses> {
  try {
    const result = await db.insert(guruKelasAksesTable)
      .values({
        guru_id: input.guru_id,
        kelas_id: input.kelas_id
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Guru-Kelas assignment failed:', error);
    throw error;
  }
}

export async function removeGuruFromKelas(guruId: number, kelasId: number): Promise<{ success: boolean; message: string }> {
  try {
    const result = await db.delete(guruKelasAksesTable)
      .where(
        and(
          eq(guruKelasAksesTable.guru_id, guruId),
          eq(guruKelasAksesTable.kelas_id, kelasId)
        )
      )
      .execute();

    return {
      success: true,
      message: 'Teacher access removed from class successfully'
    };
  } catch (error) {
    console.error('Guru-Kelas removal failed:', error);
    throw error;
  }
}