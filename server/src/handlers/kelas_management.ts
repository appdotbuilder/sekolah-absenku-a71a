import { db } from '../db';
import { 
  kelasTable, 
  guruTable, 
  siswaTable, 
  guruKelasAksesTable,
  usersTable 
} from '../db/schema';
import { 
  type CreateKelasInput,
  type UpdateKelasInput,
  type Kelas 
} from '../schema';
import { eq, and, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

export async function createKelas(input: CreateKelasInput): Promise<Kelas> {
  try {
    // Validate that wali_kelas_id exists if provided
    if (input.wali_kelas_id !== null) {
      const guru = await db.select()
        .from(guruTable)
        .where(eq(guruTable.id, input.wali_kelas_id))
        .limit(1)
        .execute();
      
      if (guru.length === 0) {
        throw new Error('Wali kelas not found');
      }
    }

    const result = await db.insert(kelasTable)
      .values({
        nama_kelas: input.nama_kelas,
        wali_kelas_id: input.wali_kelas_id
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Kelas creation failed:', error);
    throw error;
  }
}

export async function getKelas(): Promise<Kelas[]> {
  try {
    const result = await db.select()
      .from(kelasTable)
      .execute();

    return result;
  } catch (error) {
    console.error('Failed to fetch kelas:', error);
    throw error;
  }
}

export async function getKelasById(id: number): Promise<Kelas | null> {
  try {
    const result = await db.select()
      .from(kelasTable)
      .where(eq(kelasTable.id, id))
      .limit(1)
      .execute();

    return result.length > 0 ? result[0] : null;
  } catch (error) {
    console.error('Failed to fetch kelas by id:', error);
    throw error;
  }
}

export async function getKelasByGuruId(guruId: number): Promise<Kelas[]> {
  try {
    // Verify guru exists
    const guru = await db.select()
      .from(guruTable)
      .where(eq(guruTable.id, guruId))
      .limit(1)
      .execute();

    if (guru.length === 0) {
      throw new Error('Guru not found');
    }

    // Get classes where guru is wali_kelas OR has access through guruKelasAkses
    const waliKelasQuery = db.select()
      .from(kelasTable)
      .where(eq(kelasTable.wali_kelas_id, guruId));

    const aksesKelasQuery = db.select({
      id: kelasTable.id,
      nama_kelas: kelasTable.nama_kelas,
      wali_kelas_id: kelasTable.wali_kelas_id,
      created_at: kelasTable.created_at,
      updated_at: kelasTable.updated_at
    })
      .from(kelasTable)
      .innerJoin(guruKelasAksesTable, eq(kelasTable.id, guruKelasAksesTable.kelas_id))
      .where(eq(guruKelasAksesTable.guru_id, guruId));

    // Execute both queries
    const [waliKelasResults, aksesKelasResults] = await Promise.all([
      waliKelasQuery.execute(),
      aksesKelasQuery.execute()
    ]);

    // Combine results and remove duplicates
    const allKelas = [...waliKelasResults, ...aksesKelasResults];
    const uniqueKelas = allKelas.filter((kelas, index, self) => 
      index === self.findIndex(k => k.id === kelas.id)
    );

    return uniqueKelas;
  } catch (error) {
    console.error('Failed to fetch kelas by guru id:', error);
    throw error;
  }
}

export async function updateKelas(input: UpdateKelasInput): Promise<Kelas> {
  try {
    // Validate that wali_kelas_id exists if provided
    if (input.wali_kelas_id !== undefined && input.wali_kelas_id !== null) {
      const guru = await db.select()
        .from(guruTable)
        .where(eq(guruTable.id, input.wali_kelas_id))
        .limit(1)
        .execute();
      
      if (guru.length === 0) {
        throw new Error('Wali kelas not found');
      }
    }

    // Check if kelas exists
    const existingKelas = await db.select()
      .from(kelasTable)
      .where(eq(kelasTable.id, input.id))
      .limit(1)
      .execute();

    if (existingKelas.length === 0) {
      throw new Error('Kelas not found');
    }

    // Build update object with only provided fields
    const updateData: Partial<typeof kelasTable.$inferInsert> = {};
    
    if (input.nama_kelas !== undefined) {
      updateData.nama_kelas = input.nama_kelas;
    }
    
    if (input.wali_kelas_id !== undefined) {
      updateData.wali_kelas_id = input.wali_kelas_id;
    }

    updateData.updated_at = new Date();

    const result = await db.update(kelasTable)
      .set(updateData)
      .where(eq(kelasTable.id, input.id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Kelas update failed:', error);
    throw error;
  }
}

export async function deleteKelas(id: number): Promise<{ success: boolean; message: string }> {
  try {
    // Check if kelas exists
    const existingKelas = await db.select()
      .from(kelasTable)
      .where(eq(kelasTable.id, id))
      .limit(1)
      .execute();

    if (existingKelas.length === 0) {
      throw new Error('Kelas not found');
    }

    // Check for dependent records - students in this class
    const students = await db.select()
      .from(siswaTable)
      .where(eq(siswaTable.kelas_id, id))
      .limit(1)
      .execute();

    if (students.length > 0) {
      return {
        success: false,
        message: 'Cannot delete class with existing students'
      };
    }

    // Check for teacher access records
    const teacherAccess = await db.select()
      .from(guruKelasAksesTable)
      .where(eq(guruKelasAksesTable.kelas_id, id))
      .execute();

    // Delete teacher access records first (if any)
    if (teacherAccess.length > 0) {
      await db.delete(guruKelasAksesTable)
        .where(eq(guruKelasAksesTable.kelas_id, id))
        .execute();
    }

    // Delete the class
    await db.delete(kelasTable)
      .where(eq(kelasTable.id, id))
      .execute();

    return {
      success: true,
      message: 'Class deleted successfully'
    };
  } catch (error) {
    console.error('Kelas deletion failed:', error);
    
    if (error instanceof Error) {
      return {
        success: false,
        message: error.message
      };
    }
    
    return {
      success: false,
      message: 'Failed to delete class'
    };
  }
}