import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, kelasTable, siswaTable, izinSakitTable, absensiTable } from '../db/schema';
import { 
  type CreateIzinSakitInput,
  type VerifyIzinSakitInput
} from '../schema';
import {
  createIzinSakitRequest,
  getIzinSakitRequests,
  getIzinSakitByStudent,
  getPendingIzinSakitRequests,
  verifyIzinSakitRequest,
  getIzinSakitById
} from '../handlers/izin_sakit';
import { eq, and } from 'drizzle-orm';

// Helper function to format Date to YYYY-MM-DD string
function formatDateToString(date: Date): string {
  return date.toISOString().split('T')[0];
}

// Test data
const testUserSiswa = {
  role: 'siswa' as const,
  login_identifier: 'test_siswa',
  password: 'test123',
  nama_lengkap: 'Test Siswa'
};

const testUserGuru = {
  role: 'guru' as const,
  login_identifier: 'test_guru',
  password: 'test123',
  nama_lengkap: 'Test Guru'
};

const testKelas = {
  nama_kelas: 'Test Class',
  wali_kelas_id: null
};

const testSiswa = {
  nama: 'Test Siswa',
  nis: 'TEST123',
  kelas_id: 1,
  user_id: 1
};

const testIzinSakitInput: CreateIzinSakitInput = {
  siswa_id: 1,
  tanggal_mulai: new Date('2024-01-15'),
  tanggal_selesai: new Date('2024-01-17'),
  jenis: 'izin',
  alasan: 'Acara keluarga penting'
};

describe('izin_sakit handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createIzinSakitRequest', () => {
    it('should create izin sakit request successfully', async () => {
      // Setup prerequisite data
      const user = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: user[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      const result = await createIzinSakitRequest({
        ...testIzinSakitInput,
        siswa_id: siswa[0].id
      });

      expect(result.id).toBeDefined();
      expect(result.siswa_id).toBe(siswa[0].id);
      expect(result.tanggal_mulai).toEqual(testIzinSakitInput.tanggal_mulai);
      expect(result.tanggal_selesai).toEqual(testIzinSakitInput.tanggal_selesai);
      expect(result.jenis).toBe('izin');
      expect(result.alasan).toBe(testIzinSakitInput.alasan);
      expect(result.status_verifikasi).toBe('pending');
      expect(result.verified_by_user_id).toBeNull();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save izin sakit request to database', async () => {
      // Setup prerequisite data
      const user = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: user[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      const result = await createIzinSakitRequest({
        ...testIzinSakitInput,
        siswa_id: siswa[0].id
      });

      const savedRequest = await db.select()
        .from(izinSakitTable)
        .where(eq(izinSakitTable.id, result.id))
        .execute();

      expect(savedRequest).toHaveLength(1);
      expect(savedRequest[0].siswa_id).toBe(siswa[0].id);
      expect(savedRequest[0].jenis).toBe('izin');
      expect(savedRequest[0].status_verifikasi).toBe('pending');
      expect(savedRequest[0].tanggal_mulai).toBe(formatDateToString(testIzinSakitInput.tanggal_mulai));
      expect(savedRequest[0].tanggal_selesai).toBe(formatDateToString(testIzinSakitInput.tanggal_selesai));
    });

    it('should reject request with invalid date range', async () => {
      // Setup prerequisite data
      const user = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: user[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      const invalidInput: CreateIzinSakitInput = {
        ...testIzinSakitInput,
        siswa_id: siswa[0].id,
        tanggal_mulai: new Date('2024-01-20'),
        tanggal_selesai: new Date('2024-01-15') // End before start
      };

      await expect(createIzinSakitRequest(invalidInput))
        .rejects.toThrow(/tanggal selesai/i);
    });

    it('should reject request for non-existent student', async () => {
      const invalidInput: CreateIzinSakitInput = {
        ...testIzinSakitInput,
        siswa_id: 999
      };

      await expect(createIzinSakitRequest(invalidInput))
        .rejects.toThrow(/siswa tidak ditemukan/i);
    });

    it('should reject overlapping approved requests', async () => {
      // Setup prerequisite data
      const user = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: user[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      // Create and approve first request
      await db.insert(izinSakitTable).values({
        siswa_id: siswa[0].id,
        tanggal_mulai: formatDateToString(new Date('2024-01-15')),
        tanggal_selesai: formatDateToString(new Date('2024-01-17')),
        jenis: 'sakit',
        alasan: 'Existing request',
        status_verifikasi: 'approved'
      }).execute();

      // Try to create overlapping request
      const overlappingInput: CreateIzinSakitInput = {
        siswa_id: siswa[0].id,
        tanggal_mulai: new Date('2024-01-16'),
        tanggal_selesai: new Date('2024-01-18'),
        jenis: 'izin',
        alasan: 'Overlapping request'
      };

      await expect(createIzinSakitRequest(overlappingInput))
        .rejects.toThrow(/sudah ada izin yang disetujui/i);
    });
  });

  describe('getIzinSakitRequests', () => {
    it('should return all izin sakit requests', async () => {
      // Setup prerequisite data
      const user = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: user[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      // Create multiple requests with different timestamps to ensure proper ordering
      await db.insert(izinSakitTable).values([
        {
          siswa_id: siswa[0].id,
          tanggal_mulai: formatDateToString(new Date('2024-01-15')),
          tanggal_selesai: formatDateToString(new Date('2024-01-16')),
          jenis: 'izin',
          alasan: 'First request',
          status_verifikasi: 'pending',
          created_at: new Date('2024-01-01T10:00:00Z')
        },
        {
          siswa_id: siswa[0].id,
          tanggal_mulai: formatDateToString(new Date('2024-01-20')),
          tanggal_selesai: formatDateToString(new Date('2024-01-21')),
          jenis: 'sakit',
          alasan: 'Second request',
          status_verifikasi: 'approved',
          created_at: new Date('2024-01-02T10:00:00Z')
        }
      ]).execute();

      const result = await getIzinSakitRequests();

      expect(result).toHaveLength(2);
      expect(result[0].jenis).toBe('sakit'); // Most recent first
      expect(result[1].jenis).toBe('izin');
      
      // Verify date conversion
      expect(result[0].tanggal_mulai).toBeInstanceOf(Date);
      expect(result[0].tanggal_selesai).toBeInstanceOf(Date);
    });

    it('should return empty array when no requests exist', async () => {
      const result = await getIzinSakitRequests();
      expect(result).toHaveLength(0);
    });
  });

  describe('getIzinSakitByStudent', () => {
    it('should return requests for specific student', async () => {
      // Setup prerequisite data
      const user1 = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const user2 = await db.insert(usersTable).values({
        ...testUserSiswa,
        login_identifier: 'siswa2'
      }).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      
      const siswa1 = await db.insert(siswaTable).values({
        ...testSiswa, 
        user_id: user1[0].id, 
        kelas_id: kelas[0].id
      }).returning().execute();
      
      const siswa2 = await db.insert(siswaTable).values({
        ...testSiswa, 
        nis: 'TEST456', 
        user_id: user2[0].id, 
        kelas_id: kelas[0].id
      }).returning().execute();

      // Create requests for different students
      await db.insert(izinSakitTable).values([
        {
          siswa_id: siswa1[0].id,
          tanggal_mulai: formatDateToString(new Date('2024-01-15')),
          tanggal_selesai: formatDateToString(new Date('2024-01-16')),
          jenis: 'izin',
          alasan: 'Student 1 request',
          status_verifikasi: 'pending'
        },
        {
          siswa_id: siswa2[0].id,
          tanggal_mulai: formatDateToString(new Date('2024-01-20')),
          tanggal_selesai: formatDateToString(new Date('2024-01-21')),
          jenis: 'sakit',
          alasan: 'Student 2 request',
          status_verifikasi: 'approved'
        }
      ]).execute();

      const result = await getIzinSakitByStudent(siswa1[0].id);

      expect(result).toHaveLength(1);
      expect(result[0].siswa_id).toBe(siswa1[0].id);
      expect(result[0].alasan).toBe('Student 1 request');
    });
  });

  describe('getPendingIzinSakitRequests', () => {
    it('should return only pending requests', async () => {
      // Setup prerequisite data
      const user = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: user[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      // Create requests with different statuses
      await db.insert(izinSakitTable).values([
        {
          siswa_id: siswa[0].id,
          tanggal_mulai: formatDateToString(new Date('2024-01-15')),
          tanggal_selesai: formatDateToString(new Date('2024-01-16')),
          jenis: 'izin',
          alasan: 'Pending request',
          status_verifikasi: 'pending'
        },
        {
          siswa_id: siswa[0].id,
          tanggal_mulai: formatDateToString(new Date('2024-01-20')),
          tanggal_selesai: formatDateToString(new Date('2024-01-21')),
          jenis: 'sakit',
          alasan: 'Approved request',
          status_verifikasi: 'approved'
        }
      ]).execute();

      const result = await getPendingIzinSakitRequests();

      expect(result).toHaveLength(1);
      expect(result[0].status_verifikasi).toBe('pending');
      expect(result[0].alasan).toBe('Pending request');
    });
  });

  describe('verifyIzinSakitRequest', () => {
    it('should approve izin sakit request and create attendance records', async () => {
      // Setup prerequisite data
      const userSiswa = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const userGuru = await db.insert(usersTable).values(testUserGuru).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: userSiswa[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      // Create pending request
      const pendingRequest = await db.insert(izinSakitTable).values({
        siswa_id: siswa[0].id,
        tanggal_mulai: formatDateToString(new Date('2024-01-15')),
        tanggal_selesai: formatDateToString(new Date('2024-01-17')),
        jenis: 'izin',
        alasan: 'Family event',
        status_verifikasi: 'pending'
      }).returning().execute();

      const verifyInput: VerifyIzinSakitInput = {
        id: pendingRequest[0].id,
        status_verifikasi: 'approved',
        verified_by_user_id: userGuru[0].id
      };

      const result = await verifyIzinSakitRequest(verifyInput);

      expect(result.status_verifikasi).toBe('approved');
      expect(result.verified_by_user_id).toBe(userGuru[0].id);

      // Check attendance records were created
      const attendanceRecords = await db.select()
        .from(absensiTable)
        .where(eq(absensiTable.siswa_id, siswa[0].id))
        .execute();

      expect(attendanceRecords.length).toBe(3); // 3 days: 15th, 16th, 17th
      attendanceRecords.forEach(record => {
        expect(record.status).toBe('izin');
        expect(record.catatan).toContain('Family event');
      });
    });

    it('should reject izin sakit request', async () => {
      // Setup prerequisite data
      const userSiswa = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const userGuru = await db.insert(usersTable).values(testUserGuru).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: userSiswa[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      // Create pending request
      const pendingRequest = await db.insert(izinSakitTable).values({
        siswa_id: siswa[0].id,
        tanggal_mulai: formatDateToString(new Date('2024-01-15')),
        tanggal_selesai: formatDateToString(new Date('2024-01-16')),
        jenis: 'sakit',
        alasan: 'Invalid reason',
        status_verifikasi: 'pending'
      }).returning().execute();

      const verifyInput: VerifyIzinSakitInput = {
        id: pendingRequest[0].id,
        status_verifikasi: 'rejected',
        verified_by_user_id: userGuru[0].id
      };

      const result = await verifyIzinSakitRequest(verifyInput);

      expect(result.status_verifikasi).toBe('rejected');
      expect(result.verified_by_user_id).toBe(userGuru[0].id);

      // No attendance records should be created for rejected requests
      const attendanceRecords = await db.select()
        .from(absensiTable)
        .where(eq(absensiTable.siswa_id, siswa[0].id))
        .execute();

      expect(attendanceRecords).toHaveLength(0);
    });

    it('should throw error for non-existent request', async () => {
      const verifyInput: VerifyIzinSakitInput = {
        id: 999,
        status_verifikasi: 'approved',
        verified_by_user_id: 1
      };

      await expect(verifyIzinSakitRequest(verifyInput))
        .rejects.toThrow(/permintaan izin tidak ditemukan/i);
    });

    it('should throw error for already verified request', async () => {
      // Setup prerequisite data
      const user = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: user[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      // Create already approved request
      const approvedRequest = await db.insert(izinSakitTable).values({
        siswa_id: siswa[0].id,
        tanggal_mulai: formatDateToString(new Date('2024-01-15')),
        tanggal_selesai: formatDateToString(new Date('2024-01-16')),
        jenis: 'izin',
        alasan: 'Already approved',
        status_verifikasi: 'approved',
        verified_by_user_id: user[0].id
      }).returning().execute();

      const verifyInput: VerifyIzinSakitInput = {
        id: approvedRequest[0].id,
        status_verifikasi: 'rejected',
        verified_by_user_id: user[0].id
      };

      await expect(verifyIzinSakitRequest(verifyInput))
        .rejects.toThrow(/sudah diverifikasi sebelumnya/i);
    });
  });

  describe('getIzinSakitById', () => {
    it('should return izin sakit request by ID', async () => {
      // Setup prerequisite data
      const user = await db.insert(usersTable).values(testUserSiswa).returning().execute();
      const kelas = await db.insert(kelasTable).values(testKelas).returning().execute();
      const siswa = await db.insert(siswaTable).values({
        ...testSiswa,
        user_id: user[0].id,
        kelas_id: kelas[0].id
      }).returning().execute();

      const request = await db.insert(izinSakitTable).values({
        siswa_id: siswa[0].id,
        tanggal_mulai: formatDateToString(new Date('2024-01-15')),
        tanggal_selesai: formatDateToString(new Date('2024-01-16')),
        jenis: 'izin',
        alasan: 'Test reason',
        status_verifikasi: 'pending'
      }).returning().execute();

      const result = await getIzinSakitById(request[0].id);

      expect(result).not.toBeNull();
      expect(result?.id).toBe(request[0].id);
      expect(result?.alasan).toBe('Test reason');
      expect(result?.tanggal_mulai).toBeInstanceOf(Date);
      expect(result?.tanggal_selesai).toBeInstanceOf(Date);
    });

    it('should return null for non-existent ID', async () => {
      const result = await getIzinSakitById(999);
      expect(result).toBeNull();
    });
  });
});