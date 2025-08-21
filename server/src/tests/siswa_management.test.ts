import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, siswaTable, kelasTable, absensiTable, izinSakitTable } from '../db/schema';
import { 
  type CreateSiswaInput, 
  type UpdateSiswaInput 
} from '../schema';
import {
  createSiswa,
  getSiswa,
  getSiswaById,
  getSiswaByUserId,
  getSiswaByKelasId,
  updateSiswa,
  deleteSiswa
} from '../handlers/siswa_management';
import { eq } from 'drizzle-orm';
import { createHash } from 'crypto';

// Test data setup
const createTestKelas = async () => {
  const kelasResult = await db.insert(kelasTable)
    .values({
      nama_kelas: 'Test Kelas 10A',
      wali_kelas_id: null
    })
    .returning()
    .execute();
  return kelasResult[0];
};

const createTestUser = async () => {
  const userResult = await db.insert(usersTable)
    .values({
      role: 'siswa',
      login_identifier: 'test_user',
      password: createHash('sha256').update('password123').digest('hex'),
      nama_lengkap: 'Test User'
    })
    .returning()
    .execute();
  return userResult[0];
};

const testCreateSiswaInput: CreateSiswaInput = {
  nama: 'John Doe',
  nis: '12345678',
  kelas_id: 1,
  password: 'password123'
};

describe('Siswa Management', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createSiswa', () => {
    it('should create a student with associated user account', async () => {
      // Create prerequisite kelas
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };

      const result = await createSiswa(input);

      // Verify siswa record
      expect(result.nama).toEqual('John Doe');
      expect(result.nis).toEqual('12345678');
      expect(result.kelas_id).toEqual(kelas.id);
      expect(result.user_id).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should create associated user account with correct details', async () => {
      // Create prerequisite kelas
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };

      const result = await createSiswa(input);

      // Verify user account was created
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, result.user_id))
        .execute();

      expect(users).toHaveLength(1);
      const user = users[0];
      expect(user.role).toEqual('siswa');
      expect(user.login_identifier).toEqual('12345678'); // Should use NIS
      expect(user.nama_lengkap).toEqual('John Doe');
      expect(user.password).toBeDefined();
      
      // Verify password is hashed
      const expectedHash = createHash('sha256').update('password123').digest('hex');
      expect(user.password).toEqual(expectedHash);
    });

    it('should save student to database', async () => {
      // Create prerequisite kelas
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };

      const result = await createSiswa(input);

      // Verify siswa was saved to database
      const siswa = await db.select()
        .from(siswaTable)
        .where(eq(siswaTable.id, result.id))
        .execute();

      expect(siswa).toHaveLength(1);
      expect(siswa[0].nama).toEqual('John Doe');
      expect(siswa[0].nis).toEqual('12345678');
      expect(siswa[0].kelas_id).toEqual(kelas.id);
    });

    it('should throw error when kelas does not exist', async () => {
      const input = { ...testCreateSiswaInput, kelas_id: 999 };

      await expect(createSiswa(input)).rejects.toThrow(/kelas.*not found/i);
    });

    it('should throw error when NIS already exists', async () => {
      // Create prerequisite kelas
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };

      // Create first student
      await createSiswa(input);

      // Try to create second student with same NIS
      const duplicateInput = { ...input, nama: 'Jane Doe' };
      await expect(createSiswa(duplicateInput)).rejects.toThrow(/nis.*already exists/i);
    });
  });

  describe('getSiswa', () => {
    it('should return all students', async () => {
      // Create prerequisite kelas
      const kelas = await createTestKelas();
      
      // Create multiple students
      await createSiswa({ ...testCreateSiswaInput, kelas_id: kelas.id });
      await createSiswa({ 
        ...testCreateSiswaInput, 
        nama: 'Jane Doe', 
        nis: '87654321', 
        kelas_id: kelas.id 
      });

      const result = await getSiswa();

      expect(result).toHaveLength(2);
      expect(result[0].nama).toBeDefined();
      expect(result[0].nis).toBeDefined();
      expect(result[1].nama).toBeDefined();
      expect(result[1].nis).toBeDefined();
    });

    it('should return empty array when no students exist', async () => {
      const result = await getSiswa();
      expect(result).toHaveLength(0);
    });
  });

  describe('getSiswaById', () => {
    it('should return student by ID', async () => {
      // Create prerequisite kelas
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      
      const createdSiswa = await createSiswa(input);
      const result = await getSiswaById(createdSiswa.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdSiswa.id);
      expect(result!.nama).toEqual('John Doe');
      expect(result!.nis).toEqual('12345678');
    });

    it('should return null for non-existent ID', async () => {
      const result = await getSiswaById(999);
      expect(result).toBeNull();
    });
  });

  describe('getSiswaByUserId', () => {
    it('should return student by user ID', async () => {
      // Create prerequisite kelas
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      
      const createdSiswa = await createSiswa(input);
      const result = await getSiswaByUserId(createdSiswa.user_id);

      expect(result).not.toBeNull();
      expect(result!.user_id).toEqual(createdSiswa.user_id);
      expect(result!.nama).toEqual('John Doe');
      expect(result!.nis).toEqual('12345678');
    });

    it('should return null for non-existent user ID', async () => {
      const result = await getSiswaByUserId(999);
      expect(result).toBeNull();
    });
  });

  describe('getSiswaByKelasId', () => {
    it('should return students by kelas ID', async () => {
      // Create prerequisite kelas
      const kelas = await createTestKelas();
      
      // Create students in the same kelas
      await createSiswa({ ...testCreateSiswaInput, kelas_id: kelas.id });
      await createSiswa({ 
        ...testCreateSiswaInput, 
        nama: 'Jane Doe', 
        nis: '87654321', 
        kelas_id: kelas.id 
      });

      const result = await getSiswaByKelasId(kelas.id);

      expect(result).toHaveLength(2);
      expect(result[0].kelas_id).toEqual(kelas.id);
      expect(result[1].kelas_id).toEqual(kelas.id);
    });

    it('should return empty array for kelas with no students', async () => {
      const kelas = await createTestKelas();
      const result = await getSiswaByKelasId(kelas.id);
      expect(result).toHaveLength(0);
    });
  });

  describe('updateSiswa', () => {
    it('should update student name', async () => {
      // Create prerequisite kelas and student
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      const createdSiswa = await createSiswa(input);

      const updateInput: UpdateSiswaInput = {
        id: createdSiswa.id,
        nama: 'John Smith'
      };

      const result = await updateSiswa(updateInput);

      expect(result.nama).toEqual('John Smith');
      expect(result.nis).toEqual(createdSiswa.nis); // Should remain unchanged
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should update student NIS', async () => {
      // Create prerequisite kelas and student
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      const createdSiswa = await createSiswa(input);

      const updateInput: UpdateSiswaInput = {
        id: createdSiswa.id,
        nis: '99999999'
      };

      const result = await updateSiswa(updateInput);

      expect(result.nis).toEqual('99999999');
      expect(result.nama).toEqual(createdSiswa.nama); // Should remain unchanged
    });

    it('should update student kelas', async () => {
      // Create two kelas
      const kelas1 = await createTestKelas();
      const kelas2 = await db.insert(kelasTable)
        .values({
          nama_kelas: 'Test Kelas 11B',
          wali_kelas_id: null
        })
        .returning()
        .execute();

      // Create student in first kelas
      const input = { ...testCreateSiswaInput, kelas_id: kelas1.id };
      const createdSiswa = await createSiswa(input);

      const updateInput: UpdateSiswaInput = {
        id: createdSiswa.id,
        kelas_id: kelas2[0].id
      };

      const result = await updateSiswa(updateInput);

      expect(result.kelas_id).toEqual(kelas2[0].id);
    });

    it('should update associated user account when nama is changed', async () => {
      // Create prerequisite kelas and student
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      const createdSiswa = await createSiswa(input);

      const updateInput: UpdateSiswaInput = {
        id: createdSiswa.id,
        nama: 'John Smith'
      };

      await updateSiswa(updateInput);

      // Check user record was also updated
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, createdSiswa.user_id))
        .execute();

      expect(users[0].nama_lengkap).toEqual('John Smith');
    });

    it('should update associated user login_identifier when NIS is changed', async () => {
      // Create prerequisite kelas and student
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      const createdSiswa = await createSiswa(input);

      const updateInput: UpdateSiswaInput = {
        id: createdSiswa.id,
        nis: '99999999'
      };

      await updateSiswa(updateInput);

      // Check user record login_identifier was also updated
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, createdSiswa.user_id))
        .execute();

      expect(users[0].login_identifier).toEqual('99999999');
    });

    it('should throw error when student does not exist', async () => {
      const updateInput: UpdateSiswaInput = {
        id: 999,
        nama: 'John Smith'
      };

      await expect(updateSiswa(updateInput)).rejects.toThrow(/student.*not found/i);
    });

    it('should throw error when new kelas does not exist', async () => {
      // Create prerequisite kelas and student
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      const createdSiswa = await createSiswa(input);

      const updateInput: UpdateSiswaInput = {
        id: createdSiswa.id,
        kelas_id: 999
      };

      await expect(updateSiswa(updateInput)).rejects.toThrow(/kelas.*not found/i);
    });
  });

  describe('deleteSiswa', () => {
    it('should delete student and associated user account', async () => {
      // Create prerequisite kelas and student
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      const createdSiswa = await createSiswa(input);

      const result = await deleteSiswa(createdSiswa.id);

      expect(result.success).toBe(true);
      expect(result.message).toMatch(/deleted successfully/i);

      // Verify student was deleted
      const siswa = await db.select()
        .from(siswaTable)
        .where(eq(siswaTable.id, createdSiswa.id))
        .execute();
      expect(siswa).toHaveLength(0);

      // Verify user was deleted
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, createdSiswa.user_id))
        .execute();
      expect(users).toHaveLength(0);
    });

    it('should delete student with related attendance records', async () => {
      // Create prerequisite kelas and student
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      const createdSiswa = await createSiswa(input);

      // Create attendance record
      await db.insert(absensiTable)
        .values({
          siswa_id: createdSiswa.id,
          tanggal: '2024-01-15',
          status: 'hadir',
          waktu_masuk: new Date(),
          waktu_pulang: null,
          catatan: null
        })
        .execute();

      const result = await deleteSiswa(createdSiswa.id);

      expect(result.success).toBe(true);

      // Verify attendance records were deleted
      const attendance = await db.select()
        .from(absensiTable)
        .where(eq(absensiTable.siswa_id, createdSiswa.id))
        .execute();
      expect(attendance).toHaveLength(0);
    });

    it('should delete student with related leave requests', async () => {
      // Create prerequisite kelas and student
      const kelas = await createTestKelas();
      const input = { ...testCreateSiswaInput, kelas_id: kelas.id };
      const createdSiswa = await createSiswa(input);

      // Create leave request
      await db.insert(izinSakitTable)
        .values({
          siswa_id: createdSiswa.id,
          tanggal_mulai: '2024-01-15',
          tanggal_selesai: '2024-01-16',
          jenis: 'izin',
          alasan: 'Family matter',
          status_verifikasi: 'pending',
          verified_by_user_id: null
        })
        .execute();

      const result = await deleteSiswa(createdSiswa.id);

      expect(result.success).toBe(true);

      // Verify leave requests were deleted
      const leaveRequests = await db.select()
        .from(izinSakitTable)
        .where(eq(izinSakitTable.siswa_id, createdSiswa.id))
        .execute();
      expect(leaveRequests).toHaveLength(0);
    });

    it('should throw error when student does not exist', async () => {
      await expect(deleteSiswa(999)).rejects.toThrow(/student.*not found/i);
    });
  });
});