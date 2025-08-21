import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  kelasTable, 
  guruTable, 
  siswaTable, 
  usersTable, 
  guruKelasAksesTable 
} from '../db/schema';
import { 
  type CreateKelasInput,
  type UpdateKelasInput,
  type CreateGuruInput,
  type CreateSiswaInput
} from '../schema';
import { 
  createKelas, 
  getKelas, 
  getKelasById, 
  getKelasByGuruId,
  updateKelas, 
  deleteKelas 
} from '../handlers/kelas_management';
import { eq } from 'drizzle-orm';

// Test data
const testKelasInput: CreateKelasInput = {
  nama_kelas: '10A',
  wali_kelas_id: null
};

const testKelasWithWaliInput: CreateKelasInput = {
  nama_kelas: '11B',
  wali_kelas_id: 1 // Will be set after creating guru
};

describe('Kelas Management', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create a test guru
  const createTestGuru = async () => {
    // Create user first
    const userResult = await db.insert(usersTable)
      .values({
        role: 'guru',
        login_identifier: 'guru123',
        password: 'hashedpassword',
        nama_lengkap: 'Test Guru'
      })
      .returning()
      .execute();

    // Create guru
    const guruResult = await db.insert(guruTable)
      .values({
        nama: 'Test Guru',
        nip: '123456789',
        user_id: userResult[0].id
      })
      .returning()
      .execute();

    return guruResult[0];
  };

  // Helper function to create a test student
  const createTestSiswa = async (kelasId: number) => {
    // Create user first
    const userResult = await db.insert(usersTable)
      .values({
        role: 'siswa',
        login_identifier: 'siswa123',
        password: 'hashedpassword',
        nama_lengkap: 'Test Siswa'
      })
      .returning()
      .execute();

    // Create siswa
    const siswaResult = await db.insert(siswaTable)
      .values({
        nama: 'Test Siswa',
        nis: '987654321',
        kelas_id: kelasId,
        user_id: userResult[0].id
      })
      .returning()
      .execute();

    return siswaResult[0];
  };

  describe('createKelas', () => {
    it('should create a class without wali kelas', async () => {
      const result = await createKelas(testKelasInput);

      expect(result.nama_kelas).toEqual('10A');
      expect(result.wali_kelas_id).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should create a class with wali kelas', async () => {
      const guru = await createTestGuru();
      
      const input: CreateKelasInput = {
        nama_kelas: '11B',
        wali_kelas_id: guru.id
      };

      const result = await createKelas(input);

      expect(result.nama_kelas).toEqual('11B');
      expect(result.wali_kelas_id).toEqual(guru.id);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
    });

    it('should save class to database', async () => {
      const result = await createKelas(testKelasInput);

      const classes = await db.select()
        .from(kelasTable)
        .where(eq(kelasTable.id, result.id))
        .execute();

      expect(classes).toHaveLength(1);
      expect(classes[0].nama_kelas).toEqual('10A');
      expect(classes[0].wali_kelas_id).toBeNull();
    });

    it('should throw error for non-existent wali kelas', async () => {
      const input: CreateKelasInput = {
        nama_kelas: '12C',
        wali_kelas_id: 999 // Non-existent guru id
      };

      expect(createKelas(input)).rejects.toThrow(/wali kelas not found/i);
    });
  });

  describe('getKelas', () => {
    it('should return empty array when no classes exist', async () => {
      const result = await getKelas();
      expect(result).toHaveLength(0);
    });

    it('should return all classes', async () => {
      // Create multiple classes
      await createKelas(testKelasInput);
      await createKelas({ nama_kelas: '10B', wali_kelas_id: null });

      const result = await getKelas();

      expect(result).toHaveLength(2);
      expect(result[0].nama_kelas).toEqual('10A');
      expect(result[1].nama_kelas).toEqual('10B');
    });
  });

  describe('getKelasById', () => {
    it('should return null for non-existent class', async () => {
      const result = await getKelasById(999);
      expect(result).toBeNull();
    });

    it('should return class by id', async () => {
      const createdClass = await createKelas(testKelasInput);
      
      const result = await getKelasById(createdClass.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdClass.id);
      expect(result!.nama_kelas).toEqual('10A');
    });
  });

  describe('getKelasByGuruId', () => {
    it('should throw error for non-existent guru', async () => {
      expect(getKelasByGuruId(999)).rejects.toThrow(/guru not found/i);
    });

    it('should return classes where guru is wali kelas', async () => {
      const guru = await createTestGuru();
      
      // Create class with guru as wali kelas
      const kelas = await createKelas({
        nama_kelas: '10A',
        wali_kelas_id: guru.id
      });

      const result = await getKelasByGuruId(guru.id);

      expect(result).toHaveLength(1);
      expect(result[0].id).toEqual(kelas.id);
      expect(result[0].nama_kelas).toEqual('10A');
      expect(result[0].wali_kelas_id).toEqual(guru.id);
    });

    it('should return classes through guru kelas akses', async () => {
      const guru = await createTestGuru();
      
      // Create class without wali kelas
      const kelas = await createKelas(testKelasInput);

      // Grant guru access to the class
      await db.insert(guruKelasAksesTable)
        .values({
          guru_id: guru.id,
          kelas_id: kelas.id
        })
        .execute();

      const result = await getKelasByGuruId(guru.id);

      expect(result).toHaveLength(1);
      expect(result[0].id).toEqual(kelas.id);
      expect(result[0].nama_kelas).toEqual('10A');
    });

    it('should return unique classes when guru has both wali and akses access', async () => {
      const guru = await createTestGuru();
      
      // Create class with guru as wali kelas
      const kelas = await createKelas({
        nama_kelas: '10A',
        wali_kelas_id: guru.id
      });

      // Also grant explicit access (duplicate)
      await db.insert(guruKelasAksesTable)
        .values({
          guru_id: guru.id,
          kelas_id: kelas.id
        })
        .execute();

      const result = await getKelasByGuruId(guru.id);

      // Should only return one class despite having access through both methods
      expect(result).toHaveLength(1);
      expect(result[0].id).toEqual(kelas.id);
    });

    it('should return empty array when guru has no class access', async () => {
      const guru = await createTestGuru();
      
      // Create class without any guru access
      await createKelas(testKelasInput);

      const result = await getKelasByGuruId(guru.id);

      expect(result).toHaveLength(0);
    });
  });

  describe('updateKelas', () => {
    it('should update class name only', async () => {
      const createdClass = await createKelas(testKelasInput);
      
      const updateInput: UpdateKelasInput = {
        id: createdClass.id,
        nama_kelas: '10A Updated'
      };

      const result = await updateKelas(updateInput);

      expect(result.nama_kelas).toEqual('10A Updated');
      expect(result.wali_kelas_id).toBeNull(); // Should remain unchanged
      expect(result.id).toEqual(createdClass.id);
    });

    it('should update wali kelas only', async () => {
      const createdClass = await createKelas(testKelasInput);
      const guru = await createTestGuru();
      
      const updateInput: UpdateKelasInput = {
        id: createdClass.id,
        wali_kelas_id: guru.id
      };

      const result = await updateKelas(updateInput);

      expect(result.nama_kelas).toEqual('10A'); // Should remain unchanged
      expect(result.wali_kelas_id).toEqual(guru.id);
    });

    it('should update both fields', async () => {
      const createdClass = await createKelas(testKelasInput);
      const guru = await createTestGuru();
      
      const updateInput: UpdateKelasInput = {
        id: createdClass.id,
        nama_kelas: '10A Modified',
        wali_kelas_id: guru.id
      };

      const result = await updateKelas(updateInput);

      expect(result.nama_kelas).toEqual('10A Modified');
      expect(result.wali_kelas_id).toEqual(guru.id);
    });

    it('should remove wali kelas by setting to null', async () => {
      const guru = await createTestGuru();
      const createdClass = await createKelas({
        nama_kelas: '10A',
        wali_kelas_id: guru.id
      });
      
      const updateInput: UpdateKelasInput = {
        id: createdClass.id,
        wali_kelas_id: null
      };

      const result = await updateKelas(updateInput);

      expect(result.wali_kelas_id).toBeNull();
    });

    it('should throw error for non-existent class', async () => {
      const updateInput: UpdateKelasInput = {
        id: 999,
        nama_kelas: 'Non-existent'
      };

      expect(updateKelas(updateInput)).rejects.toThrow(/kelas not found/i);
    });

    it('should throw error for non-existent wali kelas', async () => {
      const createdClass = await createKelas(testKelasInput);
      
      const updateInput: UpdateKelasInput = {
        id: createdClass.id,
        wali_kelas_id: 999 // Non-existent guru
      };

      expect(updateKelas(updateInput)).rejects.toThrow(/wali kelas not found/i);
    });

    it('should update database record correctly', async () => {
      const createdClass = await createKelas(testKelasInput);
      
      const updateInput: UpdateKelasInput = {
        id: createdClass.id,
        nama_kelas: 'Updated Class Name'
      };

      await updateKelas(updateInput);

      // Verify in database
      const updatedClass = await db.select()
        .from(kelasTable)
        .where(eq(kelasTable.id, createdClass.id))
        .execute();

      expect(updatedClass[0].nama_kelas).toEqual('Updated Class Name');
      expect(updatedClass[0].updated_at.getTime()).toBeGreaterThan(createdClass.updated_at.getTime());
    });
  });

  describe('deleteKelas', () => {
    it('should successfully delete empty class', async () => {
      const createdClass = await createKelas(testKelasInput);

      const result = await deleteKelas(createdClass.id);

      expect(result.success).toBe(true);
      expect(result.message).toEqual('Class deleted successfully');

      // Verify deletion
      const deletedClass = await db.select()
        .from(kelasTable)
        .where(eq(kelasTable.id, createdClass.id))
        .execute();

      expect(deletedClass).toHaveLength(0);
    });

    it('should fail to delete class with students', async () => {
      const createdClass = await createKelas(testKelasInput);
      await createTestSiswa(createdClass.id);

      const result = await deleteKelas(createdClass.id);

      expect(result.success).toBe(false);
      expect(result.message).toMatch(/cannot delete class with existing students/i);

      // Verify class still exists
      const existingClass = await db.select()
        .from(kelasTable)
        .where(eq(kelasTable.id, createdClass.id))
        .execute();

      expect(existingClass).toHaveLength(1);
    });

    it('should delete class and cleanup teacher access records', async () => {
      const guru = await createTestGuru();
      const createdClass = await createKelas(testKelasInput);

      // Add teacher access record
      await db.insert(guruKelasAksesTable)
        .values({
          guru_id: guru.id,
          kelas_id: createdClass.id
        })
        .execute();

      const result = await deleteKelas(createdClass.id);

      expect(result.success).toBe(true);
      expect(result.message).toEqual('Class deleted successfully');

      // Verify class deletion
      const deletedClass = await db.select()
        .from(kelasTable)
        .where(eq(kelasTable.id, createdClass.id))
        .execute();

      expect(deletedClass).toHaveLength(0);

      // Verify teacher access records deleted
      const accessRecords = await db.select()
        .from(guruKelasAksesTable)
        .where(eq(guruKelasAksesTable.kelas_id, createdClass.id))
        .execute();

      expect(accessRecords).toHaveLength(0);
    });

    it('should return error for non-existent class', async () => {
      const result = await deleteKelas(999);

      expect(result.success).toBe(false);
      expect(result.message).toMatch(/kelas not found/i);
    });
  });
});