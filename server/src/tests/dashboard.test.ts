import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  usersTable, 
  siswaTable, 
  guruTable, 
  kelasTable, 
  absensiTable, 
  izinSakitTable, 
  guruKelasAksesTable 
} from '../db/schema';
import { getStudentDashboard, getTeacherDashboard, getAdminDashboard } from '../handlers/dashboard';

describe('Dashboard Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('getStudentDashboard', () => {
    it('should return student dashboard data with today attendance', async () => {
      // Create test data
      const [user] = await db.insert(usersTable).values({
        role: 'siswa',
        login_identifier: '12345',
        password: 'hashedpass',
        nama_lengkap: 'Test Student'
      }).returning().execute();

      const [kelas] = await db.insert(kelasTable).values({
        nama_kelas: '10A',
        wali_kelas_id: null
      }).returning().execute();

      const [siswa] = await db.insert(siswaTable).values({
        nama: 'Test Student',
        nis: '12345',
        kelas_id: kelas.id,
        user_id: user.id
      }).returning().execute();

      // Create today's attendance
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      await db.insert(absensiTable).values({
        siswa_id: siswa.id,
        tanggal: today.toISOString().split('T')[0], // Format as date string
        status: 'hadir',
        waktu_masuk: new Date(),
        catatan: null
      }).execute();

      // Create weekly attendance data
      const weekAgo = new Date(today);
      weekAgo.setDate(today.getDate() - 2);

      await db.insert(absensiTable).values([
        {
          siswa_id: siswa.id,
          tanggal: weekAgo.toISOString().split('T')[0], // Format as date string
          status: 'alpha',
          catatan: null
        }
      ]).execute();

      // Create pending leave request
      await db.insert(izinSakitTable).values({
        siswa_id: siswa.id,
        tanggal_mulai: today.toISOString().split('T')[0],
        tanggal_selesai: today.toISOString().split('T')[0],
        jenis: 'izin',
        alasan: 'Family event',
        status_verifikasi: 'pending'
      }).execute();

      const result = await getStudentDashboard(siswa.id);

      // Verify structure
      expect(result).toHaveProperty('todayAttendance');
      expect(result).toHaveProperty('weeklyStats');
      expect(result).toHaveProperty('monthlyStats');
      expect(result).toHaveProperty('pendingRequests');

      // Verify today's attendance
      expect(result.todayAttendance).not.toBeNull();
      expect(result.todayAttendance.status).toBe('hadir');

      // Verify weekly stats
      expect(result.weeklyStats.present).toBe(1);
      expect(result.weeklyStats.absent).toBe(1);

      // Verify pending requests
      expect(result.pendingRequests).toHaveLength(1);
      expect(result.pendingRequests[0].jenis).toBe('izin');
    });

    it('should return null for today attendance when no record exists', async () => {
      // Create minimal test data without attendance
      const [user] = await db.insert(usersTable).values({
        role: 'siswa',
        login_identifier: '12345',
        password: 'hashedpass',
        nama_lengkap: 'Test Student'
      }).returning().execute();

      const [kelas] = await db.insert(kelasTable).values({
        nama_kelas: '10A',
        wali_kelas_id: null
      }).returning().execute();

      const [siswa] = await db.insert(siswaTable).values({
        nama: 'Test Student',
        nis: '12345',
        kelas_id: kelas.id,
        user_id: user.id
      }).returning().execute();

      const result = await getStudentDashboard(siswa.id);

      expect(result.todayAttendance).toBeNull();
      expect(result.weeklyStats.present).toBe(0);
      expect(result.monthlyStats.present).toBe(0);
      expect(result.pendingRequests).toHaveLength(0);
    });
  });

  describe('getTeacherDashboard', () => {
    it('should return teacher dashboard with assigned classes', async () => {
      // Create test teacher
      const [teacherUser] = await db.insert(usersTable).values({
        role: 'guru',
        login_identifier: 'teacher1',
        password: 'hashedpass',
        nama_lengkap: 'Test Teacher'
      }).returning().execute();

      const [guru] = await db.insert(guruTable).values({
        nama: 'Test Teacher',
        nip: 'teacher1',
        user_id: teacherUser.id
      }).returning().execute();

      // Create class
      const [kelas] = await db.insert(kelasTable).values({
        nama_kelas: '10A',
        wali_kelas_id: guru.id
      }).returning().execute();

      // Give teacher access to class
      await db.insert(guruKelasAksesTable).values({
        guru_id: guru.id,
        kelas_id: kelas.id
      }).execute();

      // Create student in the class
      const [studentUser] = await db.insert(usersTable).values({
        role: 'siswa',
        login_identifier: '12345',
        password: 'hashedpass',
        nama_lengkap: 'Test Student'
      }).returning().execute();

      const [siswa] = await db.insert(siswaTable).values({
        nama: 'Test Student',
        nis: '12345',
        kelas_id: kelas.id,
        user_id: studentUser.id
      }).returning().execute();

      // Create today's attendance
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      await db.insert(absensiTable).values({
        siswa_id: siswa.id,
        tanggal: today.toISOString().split('T')[0],
        status: 'hadir',
        waktu_masuk: new Date()
      }).execute();

      // Create pending leave request
      const requestDate = new Date().toISOString().split('T')[0];
      await db.insert(izinSakitTable).values({
        siswa_id: siswa.id,
        tanggal_mulai: requestDate,
        tanggal_selesai: requestDate,
        jenis: 'sakit',
        alasan: 'Flu',
        status_verifikasi: 'pending'
      }).execute();

      const result = await getTeacherDashboard(guru.id);

      // Verify structure
      expect(result).toHaveProperty('assignedClasses');
      expect(result).toHaveProperty('todayAttendanceSummary');
      expect(result).toHaveProperty('pendingRequests');
      expect(result).toHaveProperty('recentActivity');

      // Verify assigned classes
      expect(result.assignedClasses).toHaveLength(1);
      expect(result.assignedClasses[0].nama_kelas).toBe('10A');
      expect(result.assignedClasses[0].student_count).toBe(1);

      // Verify pending requests
      expect(result.pendingRequests).toHaveLength(1);
      expect(result.pendingRequests[0].jenis).toBe('sakit');
      expect(result.pendingRequests[0].siswa_nama).toBe('Test Student');

      // Verify recent activity
      expect(result.recentActivity).toHaveLength(1);
      expect(result.recentActivity[0].status).toBe('hadir');
    });

    it('should return empty data when teacher has no assigned classes', async () => {
      // Create teacher without class assignments
      const [teacherUser] = await db.insert(usersTable).values({
        role: 'guru',
        login_identifier: 'teacher1',
        password: 'hashedpass',
        nama_lengkap: 'Test Teacher'
      }).returning().execute();

      const [guru] = await db.insert(guruTable).values({
        nama: 'Test Teacher',
        nip: 'teacher1',
        user_id: teacherUser.id
      }).returning().execute();

      const result = await getTeacherDashboard(guru.id);

      expect(result.assignedClasses).toHaveLength(0);
      expect(result.todayAttendanceSummary).toHaveLength(0);
      expect(result.pendingRequests).toHaveLength(0);
      expect(result.recentActivity).toHaveLength(0);
    });
  });

  describe('getAdminDashboard', () => {
    it('should return complete admin dashboard data', async () => {
      // Create test data - teacher
      const [teacherUser] = await db.insert(usersTable).values({
        role: 'guru',
        login_identifier: 'teacher1',
        password: 'hashedpass',
        nama_lengkap: 'Test Teacher'
      }).returning().execute();

      const [guru] = await db.insert(guruTable).values({
        nama: 'Test Teacher',
        nip: 'teacher1',
        user_id: teacherUser.id
      }).returning().execute();

      // Create class
      const [kelas] = await db.insert(kelasTable).values({
        nama_kelas: '10A',
        wali_kelas_id: guru.id
      }).returning().execute();

      // Create students
      const [studentUser1] = await db.insert(usersTable).values({
        role: 'siswa',
        login_identifier: '12345',
        password: 'hashedpass',
        nama_lengkap: 'Student One'
      }).returning().execute();

      const [studentUser2] = await db.insert(usersTable).values({
        role: 'siswa',
        login_identifier: '12346',
        password: 'hashedpass',
        nama_lengkap: 'Student Two'
      }).returning().execute();

      const [siswa1] = await db.insert(siswaTable).values({
        nama: 'Student One',
        nis: '12345',
        kelas_id: kelas.id,
        user_id: studentUser1.id
      }).returning().execute();

      const [siswa2] = await db.insert(siswaTable).values({
        nama: 'Student Two',
        nis: '12346',
        kelas_id: kelas.id,
        user_id: studentUser2.id
      }).returning().execute();

      // Create today's attendance
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      await db.insert(absensiTable).values([
        {
          siswa_id: siswa1.id,
          tanggal: today.toISOString().split('T')[0],
          status: 'hadir',
          waktu_masuk: new Date()
        },
        {
          siswa_id: siswa2.id,
          tanggal: today.toISOString().split('T')[0],
          status: 'alpha'
        }
      ]).execute();

      // Create pending leave request
      const leaveDate = new Date().toISOString().split('T')[0];
      await db.insert(izinSakitTable).values({
        siswa_id: siswa1.id,
        tanggal_mulai: leaveDate,
        tanggal_selesai: leaveDate,
        jenis: 'izin',
        alasan: 'Personal',
        status_verifikasi: 'pending'
      }).execute();

      const result = await getAdminDashboard();

      // Verify structure
      expect(result).toHaveProperty('totalStudents');
      expect(result).toHaveProperty('totalTeachers');
      expect(result).toHaveProperty('totalClasses');
      expect(result).toHaveProperty('todayAttendanceOverview');
      expect(result).toHaveProperty('pendingRequests');
      expect(result).toHaveProperty('recentActivity');

      // Verify counts
      expect(result.totalStudents).toBe(2);
      expect(result.totalTeachers).toBe(1);
      expect(result.totalClasses).toBe(1);

      // Verify attendance overview
      expect(result.todayAttendanceOverview.present).toBe(1);
      expect(result.todayAttendanceOverview.absent).toBe(1);

      // Verify pending requests
      expect(result.pendingRequests).toHaveLength(1);
      expect(result.pendingRequests[0].jenis).toBe('izin');

      // Verify recent activity
      expect(result.recentActivity).toHaveLength(2);
    });

    it('should return zero counts when no data exists', async () => {
      const result = await getAdminDashboard();

      expect(result.totalStudents).toBe(0);
      expect(result.totalTeachers).toBe(0);
      expect(result.totalClasses).toBe(0);
      expect(result.todayAttendanceOverview.present).toBe(0);
      expect(result.todayAttendanceOverview.absent).toBe(0);
      expect(result.pendingRequests).toHaveLength(0);
      expect(result.recentActivity).toHaveLength(0);
    });
  });

  describe('Edge cases and error handling', () => {
    it('should handle invalid student ID gracefully', async () => {
      const result = await getStudentDashboard(999999);

      expect(result.todayAttendance).toBeNull();
      expect(result.weeklyStats.present).toBe(0);
      expect(result.pendingRequests).toHaveLength(0);
    });

    it('should handle invalid teacher ID gracefully', async () => {
      const result = await getTeacherDashboard(999999);

      expect(result.assignedClasses).toHaveLength(0);
      expect(result.todayAttendanceSummary).toHaveLength(0);
      expect(result.pendingRequests).toHaveLength(0);
      expect(result.recentActivity).toHaveLength(0);
    });

    it('should handle multiple attendance statuses in weekly stats', async () => {
      // Create test student
      const [user] = await db.insert(usersTable).values({
        role: 'siswa',
        login_identifier: '12345',
        password: 'hashedpass',
        nama_lengkap: 'Test Student'
      }).returning().execute();

      const [kelas] = await db.insert(kelasTable).values({
        nama_kelas: '10A',
        wali_kelas_id: null
      }).returning().execute();

      const [siswa] = await db.insert(siswaTable).values({
        nama: 'Test Student',
        nis: '12345',
        kelas_id: kelas.id,
        user_id: user.id
      }).returning().execute();

      // Create varied attendance records within the week
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(today.getDate() - 1);
      const dayBefore = new Date(today);
      dayBefore.setDate(today.getDate() - 2);

      await db.insert(absensiTable).values([
        {
          siswa_id: siswa.id,
          tanggal: today.toISOString().split('T')[0],
          status: 'hadir'
        },
        {
          siswa_id: siswa.id,
          tanggal: yesterday.toISOString().split('T')[0],
          status: 'izin'
        },
        {
          siswa_id: siswa.id,
          tanggal: dayBefore.toISOString().split('T')[0],
          status: 'sakit'
        }
      ]).execute();

      const result = await getStudentDashboard(siswa.id);

      expect(result.weeklyStats.present).toBe(1);
      expect(result.weeklyStats.leave).toBe(1);
      expect(result.weeklyStats.sick).toBe(1);
      expect(result.weeklyStats.absent).toBe(0);
    });
  });
});