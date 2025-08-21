import { db } from '../db';
import { 
  siswaTable, 
  guruTable, 
  kelasTable, 
  absensiTable, 
  izinSakitTable, 
  guruKelasAksesTable,
  usersTable
} from '../db/schema';
import { eq, and, gte, lte, count, desc, sql, inArray } from 'drizzle-orm';

// Helper function to get date ranges
const getDateRanges = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay()); // Start of current week (Sunday)
  
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  
  return { today, tomorrow, weekStart, monthStart };
};

// Helper function to format date for PostgreSQL date column
const formatDateForDB = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

export async function getStudentDashboard(siswaId: number): Promise<{
  todayAttendance: any;
  weeklyStats: any;
  monthlyStats: any;
  pendingRequests: any[];
}> {
  try {
    const { today, tomorrow, weekStart, monthStart } = getDateRanges();

    // Get today's attendance
    const todayAttendanceResult = await db.select()
      .from(absensiTable)
      .where(and(
        eq(absensiTable.siswa_id, siswaId),
        eq(absensiTable.tanggal, formatDateForDB(today))
      ))
      .execute();

    const todayAttendance = todayAttendanceResult[0] || null;

    // Get weekly stats
    const weeklyStatsResult = await db.select({
      status: absensiTable.status,
      count: count(absensiTable.id)
    })
      .from(absensiTable)
      .where(and(
        eq(absensiTable.siswa_id, siswaId),
        gte(absensiTable.tanggal, formatDateForDB(weekStart)),
        lte(absensiTable.tanggal, formatDateForDB(today))
      ))
      .groupBy(absensiTable.status)
      .execute();

    const weeklyStats = {
      present: 0,
      absent: 0,
      leave: 0,
      sick: 0
    };

    weeklyStatsResult.forEach(stat => {
      switch (stat.status) {
        case 'hadir':
          weeklyStats.present = stat.count;
          break;
        case 'alpha':
          weeklyStats.absent = stat.count;
          break;
        case 'izin':
          weeklyStats.leave = stat.count;
          break;
        case 'sakit':
          weeklyStats.sick = stat.count;
          break;
      }
    });

    // Get monthly stats
    const monthlyStatsResult = await db.select({
      status: absensiTable.status,
      count: count(absensiTable.id)
    })
      .from(absensiTable)
      .where(and(
        eq(absensiTable.siswa_id, siswaId),
        gte(absensiTable.tanggal, formatDateForDB(monthStart)),
        lte(absensiTable.tanggal, formatDateForDB(today))
      ))
      .groupBy(absensiTable.status)
      .execute();

    const monthlyStats = {
      present: 0,
      absent: 0,
      leave: 0,
      sick: 0
    };

    monthlyStatsResult.forEach(stat => {
      switch (stat.status) {
        case 'hadir':
          monthlyStats.present = stat.count;
          break;
        case 'alpha':
          monthlyStats.absent = stat.count;
          break;
        case 'izin':
          monthlyStats.leave = stat.count;
          break;
        case 'sakit':
          monthlyStats.sick = stat.count;
          break;
      }
    });

    // Get pending leave requests
    const pendingRequests = await db.select()
      .from(izinSakitTable)
      .where(and(
        eq(izinSakitTable.siswa_id, siswaId),
        eq(izinSakitTable.status_verifikasi, 'pending')
      ))
      .orderBy(desc(izinSakitTable.created_at))
      .execute();

    return {
      todayAttendance,
      weeklyStats,
      monthlyStats,
      pendingRequests
    };
  } catch (error) {
    console.error('Student dashboard query failed:', error);
    throw error;
  }
}

export async function getTeacherDashboard(guruId: number): Promise<{
  assignedClasses: any[];
  todayAttendanceSummary: any[];
  pendingRequests: any[];
  recentActivity: any[];
}> {
  try {
    const { today, tomorrow } = getDateRanges();

    // Get assigned classes
    const assignedClassesResult = await db.select({
      id: kelasTable.id,
      nama_kelas: kelasTable.nama_kelas,
      student_count: count(siswaTable.id)
    })
      .from(guruKelasAksesTable)
      .innerJoin(kelasTable, eq(guruKelasAksesTable.kelas_id, kelasTable.id))
      .leftJoin(siswaTable, eq(siswaTable.kelas_id, kelasTable.id))
      .where(eq(guruKelasAksesTable.guru_id, guruId))
      .groupBy(kelasTable.id, kelasTable.nama_kelas)
      .execute();

    const assignedClasses = assignedClassesResult.map(kelas => ({
      ...kelas,
      student_count: kelas.student_count
    }));

    // Get today's attendance summary for assigned classes
    const classIds = assignedClasses.map(kelas => kelas.id);
    let todayAttendanceSummary: any[] = [];

    if (classIds.length > 0) {
      const todayAttendanceResult = await db.select({
        kelas_id: siswaTable.kelas_id,
        kelas_nama: kelasTable.nama_kelas,
        status: absensiTable.status,
        count: count(absensiTable.id)
      })
        .from(siswaTable)
        .innerJoin(kelasTable, eq(siswaTable.kelas_id, kelasTable.id))
        .leftJoin(absensiTable, and(
          eq(absensiTable.siswa_id, siswaTable.id),
          eq(absensiTable.tanggal, formatDateForDB(today))
        ))
        .where(inArray(siswaTable.kelas_id, classIds))
        .groupBy(siswaTable.kelas_id, kelasTable.nama_kelas, absensiTable.status)
        .execute();

      // Group by class and aggregate status counts
      const classAttendanceMap = new Map();
      
      todayAttendanceResult.forEach(record => {
        const classKey = record.kelas_id;
        if (!classAttendanceMap.has(classKey)) {
          classAttendanceMap.set(classKey, {
            kelas_id: record.kelas_id,
            kelas_nama: record.kelas_nama,
            present: 0,
            absent: 0,
            leave: 0,
            sick: 0,
            not_recorded: 0
          });
        }
        
        const classData = classAttendanceMap.get(classKey);
        switch (record.status) {
          case 'hadir':
            classData.present = record.count;
            break;
          case 'alpha':
            classData.absent = record.count;
            break;
          case 'izin':
            classData.leave = record.count;
            break;
          case 'sakit':
            classData.sick = record.count;
            break;
          case null:
            classData.not_recorded = record.count;
            break;
        }
      });

      todayAttendanceSummary = Array.from(classAttendanceMap.values());
    }

    // Get pending leave requests for students in assigned classes
    let pendingRequests: any[] = [];
    
    if (classIds.length > 0) {
      pendingRequests = await db.select({
        id: izinSakitTable.id,
        siswa_nama: siswaTable.nama,
        kelas_nama: kelasTable.nama_kelas,
        jenis: izinSakitTable.jenis,
        tanggal_mulai: izinSakitTable.tanggal_mulai,
        tanggal_selesai: izinSakitTable.tanggal_selesai,
        alasan: izinSakitTable.alasan,
        created_at: izinSakitTable.created_at
      })
        .from(izinSakitTable)
        .innerJoin(siswaTable, eq(izinSakitTable.siswa_id, siswaTable.id))
        .innerJoin(kelasTable, eq(siswaTable.kelas_id, kelasTable.id))
        .where(and(
          inArray(siswaTable.kelas_id, classIds),
          eq(izinSakitTable.status_verifikasi, 'pending')
        ))
        .orderBy(desc(izinSakitTable.created_at))
        .execute();
    }

    // Get recent attendance activities for assigned classes
    let recentActivity: any[] = [];
    
    if (classIds.length > 0) {
      recentActivity = await db.select({
        siswa_nama: siswaTable.nama,
        kelas_nama: kelasTable.nama_kelas,
        tanggal: absensiTable.tanggal,
        status: absensiTable.status,
        waktu_masuk: absensiTable.waktu_masuk,
        waktu_pulang: absensiTable.waktu_pulang,
        created_at: absensiTable.created_at
      })
        .from(absensiTable)
        .innerJoin(siswaTable, eq(absensiTable.siswa_id, siswaTable.id))
        .innerJoin(kelasTable, eq(siswaTable.kelas_id, kelasTable.id))
        .where(inArray(siswaTable.kelas_id, classIds))
        .orderBy(desc(absensiTable.created_at))
        .limit(10)
        .execute();
    }

    return {
      assignedClasses,
      todayAttendanceSummary,
      pendingRequests,
      recentActivity
    };
  } catch (error) {
    console.error('Teacher dashboard query failed:', error);
    throw error;
  }
}

export async function getAdminDashboard(): Promise<{
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;
  todayAttendanceOverview: any;
  pendingRequests: any[];
  recentActivity: any[];
}> {
  try {
    const { today, tomorrow } = getDateRanges();

    // Get total counts
    const [totalStudentsResult] = await db.select({ count: count(siswaTable.id) })
      .from(siswaTable)
      .execute();

    const [totalTeachersResult] = await db.select({ count: count(guruTable.id) })
      .from(guruTable)
      .execute();

    const [totalClassesResult] = await db.select({ count: count(kelasTable.id) })
      .from(kelasTable)
      .execute();

    // Get today's attendance overview
    const todayAttendanceResult = await db.select({
      status: absensiTable.status,
      count: count(absensiTable.id)
    })
      .from(absensiTable)
      .where(eq(absensiTable.tanggal, formatDateForDB(today)))
      .groupBy(absensiTable.status)
      .execute();

    const todayAttendanceOverview = {
      present: 0,
      absent: 0,
      leave: 0,
      sick: 0
    };

    todayAttendanceResult.forEach(stat => {
      switch (stat.status) {
        case 'hadir':
          todayAttendanceOverview.present = stat.count;
          break;
        case 'alpha':
          todayAttendanceOverview.absent = stat.count;
          break;
        case 'izin':
          todayAttendanceOverview.leave = stat.count;
          break;
        case 'sakit':
          todayAttendanceOverview.sick = stat.count;
          break;
      }
    });

    // Get all pending leave requests
    const pendingRequests = await db.select({
      id: izinSakitTable.id,
      siswa_nama: siswaTable.nama,
      kelas_nama: kelasTable.nama_kelas,
      jenis: izinSakitTable.jenis,
      tanggal_mulai: izinSakitTable.tanggal_mulai,
      tanggal_selesai: izinSakitTable.tanggal_selesai,
      alasan: izinSakitTable.alasan,
      created_at: izinSakitTable.created_at
    })
      .from(izinSakitTable)
      .innerJoin(siswaTable, eq(izinSakitTable.siswa_id, siswaTable.id))
      .innerJoin(kelasTable, eq(siswaTable.kelas_id, kelasTable.id))
      .where(eq(izinSakitTable.status_verifikasi, 'pending'))
      .orderBy(desc(izinSakitTable.created_at))
      .execute();

    // Get recent system activities
    const recentActivity = await db.select({
      siswa_nama: siswaTable.nama,
      kelas_nama: kelasTable.nama_kelas,
      tanggal: absensiTable.tanggal,
      status: absensiTable.status,
      waktu_masuk: absensiTable.waktu_masuk,
      waktu_pulang: absensiTable.waktu_pulang,
      created_at: absensiTable.created_at
    })
      .from(absensiTable)
      .innerJoin(siswaTable, eq(absensiTable.siswa_id, siswaTable.id))
      .innerJoin(kelasTable, eq(siswaTable.kelas_id, kelasTable.id))
      .orderBy(desc(absensiTable.created_at))
      .limit(15)
      .execute();

    return {
      totalStudents: totalStudentsResult.count,
      totalTeachers: totalTeachersResult.count,
      totalClasses: totalClassesResult.count,
      todayAttendanceOverview,
      pendingRequests,
      recentActivity
    };
  } catch (error) {
    console.error('Admin dashboard query failed:', error);
    throw error;
  }
}