import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, guruTable, kelasTable, guruKelasAksesTable } from '../db/schema';
import { 
  type CreateGuruInput,
  type UpdateGuruInput,
  type CreateGuruKelasAksesInput
} from '../schema';
import {
  createGuru,
  getGuru,
  getGuruById,
  getGuruByUserId,
  updateGuru,
  deleteGuru,
  assignGuruToKelas,
  removeGuruFromKelas
} from '../handlers/guru_management';
import { eq, and } from 'drizzle-orm';

// Helper function to generate unique test data
const createTestGuruInput = (suffix: string = ''): CreateGuruInput => ({
  nama: `Budi Santoso${suffix}`,
  nip: `197501012005011001${suffix}`,
  password: `password123${suffix}`
});

const createTestGuruInput2 = (suffix: string = ''): CreateGuruInput => ({
  nama: `Siti Rahma${suffix}`,
  nip: `198203152008012002${suffix}`,
  password: `password456${suffix}`
});

const createTestUpdateInput = (id: number, suffix: string = ''): UpdateGuruInput => ({
  id,
  nama: `Budi Santoso Updated${suffix}`,
  nip: `197501012005011002${suffix}`
});

describe('Guru Management', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createGuru', () => {
    it('should create a guru with associated user account', async () => {
      const testInput = createTestGuruInput('_test1');
      const result = await createGuru(testInput);

      // Verify guru fields
      expect(result.nama).toEqual('Budi Santoso_test1');
      expect(result.nip).toEqual('197501012005011001_test1');
      expect(result.user_id).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should create user record with correct role and login identifier', async () => {
      const testInput = createTestGuruInput('_test2');
      const result = await createGuru(testInput);

      // Verify user record was created
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, result.user_id))
        .execute();

      expect(users).toHaveLength(1);
      const user = users[0];
      expect(user.role).toEqual('guru');
      expect(user.login_identifier).toEqual('197501012005011001_test2'); // Should be NIP
      expect(user.password).toEqual('password123_test2');
      expect(user.nama_lengkap).toEqual('Budi Santoso_test2');
    });

    it('should save guru to database correctly', async () => {
      const testInput = createTestGuruInput('_test3');
      const result = await createGuru(testInput);

      // Query database to verify
      const gurus = await db.select()
        .from(guruTable)
        .where(eq(guruTable.id, result.id))
        .execute();

      expect(gurus).toHaveLength(1);
      expect(gurus[0].nama).toEqual('Budi Santoso_test3');
      expect(gurus[0].nip).toEqual('197501012005011001_test3');
      expect(gurus[0].user_id).toEqual(result.user_id);
    });

    it('should fail when NIP already exists', async () => {
      const testInput = createTestGuruInput('_test4');
      await createGuru(testInput);
      
      // Try to create another guru with same NIP
      await expect(createGuru(testInput)).rejects.toThrow();
    });
  });

  describe('getGuru', () => {
    it('should return empty array when no guru exist', async () => {
      const result = await getGuru();
      expect(result).toEqual([]);
    });

    it('should return all guru records', async () => {
      const testInput1 = createTestGuruInput('_list1');
      const testInput2 = createTestGuruInput2('_list2');
      await createGuru(testInput1);
      await createGuru(testInput2);

      const result = await getGuru();

      expect(result).toHaveLength(2);
      expect(result[0].nama).toEqual('Budi Santoso_list1');
      expect(result[1].nama).toEqual('Siti Rahma_list2');
    });
  });

  describe('getGuruById', () => {
    it('should return null when guru not found', async () => {
      const result = await getGuruById(999);
      expect(result).toBeNull();
    });

    it('should return guru when found', async () => {
      const testInput = createTestGuruInput('_byid');
      const created = await createGuru(testInput);
      const result = await getGuruById(created.id);

      expect(result).not.toBeNull();
      expect(result!.nama).toEqual('Budi Santoso_byid');
      expect(result!.nip).toEqual('197501012005011001_byid');
      expect(result!.id).toEqual(created.id);
    });
  });

  describe('getGuruByUserId', () => {
    it('should return null when guru not found', async () => {
      const result = await getGuruByUserId(999);
      expect(result).toBeNull();
    });

    it('should return guru when found by user ID', async () => {
      const testInput = createTestGuruInput('_byuser');
      const created = await createGuru(testInput);
      const result = await getGuruByUserId(created.user_id);

      expect(result).not.toBeNull();
      expect(result!.nama).toEqual('Budi Santoso_byuser');
      expect(result!.nip).toEqual('197501012005011001_byuser');
      expect(result!.user_id).toEqual(created.user_id);
    });
  });

  describe('updateGuru', () => {
    it('should update guru fields', async () => {
      const testInput = createTestGuruInput('_update1');
      const created = await createGuru(testInput);
      const updateData = createTestUpdateInput(created.id, '_updated');
      
      const result = await updateGuru(updateData);

      expect(result.nama).toEqual('Budi Santoso Updated_updated');
      expect(result.nip).toEqual('197501012005011002_updated');
      expect(result.id).toEqual(created.id);
      expect(result.updated_at).toBeInstanceOf(Date);
      expect(result.updated_at > created.updated_at).toBe(true);
    });

    it('should update only provided fields', async () => {
      const testInput = createTestGuruInput('_update2');
      const created = await createGuru(testInput);
      const partialUpdate = { id: created.id, nama: 'Only Name Updated' };
      
      const result = await updateGuru(partialUpdate);

      expect(result.nama).toEqual('Only Name Updated');
      expect(result.nip).toEqual('197501012005011001_update2'); // Should remain unchanged
    });

    it('should throw error when guru not found', async () => {
      await expect(updateGuru({ id: 999, nama: 'Test' })).rejects.toThrow(/not found/i);
    });

    it('should persist changes in database', async () => {
      const testInput = createTestGuruInput('_update3');
      const created = await createGuru(testInput);
      const updateData = createTestUpdateInput(created.id, '_persisted');
      
      await updateGuru(updateData);

      // Verify in database
      const updated = await db.select()
        .from(guruTable)
        .where(eq(guruTable.id, created.id))
        .execute();

      expect(updated[0].nama).toEqual('Budi Santoso Updated_persisted');
      expect(updated[0].nip).toEqual('197501012005011002_persisted');
    });
  });

  describe('deleteGuru', () => {
    it('should delete guru and associated user', async () => {
      const testInput = createTestGuruInput('_delete1');
      const created = await createGuru(testInput);
      
      const result = await deleteGuru(created.id);

      expect(result.success).toBe(true);
      expect(result.message).toEqual('Teacher deleted successfully');

      // Verify guru is deleted
      const gurus = await db.select()
        .from(guruTable)
        .where(eq(guruTable.id, created.id))
        .execute();
      expect(gurus).toHaveLength(0);

      // Verify user is deleted
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, created.user_id))
        .execute();
      expect(users).toHaveLength(0);
    });

    it('should throw error when guru not found', async () => {
      await expect(deleteGuru(999)).rejects.toThrow(/not found/i);
    });
  });

  describe('assignGuruToKelas', () => {
    it('should assign guru to kelas', async () => {
      // Create prerequisite data
      const testInput = createTestGuruInput('_assign1');
      const guru = await createGuru(testInput);
      
      const kelasResult = await db.insert(kelasTable)
        .values({
          nama_kelas: '10A_assign1',
          wali_kelas_id: null
        })
        .returning()
        .execute();
      const kelas = kelasResult[0];

      const assignmentInput: CreateGuruKelasAksesInput = {
        guru_id: guru.id,
        kelas_id: kelas.id
      };

      const result = await assignGuruToKelas(assignmentInput);

      expect(result.guru_id).toEqual(guru.id);
      expect(result.kelas_id).toEqual(kelas.id);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
    });

    it('should save assignment to database', async () => {
      // Create prerequisite data
      const testInput = createTestGuruInput('_assign2');
      const guru = await createGuru(testInput);
      
      const kelasResult = await db.insert(kelasTable)
        .values({
          nama_kelas: '10A_assign2',
          wali_kelas_id: null
        })
        .returning()
        .execute();
      const kelas = kelasResult[0];

      const assignmentInput: CreateGuruKelasAksesInput = {
        guru_id: guru.id,
        kelas_id: kelas.id
      };

      const result = await assignGuruToKelas(assignmentInput);

      // Verify in database
      const assignments = await db.select()
        .from(guruKelasAksesTable)
        .where(eq(guruKelasAksesTable.id, result.id))
        .execute();

      expect(assignments).toHaveLength(1);
      expect(assignments[0].guru_id).toEqual(guru.id);
      expect(assignments[0].kelas_id).toEqual(kelas.id);
    });

    it('should handle assignment with valid IDs', async () => {
      const testInput = createTestGuruInput('_assign3');
      const guru = await createGuru(testInput);
      
      const kelasResult = await db.insert(kelasTable)
        .values({
          nama_kelas: '10A_assign3',
          wali_kelas_id: null
        })
        .returning()
        .execute();
      const kelas = kelasResult[0];

      const assignmentInput: CreateGuruKelasAksesInput = {
        guru_id: guru.id,
        kelas_id: kelas.id
      };

      const result = await assignGuruToKelas(assignmentInput);
      
      expect(result).toBeDefined();
      expect(result.guru_id).toEqual(guru.id);
      expect(result.kelas_id).toEqual(kelas.id);
    });
  });

  describe('removeGuruFromKelas', () => {
    it('should remove guru from kelas', async () => {
      // Create prerequisite data
      const testInput = createTestGuruInput('_remove1');
      const guru = await createGuru(testInput);
      
      const kelasResult = await db.insert(kelasTable)
        .values({
          nama_kelas: '10A_remove1',
          wali_kelas_id: null
        })
        .returning()
        .execute();
      const kelas = kelasResult[0];

      // Create assignment first
      await assignGuruToKelas({
        guru_id: guru.id,
        kelas_id: kelas.id
      });

      // Remove assignment
      const result = await removeGuruFromKelas(guru.id, kelas.id);

      expect(result.success).toBe(true);
      expect(result.message).toEqual('Teacher access removed from class successfully');

      // Verify removal in database
      const assignments = await db.select()
        .from(guruKelasAksesTable)
        .where(
          and(
            eq(guruKelasAksesTable.guru_id, guru.id),
            eq(guruKelasAksesTable.kelas_id, kelas.id)
          )
        )
        .execute();

      expect(assignments).toHaveLength(0);
    });

    it('should succeed even when assignment does not exist', async () => {
      const result = await removeGuruFromKelas(999, 999);

      expect(result.success).toBe(true);
      expect(result.message).toEqual('Teacher access removed from class successfully');
    });
  });
});