import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  loginInputSchema,
  createUserInputSchema,
  updateUserInputSchema,
  createKelasInputSchema,
  updateKelasInputSchema,
  createGuruInputSchema,
  updateGuruInputSchema,
  createSiswaInputSchema,
  updateSiswaInputSchema,
  clockInInputSchema,
  clockOutInputSchema,
  recordAttendanceInputSchema,
  createIzinSakitInputSchema,
  verifyIzinSakitInputSchema,
  createGuruKelasAksesInputSchema,
  attendanceReportInputSchema
} from './schema';

// Import handlers
import { login, logout, verifyToken } from './handlers/auth';
import { createUser, getUsers, getUserById, updateUser, deleteUser } from './handlers/user_management';
import { createKelas, getKelas, getKelasById, getKelasByGuruId, updateKelas, deleteKelas } from './handlers/kelas_management';
import { 
  createGuru, 
  getGuru, 
  getGuruById, 
  getGuruByUserId, 
  updateGuru, 
  deleteGuru, 
  assignGuruToKelas, 
  removeGuruFromKelas 
} from './handlers/guru_management';
import { 
  createSiswa, 
  getSiswa, 
  getSiswaById, 
  getSiswaByUserId, 
  getSiswaByKelasId, 
  updateSiswa, 
  deleteSiswa 
} from './handlers/siswa_management';
import {
  clockIn,
  clockOut,
  recordAttendance,
  getAttendanceByStudent,
  getAttendanceByKelas,
  getTodayAttendanceByStudent,
  getAttendanceReport,
  exportAttendanceReport
} from './handlers/attendance';
import {
  createIzinSakitRequest,
  getIzinSakitRequests,
  getIzinSakitByStudent,
  getPendingIzinSakitRequests,
  verifyIzinSakitRequest,
  getIzinSakitById
} from './handlers/izin_sakit';
import {
  getStudentDashboard,
  getTeacherDashboard,
  getAdminDashboard
} from './handlers/dashboard';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  auth: router({
    login: publicProcedure
      .input(loginInputSchema)
      .mutation(({ input }) => login(input)),
    
    logout: publicProcedure
      .mutation(() => logout()),
    
    verifyToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(({ input }) => verifyToken(input.token)),
  }),

  // User management routes (Admin only)
  users: router({
    create: publicProcedure
      .input(createUserInputSchema)
      .mutation(({ input }) => createUser(input)),
    
    getAll: publicProcedure
      .query(() => getUsers()),
    
    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getUserById(input.id)),
    
    update: publicProcedure
      .input(updateUserInputSchema)
      .mutation(({ input }) => updateUser(input)),
    
    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => deleteUser(input.id)),
  }),

  // Class management routes
  kelas: router({
    create: publicProcedure
      .input(createKelasInputSchema)
      .mutation(({ input }) => createKelas(input)),
    
    getAll: publicProcedure
      .query(() => getKelas()),
    
    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getKelasById(input.id)),
    
    getByGuruId: publicProcedure
      .input(z.object({ guruId: z.number() }))
      .query(({ input }) => getKelasByGuruId(input.guruId)),
    
    update: publicProcedure
      .input(updateKelasInputSchema)
      .mutation(({ input }) => updateKelas(input)),
    
    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => deleteKelas(input.id)),
  }),

  // Teacher management routes
  guru: router({
    create: publicProcedure
      .input(createGuruInputSchema)
      .mutation(({ input }) => createGuru(input)),
    
    getAll: publicProcedure
      .query(() => getGuru()),
    
    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getGuruById(input.id)),
    
    getByUserId: publicProcedure
      .input(z.object({ userId: z.number() }))
      .query(({ input }) => getGuruByUserId(input.userId)),
    
    update: publicProcedure
      .input(updateGuruInputSchema)
      .mutation(({ input }) => updateGuru(input)),
    
    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => deleteGuru(input.id)),
    
    assignToKelas: publicProcedure
      .input(createGuruKelasAksesInputSchema)
      .mutation(({ input }) => assignGuruToKelas(input)),
    
    removeFromKelas: publicProcedure
      .input(z.object({ guruId: z.number(), kelasId: z.number() }))
      .mutation(({ input }) => removeGuruFromKelas(input.guruId, input.kelasId)),
  }),

  // Student management routes
  siswa: router({
    create: publicProcedure
      .input(createSiswaInputSchema)
      .mutation(({ input }) => createSiswa(input)),
    
    getAll: publicProcedure
      .query(() => getSiswa()),
    
    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getSiswaById(input.id)),
    
    getByUserId: publicProcedure
      .input(z.object({ userId: z.number() }))
      .query(({ input }) => getSiswaByUserId(input.userId)),
    
    getByKelasId: publicProcedure
      .input(z.object({ kelasId: z.number() }))
      .query(({ input }) => getSiswaByKelasId(input.kelasId)),
    
    update: publicProcedure
      .input(updateSiswaInputSchema)
      .mutation(({ input }) => updateSiswa(input)),
    
    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => deleteSiswa(input.id)),
  }),

  // Attendance routes
  attendance: router({
    clockIn: publicProcedure
      .input(clockInInputSchema)
      .mutation(({ input }) => clockIn(input)),
    
    clockOut: publicProcedure
      .input(clockOutInputSchema)
      .mutation(({ input }) => clockOut(input)),
    
    recordAttendance: publicProcedure
      .input(recordAttendanceInputSchema)
      .mutation(({ input }) => recordAttendance(input)),
    
    getByStudent: publicProcedure
      .input(z.object({ 
        siswaId: z.number(),
        startDate: z.coerce.date().optional(),
        endDate: z.coerce.date().optional()
      }))
      .query(({ input }) => getAttendanceByStudent(input.siswaId, input.startDate, input.endDate)),
    
    getByKelas: publicProcedure
      .input(z.object({ 
        kelasId: z.number(),
        startDate: z.coerce.date().optional(),
        endDate: z.coerce.date().optional()
      }))
      .query(({ input }) => getAttendanceByKelas(input.kelasId, input.startDate, input.endDate)),
    
    getTodayByStudent: publicProcedure
      .input(z.object({ siswaId: z.number() }))
      .query(({ input }) => getTodayAttendanceByStudent(input.siswaId)),
    
    getReport: publicProcedure
      .input(attendanceReportInputSchema)
      .query(({ input }) => getAttendanceReport(input)),
    
    exportReport: publicProcedure
      .input(attendanceReportInputSchema)
      .mutation(({ input }) => exportAttendanceReport(input)),
  }),

  // Leave/Sick request routes
  izinSakit: router({
    create: publicProcedure
      .input(createIzinSakitInputSchema)
      .mutation(({ input }) => createIzinSakitRequest(input)),
    
    getAll: publicProcedure
      .query(() => getIzinSakitRequests()),
    
    getByStudent: publicProcedure
      .input(z.object({ siswaId: z.number() }))
      .query(({ input }) => getIzinSakitByStudent(input.siswaId)),
    
    getPending: publicProcedure
      .query(() => getPendingIzinSakitRequests()),
    
    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getIzinSakitById(input.id)),
    
    verify: publicProcedure
      .input(verifyIzinSakitInputSchema)
      .mutation(({ input }) => verifyIzinSakitRequest(input)),
  }),

  // Dashboard routes
  dashboard: router({
    student: publicProcedure
      .input(z.object({ siswaId: z.number() }))
      .query(({ input }) => getStudentDashboard(input.siswaId)),
    
    teacher: publicProcedure
      .input(z.object({ guruId: z.number() }))
      .query(({ input }) => getTeacherDashboard(input.guruId)),
    
    admin: publicProcedure
      .query(() => getAdminDashboard()),
  }),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`🎓 Sekolah Absenku TRPC Server listening at port: ${port}`);
  console.log(`📚 School Attendance Management System Ready!`);
}

start();