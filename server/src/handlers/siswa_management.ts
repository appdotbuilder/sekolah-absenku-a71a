import { db } from '../db';
import { 
  usersTable, 
  siswaTable, 
  kelasTable,
  absensiTable,
  izinSakitTable 
} from '../db/schema';
import { 
  type CreateSiswaInput,
  type UpdateSiswaInput,
  type Siswa 
} from '../schema';
import { eq, and } from 'drizzle-orm';
import { createHash } from 'crypto';

export async function createSiswa(input: CreateSiswaInput): Promise<Siswa> {
  try {
    // First, verify that the kelas exists
    const kelasExists = await db.select()
      .from(kelasTable)
      .where(eq(kelasTable.id, input.kelas_id))
      .execute();

    if (kelasExists.length === 0) {
      throw new Error(`Kelas with ID ${input.kelas_id} not found`);
    }

    // Check if NIS already exists
    const existingNIS = await db.select()
      .from(siswaTable)
      .where(eq(siswaTable.nis, input.nis))
      .execute();

    if (existingNIS.length > 0) {
      throw new Error(`Student with NIS ${input.nis} already exists`);
    }

    // Use transaction to create both user and siswa records
    const result = await db.transaction(async (tx) => {
      // Hash password using crypto
      const hashedPassword = createHash('sha256').update(input.password).digest('hex');

      // Create user account
      const userResult = await tx.insert(usersTable)
        .values({
          role: 'siswa',
          login_identifier: input.nis, // Use NIS as login identifier
          password: hashedPassword,
          nama_lengkap: input.nama
        })
        .returning()
        .execute();

      const user = userResult[0];

      // Create siswa record
      const siswaResult = await tx.insert(siswaTable)
        .values({
          nama: input.nama,
          nis: input.nis,
          kelas_id: input.kelas_id,
          user_id: user.id
        })
        .returning()
        .execute();

      return siswaResult[0];
    });

    return result;
  } catch (error) {
    console.error('Student creation failed:', error);
    throw error;
  }
}

export async function getSiswa(): Promise<Siswa[]> {
  try {
    const results = await db.select()
      .from(siswaTable)
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to fetch students:', error);
    throw error;
  }
}

export async function getSiswaById(id: number): Promise<Siswa | null> {
  try {
    const results = await db.select()
      .from(siswaTable)
      .where(eq(siswaTable.id, id))
      .execute();

    return results.length > 0 ? results[0] : null;
  } catch (error) {
    console.error('Failed to fetch student by ID:', error);
    throw error;
  }
}

export async function getSiswaByUserId(userId: number): Promise<Siswa | null> {
  try {
    const results = await db.select()
      .from(siswaTable)
      .where(eq(siswaTable.user_id, userId))
      .execute();

    return results.length > 0 ? results[0] : null;
  } catch (error) {
    console.error('Failed to fetch student by user ID:', error);
    throw error;
  }
}

export async function getSiswaByKelasId(kelasId: number): Promise<Siswa[]> {
  try {
    const results = await db.select()
      .from(siswaTable)
      .where(eq(siswaTable.kelas_id, kelasId))
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to fetch students by kelas ID:', error);
    throw error;
  }
}

export async function updateSiswa(input: UpdateSiswaInput): Promise<Siswa> {
  try {
    // First, check if the siswa exists
    const existingSiswa = await getSiswaById(input.id);
    if (!existingSiswa) {
      throw new Error(`Student with ID ${input.id} not found`);
    }

    // If kelas_id is being updated, verify the new kelas exists
    if (input.kelas_id && input.kelas_id !== existingSiswa.kelas_id) {
      const kelasExists = await db.select()
        .from(kelasTable)
        .where(eq(kelasTable.id, input.kelas_id))
        .execute();

      if (kelasExists.length === 0) {
        throw new Error(`Kelas with ID ${input.kelas_id} not found`);
      }
    }

    // If NIS is being updated, check for uniqueness
    if (input.nis && input.nis !== existingSiswa.nis) {
      const existingNIS = await db.select()
        .from(siswaTable)
        .where(and(
          eq(siswaTable.nis, input.nis),
          eq(siswaTable.id, input.id) // Exclude current student from check
        ))
        .execute();

      if (existingNIS.length > 0) {
        throw new Error(`Student with NIS ${input.nis} already exists`);
      }
    }

    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.nama !== undefined) updateData.nama = input.nama;
    if (input.nis !== undefined) updateData.nis = input.nis;
    if (input.kelas_id !== undefined) updateData.kelas_id = input.kelas_id;

    // Update siswa record
    const results = await db.update(siswaTable)
      .set(updateData)
      .where(eq(siswaTable.id, input.id))
      .returning()
      .execute();

    // If nama is updated, also update the associated user record
    if (input.nama !== undefined) {
      await db.update(usersTable)
        .set({ 
          nama_lengkap: input.nama,
          updated_at: new Date()
        })
        .where(eq(usersTable.id, existingSiswa.user_id))
        .execute();
    }

    // If NIS is updated, also update the login_identifier in user record
    if (input.nis !== undefined) {
      await db.update(usersTable)
        .set({ 
          login_identifier: input.nis,
          updated_at: new Date()
        })
        .where(eq(usersTable.id, existingSiswa.user_id))
        .execute();
    }

    return results[0];
  } catch (error) {
    console.error('Student update failed:', error);
    throw error;
  }
}

export async function deleteSiswa(id: number): Promise<{ success: boolean; message: string }> {
  try {
    // First, check if the siswa exists
    const existingSiswa = await getSiswaById(id);
    if (!existingSiswa) {
      throw new Error(`Student with ID ${id} not found`);
    }

    // Use transaction to handle all related records
    await db.transaction(async (tx) => {
      // Delete related attendance records
      await tx.delete(absensiTable)
        .where(eq(absensiTable.siswa_id, id))
        .execute();

      // Delete related izin/sakit requests
      await tx.delete(izinSakitTable)
        .where(eq(izinSakitTable.siswa_id, id))
        .execute();

      // Delete siswa record
      await tx.delete(siswaTable)
        .where(eq(siswaTable.id, id))
        .execute();

      // Delete associated user account
      await tx.delete(usersTable)
        .where(eq(usersTable.id, existingSiswa.user_id))
        .execute();
    });

    return {
      success: true,
      message: 'Student and all related records deleted successfully'
    };
  } catch (error) {
    console.error('Student deletion failed:', error);
    throw error;
  }
}