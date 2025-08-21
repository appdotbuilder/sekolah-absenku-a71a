import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, siswaTable, kelasTable, absensiTable, guruTable } from '../db/schema';
import { 
  type ClockInInput, 
  type ClockOutInput, 
  type RecordAttendanceInput,
  type AttendanceReportInput
} from '../schema';
import {
  clockIn,
  clockOut,
  recordAttendance,
  getAttendanceByStudent,
  getAttendanceByKelas,
  getTodayAttendanceByStudent,
  getAttendanceReport,
  exportAttendanceReport
} from '../handlers/attendance';
import { eq, and } from 'drizzle-orm';

// Test data setup
let testUserId: number;
let testGuruId: number;
let testKelasId: number;
let testSiswaId: number;
let testSiswa2Id: number;

const setupTestData = async () => {
  // Create test user
  const user = await db.insert(usersTable)
    .values({
      role: 'siswa',
      login_identifier: 'test_student',
      password: 'hashedpassword',
      nama_lengkap: 'Test Student'
    })
    .returning()
    .execute();
  testUserId = user[0].id;

  // Create test user for second student
  const user2 = await db.insert(usersTable)
    .values({
      role: 'siswa',
      login_identifier: 'test_student2',
      password: 'hashedpassword',
      nama_lengkap: 'Test Student 2'
    })
    .returning()
    .execute();

  // Create guru user
  const guruUser = await db.insert(usersTable)
    .values({
      role: 'guru',
      login_identifier: 'test_guru',
      password: 'hashedpassword',
      nama_lengkap: 'Test Guru'
    })
    .returning()
    .execute();

  // Create guru record
  const guru = await db.insert(guruTable)
    .values({
      nama: 'Test Guru',
      nip: 'NIP001',
      user_id: guruUser[0].id
    })
    .returning()
    .execute();
  testGuruId = guru[0].id;

  // Create test kelas
  const kelas = await db.insert(kelasTable)
    .values({
      nama_kelas: '10A',
      wali_kelas_id: testGuruId
    })
    .returning()
    .execute();
  testKelasId = kelas[0].id;

  // Create test siswa
  const siswa = await db.insert(siswaTable)
    .values({
      nama: 'Test Student',
      nis: 'NIS001',
      kelas_id: testKelasId,
      user_id: testUserId
    })
    .returning()
    .execute();
  testSiswaId = siswa[0].id;

  // Create second test siswa
  const siswa2 = await db.insert(siswaTable)
    .values({
      nama: 'Test Student 2',
      nis: 'NIS002',
      kelas_id: testKelasId,
      user_id: user2[0].id
    })
    .returning()
    .execute();
  testSiswa2Id = siswa2[0].id;
};

describe('Attendance Handlers', () => {
  beforeEach(async () => {
    await createDB();
    await setupTestData();
  });
  
  afterEach(resetDB);

  describe('clockIn', () => {
    it('should create new attendance record for student clock in', async () => {
      const input: ClockInInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T08:00:00Z') // 8 AM
      };

      const result = await clockIn(input);

      expect(result.siswa_id).toEqual(testSiswaId);
      expect(result.status).toEqual('hadir');
      expect(result.waktu_masuk).toBeInstanceOf(Date);
      expect(result.waktu_pulang).toBeNull();
      expect(result.id).toBeDefined();
    });

    it('should save attendance record to database', async () => {
      const input: ClockInInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T08:00:00Z')
      };

      const result = await clockIn(input);

      const records = await db.select()
        .from(absensiTable)
        .where(eq(absensiTable.id, result.id))
        .execute();

      expect(records).toHaveLength(1);
      expect(records[0].siswa_id).toEqual(testSiswaId);
      expect(records[0].status).toEqual('hadir');
      expect(records[0].waktu_masuk).toBeInstanceOf(Date);
    });

    it('should reject double clock in for same day', async () => {
      const input: ClockInInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T08:00:00Z')
      };

      // First clock in
      await clockIn(input);

      // Second clock in should fail
      await expect(clockIn(input)).rejects.toThrow(/already clocked in/i);
    });

    it('should reject clock in for non-existent student', async () => {
      const input: ClockInInput = {
        siswa_id: 99999,
        tanggal: new Date('2024-01-15T08:00:00Z')
      };

      await expect(clockIn(input)).rejects.toThrow(/student not found/i);
    });

    it('should update existing record if only status was set', async () => {
      // Create an existing attendance record without waktu_masuk
      const existingRecord = await db.insert(absensiTable)
        .values({
          siswa_id: testSiswaId,
          tanggal: '2024-01-15',
          status: 'alpha',
          waktu_masuk: null
        })
        .returning()
        .execute();

      const input: ClockInInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T08:00:00Z')
      };

      const result = await clockIn(input);

      expect(result.id).toEqual(existingRecord[0].id);
      expect(result.status).toEqual('hadir');
      expect(result.waktu_masuk).toBeInstanceOf(Date);
    });
  });

  describe('clockOut', () => {
    it('should update attendance record with clock out time', async () => {
      // First clock in
      const clockInInput: ClockInInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T08:00:00Z')
      };
      await clockIn(clockInInput);

      // Then clock out
      const clockOutInput: ClockOutInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T15:00:00Z') // 3 PM
      };

      const result = await clockOut(clockOutInput);

      expect(result.siswa_id).toEqual(testSiswaId);
      expect(result.waktu_masuk).toBeInstanceOf(Date);
      expect(result.waktu_pulang).toBeInstanceOf(Date);
      expect(result.status).toEqual('hadir');
    });

    it('should reject clock out without clock in', async () => {
      const input: ClockOutInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T15:00:00Z')
      };

      await expect(clockOut(input)).rejects.toThrow(/no attendance record found/i);
    });

    it('should reject double clock out', async () => {
      // Clock in first
      const clockInInput: ClockInInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T08:00:00Z')
      };
      await clockIn(clockInInput);

      // Clock out
      const clockOutInput: ClockOutInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T15:00:00Z')
      };
      await clockOut(clockOutInput);

      // Second clock out should fail
      await expect(clockOut(clockOutInput)).rejects.toThrow(/already clocked out/i);
    });

    it('should reject clock out if waktu_masuk is null', async () => {
      // Create record with waktu_masuk as null
      await db.insert(absensiTable)
        .values({
          siswa_id: testSiswaId,
          tanggal: '2024-01-15',
          status: 'alpha',
          waktu_masuk: null
        })
        .execute();

      const input: ClockOutInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15T15:00:00Z')
      };

      await expect(clockOut(input)).rejects.toThrow(/cannot clock out without clocking in first/i);
    });
  });

  describe('recordAttendance', () => {
    it('should create new manual attendance record', async () => {
      const input: RecordAttendanceInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15'),
        status: 'izin',
        catatan: 'Sakit demam'
      };

      const result = await recordAttendance(input);

      expect(result.siswa_id).toEqual(testSiswaId);
      expect(result.status).toEqual('izin');
      expect(result.catatan).toEqual('Sakit demam');
      expect(result.waktu_masuk).toBeNull();
      expect(result.waktu_pulang).toBeNull();
      expect(result.id).toBeDefined();
    });

    it('should update existing attendance record', async () => {
      // Create existing record
      const existing = await db.insert(absensiTable)
        .values({
          siswa_id: testSiswaId,
          tanggal: '2024-01-15',
          status: 'alpha'
        })
        .returning()
        .execute();

      const input: RecordAttendanceInput = {
        siswa_id: testSiswaId,
        tanggal: new Date('2024-01-15'),
        status: 'hadir',
        waktu_masuk: new Date('2024-01-15T08:30:00Z'),
        waktu_pulang: new Date('2024-01-15T15:30:00Z'),
        catatan: 'Manual entry'
      };

      const result = await recordAttendance(input);

      expect(result.id).toEqual(existing[0].id);
      expect(result.status).toEqual('hadir');
      expect(result.waktu_masuk).toBeInstanceOf(Date);
      expect(result.waktu_pulang).toBeInstanceOf(Date);
      expect(result.catatan).toEqual('Manual entry');
    });

    it('should handle all attendance statuses', async () => {
      const statuses: Array<'hadir' | 'izin' | 'sakit' | 'alpha'> = ['hadir', 'izin', 'sakit', 'alpha'];

      for (let i = 0; i < statuses.length; i++) {
        const input: RecordAttendanceInput = {
          siswa_id: testSiswaId,
          tanggal: new Date(`2024-01-${15 + i}`), // Different dates
          status: statuses[i]
        };

        const result = await recordAttendance(input);
        expect(result.status).toEqual(statuses[i]);
      }
    });

    it('should reject record for non-existent student', async () => {
      const input: RecordAttendanceInput = {
        siswa_id: 99999,
        tanggal: new Date('2024-01-15'),
        status: 'hadir'
      };

      await expect(recordAttendance(input)).rejects.toThrow(/student not found/i);
    });
  });

  describe('getAttendanceByStudent', () => {
    beforeEach(async () => {
      // Create test attendance records
      await db.insert(absensiTable)
        .values([
          {
            siswa_id: testSiswaId,
            tanggal: '2024-01-15',
            status: 'hadir',
            waktu_masuk: new Date('2024-01-15T08:00:00Z')
          },
          {
            siswa_id: testSiswaId,
            tanggal: '2024-01-16',
            status: 'izin',
            catatan: 'Sakit'
          },
          {
            siswa_id: testSiswaId,
            tanggal: '2024-01-17',
            status: 'alpha'
          }
        ])
        .execute();
    });

    it('should return all attendance records for student', async () => {
      const results = await getAttendanceByStudent(testSiswaId);

      expect(results).toHaveLength(3);
      expect(results.every(r => r.siswa_id === testSiswaId)).toBe(true);
      expect(results[0].tanggal).toBeInstanceOf(Date);
    });

    it('should filter by date range', async () => {
      const startDate = new Date('2024-01-15');
      const endDate = new Date('2024-01-16');

      const results = await getAttendanceByStudent(testSiswaId, startDate, endDate);

      expect(results).toHaveLength(2);
      expect(results.every(r => {
        const recordDate = r.tanggal;
        return recordDate >= startDate && recordDate <= endDate;
      })).toBe(true);
    });

    it('should return empty array for student with no attendance', async () => {
      const results = await getAttendanceByStudent(testSiswa2Id);
      expect(results).toHaveLength(0);
    });

    it('should reject query for non-existent student', async () => {
      await expect(getAttendanceByStudent(99999)).rejects.toThrow(/student not found/i);
    });

    it('should order results by date descending', async () => {
      const results = await getAttendanceByStudent(testSiswaId);
      
      expect(results).toHaveLength(3);
      // Should be ordered by tanggal desc (2024-01-17, 2024-01-16, 2024-01-15)
      expect(results[0].tanggal.getTime()).toBeGreaterThan(results[1].tanggal.getTime());
      expect(results[1].tanggal.getTime()).toBeGreaterThan(results[2].tanggal.getTime());
    });
  });

  describe('getAttendanceByKelas', () => {
    beforeEach(async () => {
      // Create attendance records for both students in the class
      await db.insert(absensiTable)
        .values([
          {
            siswa_id: testSiswaId,
            tanggal: '2024-01-15',
            status: 'hadir'
          },
          {
            siswa_id: testSiswa2Id,
            tanggal: '2024-01-15',
            status: 'izin'
          },
          {
            siswa_id: testSiswaId,
            tanggal: '2024-01-16',
            status: 'alpha'
          }
        ])
        .execute();
    });

    it('should return attendance records for all students in kelas', async () => {
      const results = await getAttendanceByKelas(testKelasId);

      expect(results).toHaveLength(3);
      expect(results.some(r => r.siswa_id === testSiswaId)).toBe(true);
      expect(results.some(r => r.siswa_id === testSiswa2Id)).toBe(true);
    });

    it('should filter by date range', async () => {
      const startDate = new Date('2024-01-15');
      const endDate = new Date('2024-01-15');

      const results = await getAttendanceByKelas(testKelasId, startDate, endDate);

      expect(results).toHaveLength(2);
      expect(results.every(r => {
        const recordDate = r.tanggal;
        return recordDate >= startDate && recordDate <= endDate;
      })).toBe(true);
    });

    it('should reject query for non-existent kelas', async () => {
      await expect(getAttendanceByKelas(99999)).rejects.toThrow(/kelas not found/i);
    });
  });

  describe('getTodayAttendanceByStudent', () => {
    it('should return today attendance record if exists', async () => {
      const today = new Date();
      const todayString = today.toISOString().split('T')[0];

      // Create today's attendance record
      await db.insert(absensiTable)
        .values({
          siswa_id: testSiswaId,
          tanggal: todayString,
          status: 'hadir',
          waktu_masuk: new Date()
        })
        .execute();

      const result = await getTodayAttendanceByStudent(testSiswaId);

      expect(result).not.toBeNull();
      expect(result!.siswa_id).toEqual(testSiswaId);
      expect(result!.status).toEqual('hadir');
    });

    it('should return null if no attendance record for today', async () => {
      const result = await getTodayAttendanceByStudent(testSiswaId);
      expect(result).toBeNull();
    });
  });

  describe('getAttendanceReport', () => {
    beforeEach(async () => {
      // Create test attendance records
      await db.insert(absensiTable)
        .values([
          {
            siswa_id: testSiswaId,
            tanggal: '2024-01-15',
            status: 'hadir',
            waktu_masuk: new Date('2024-01-15T08:00:00Z')
          },
          {
            siswa_id: testSiswa2Id,
            tanggal: '2024-01-15',
            status: 'izin',
            catatan: 'Sakit'
          },
          {
            siswa_id: testSiswaId,
            tanggal: '2024-01-20',
            status: 'alpha'
          }
        ])
        .execute();
    });

    it('should return comprehensive attendance report', async () => {
      const input: AttendanceReportInput = {
        tanggal_mulai: new Date('2024-01-01'),
        tanggal_selesai: new Date('2024-01-31')
      };

      const results = await getAttendanceReport(input);

      expect(results).toHaveLength(3);
      expect(results[0]).toHaveProperty('siswa_nama');
      expect(results[0]).toHaveProperty('siswa_nis');
      expect(results[0]).toHaveProperty('kelas_nama');
      expect(results[0]).toHaveProperty('status');
      expect(results[0].tanggal).toBeInstanceOf(Date);
    });

    it('should filter by kelas_id', async () => {
      const input: AttendanceReportInput = {
        kelas_id: testKelasId,
        tanggal_mulai: new Date('2024-01-01'),
        tanggal_selesai: new Date('2024-01-31')
      };

      const results = await getAttendanceReport(input);

      expect(results).toHaveLength(3);
      expect(results.every(r => r.kelas_id === testKelasId)).toBe(true);
    });

    it('should filter by siswa_id', async () => {
      const input: AttendanceReportInput = {
        siswa_id: testSiswaId,
        tanggal_mulai: new Date('2024-01-01'),
        tanggal_selesai: new Date('2024-01-31')
      };

      const results = await getAttendanceReport(input);

      expect(results).toHaveLength(2);
      expect(results.every(r => r.siswa_id === testSiswaId)).toBe(true);
    });

    it('should filter by date range', async () => {
      const input: AttendanceReportInput = {
        tanggal_mulai: new Date('2024-01-15'),
        tanggal_selesai: new Date('2024-01-15')
      };

      const results = await getAttendanceReport(input);

      expect(results).toHaveLength(2);
      expect(results.every(r => {
        const recordDate = r.tanggal;
        return recordDate >= input.tanggal_mulai && recordDate <= input.tanggal_selesai;
      })).toBe(true);
    });
  });

  describe('exportAttendanceReport', () => {
    beforeEach(async () => {
      // Create test attendance record
      await db.insert(absensiTable)
        .values({
          siswa_id: testSiswaId,
          tanggal: '2024-01-15',
          status: 'hadir'
        })
        .execute();
    });

    it('should export attendance report successfully', async () => {
      const input: AttendanceReportInput = {
        tanggal_mulai: new Date('2024-01-01'),
        tanggal_selesai: new Date('2024-01-31'),
        export_format: 'pdf'
      };

      const result = await exportAttendanceReport(input);

      expect(result.success).toBe(true);
      expect(result.downloadUrl).toBeDefined();
      expect(result.message).toContain('exported successfully');
      expect(result.message).toContain('PDF');
    });

    it('should handle excel export format', async () => {
      const input: AttendanceReportInput = {
        tanggal_mulai: new Date('2024-01-01'),
        tanggal_selesai: new Date('2024-01-31'),
        export_format: 'excel'
      };

      const result = await exportAttendanceReport(input);

      expect(result.success).toBe(true);
      expect(result.downloadUrl).toContain('.excel');
    });

    it('should default to pdf if no format specified', async () => {
      const input: AttendanceReportInput = {
        tanggal_mulai: new Date('2024-01-01'),
        tanggal_selesai: new Date('2024-01-31')
      };

      const result = await exportAttendanceReport(input);

      expect(result.success).toBe(true);
      expect(result.downloadUrl).toContain('.pdf');
    });

    it('should handle no data scenario', async () => {
      const input: AttendanceReportInput = {
        tanggal_mulai: new Date('2024-02-01'),
        tanggal_selesai: new Date('2024-02-28')
      };

      const result = await exportAttendanceReport(input);

      expect(result.success).toBe(false);
      expect(result.message).toContain('No attendance data found');
    });
  });
});