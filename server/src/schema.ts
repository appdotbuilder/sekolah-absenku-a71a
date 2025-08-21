import { z } from 'zod';

// Enums
export const userRoleSchema = z.enum(['admin', 'guru', 'siswa']);
export const attendanceStatusSchema = z.enum(['hadir', 'izin', 'sakit', 'alpha']);
export const leaveTypeSchema = z.enum(['izin', 'sakit']);
export const verificationStatusSchema = z.enum(['pending', 'approved', 'rejected']);

export type UserRole = z.infer<typeof userRoleSchema>;
export type AttendanceStatus = z.infer<typeof attendanceStatusSchema>;
export type LeaveType = z.infer<typeof leaveTypeSchema>;
export type VerificationStatus = z.infer<typeof verificationStatusSchema>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  role: userRoleSchema,
  login_identifier: z.string(),
  password: z.string(), // Will be hashed
  nama_lengkap: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Kelas (Class) schema
export const kelasSchema = z.object({
  id: z.number(),
  nama_kelas: z.string(),
  wali_kelas_id: z.number().nullable(), // Foreign key to guru table
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Kelas = z.infer<typeof kelasSchema>;

// Guru (Teacher) schema
export const guruSchema = z.object({
  id: z.number(),
  nama: z.string(),
  nip: z.string(),
  user_id: z.number(), // Foreign key to users table
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Guru = z.infer<typeof guruSchema>;

// Siswa (Student) schema
export const siswaSchema = z.object({
  id: z.number(),
  nama: z.string(),
  nis: z.string(),
  kelas_id: z.number(), // Foreign key to kelas table
  user_id: z.number(), // Foreign key to users table
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Siswa = z.infer<typeof siswaSchema>;

// Absensi (Attendance) schema
export const absensiSchema = z.object({
  id: z.number(),
  siswa_id: z.number(), // Foreign key to siswa table
  tanggal: z.coerce.date(),
  waktu_masuk: z.coerce.date().nullable(), // Timestamp for check-in
  waktu_pulang: z.coerce.date().nullable(), // Timestamp for check-out
  status: attendanceStatusSchema,
  catatan: z.string().nullable(), // Optional notes
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Absensi = z.infer<typeof absensiSchema>;

// IzinSakit (Leave/Sick Request) schema
export const izinSakitSchema = z.object({
  id: z.number(),
  siswa_id: z.number(), // Foreign key to siswa table
  tanggal_mulai: z.coerce.date(),
  tanggal_selesai: z.coerce.date(),
  jenis: leaveTypeSchema,
  alasan: z.string(),
  status_verifikasi: verificationStatusSchema,
  verified_by_user_id: z.number().nullable(), // Foreign key to users table
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type IzinSakit = z.infer<typeof izinSakitSchema>;

// GuruKelasAkses (Teacher Class Access) schema
export const guruKelasAksesSchema = z.object({
  id: z.number(),
  guru_id: z.number(), // Foreign key to guru table
  kelas_id: z.number(), // Foreign key to kelas table
  created_at: z.coerce.date()
});

export type GuruKelasAkses = z.infer<typeof guruKelasAksesSchema>;

// Input schemas for authentication
export const loginInputSchema = z.object({
  login_identifier: z.string().min(1, 'Login identifier is required'),
  password: z.string().min(1, 'Password is required')
});

export type LoginInput = z.infer<typeof loginInputSchema>;

// Input schemas for creating entities
export const createUserInputSchema = z.object({
  role: userRoleSchema,
  login_identifier: z.string().min(1),
  password: z.string().min(6),
  nama_lengkap: z.string().min(1)
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

export const createKelasInputSchema = z.object({
  nama_kelas: z.string().min(1),
  wali_kelas_id: z.number().nullable()
});

export type CreateKelasInput = z.infer<typeof createKelasInputSchema>;

export const createGuruInputSchema = z.object({
  nama: z.string().min(1),
  nip: z.string().min(1),
  password: z.string().min(6) // For creating associated user
});

export type CreateGuruInput = z.infer<typeof createGuruInputSchema>;

export const createSiswaInputSchema = z.object({
  nama: z.string().min(1),
  nis: z.string().min(1),
  kelas_id: z.number(),
  password: z.string().min(6) // For creating associated user
});

export type CreateSiswaInput = z.infer<typeof createSiswaInputSchema>;

// Input schemas for attendance operations
export const clockInInputSchema = z.object({
  siswa_id: z.number(),
  tanggal: z.coerce.date().optional() // Optional, defaults to current date
});

export type ClockInInput = z.infer<typeof clockInInputSchema>;

export const clockOutInputSchema = z.object({
  siswa_id: z.number(),
  tanggal: z.coerce.date().optional() // Optional, defaults to current date
});

export type ClockOutInput = z.infer<typeof clockOutInputSchema>;

export const recordAttendanceInputSchema = z.object({
  siswa_id: z.number(),
  tanggal: z.coerce.date(),
  status: attendanceStatusSchema,
  waktu_masuk: z.coerce.date().nullable().optional(),
  waktu_pulang: z.coerce.date().nullable().optional(),
  catatan: z.string().nullable().optional()
});

export type RecordAttendanceInput = z.infer<typeof recordAttendanceInputSchema>;

// Input schema for leave/sick requests
export const createIzinSakitInputSchema = z.object({
  siswa_id: z.number(),
  tanggal_mulai: z.coerce.date(),
  tanggal_selesai: z.coerce.date(),
  jenis: leaveTypeSchema,
  alasan: z.string().min(1)
});

export type CreateIzinSakitInput = z.infer<typeof createIzinSakitInputSchema>;

export const verifyIzinSakitInputSchema = z.object({
  id: z.number(),
  status_verifikasi: z.enum(['approved', 'rejected']),
  verified_by_user_id: z.number()
});

export type VerifyIzinSakitInput = z.infer<typeof verifyIzinSakitInputSchema>;

// Input schema for teacher class access
export const createGuruKelasAksesInputSchema = z.object({
  guru_id: z.number(),
  kelas_id: z.number()
});

export type CreateGuruKelasAksesInput = z.infer<typeof createGuruKelasAksesInputSchema>;

// Report input schemas
export const attendanceReportInputSchema = z.object({
  kelas_id: z.number().optional(),
  siswa_id: z.number().optional(),
  tanggal_mulai: z.coerce.date(),
  tanggal_selesai: z.coerce.date(),
  export_format: z.enum(['pdf', 'excel']).optional()
});

export type AttendanceReportInput = z.infer<typeof attendanceReportInputSchema>;

// Update input schemas
export const updateUserInputSchema = z.object({
  id: z.number(),
  role: userRoleSchema.optional(),
  login_identifier: z.string().optional(),
  nama_lengkap: z.string().optional()
});

export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;

export const updateKelasInputSchema = z.object({
  id: z.number(),
  nama_kelas: z.string().optional(),
  wali_kelas_id: z.number().nullable().optional()
});

export type UpdateKelasInput = z.infer<typeof updateKelasInputSchema>;

export const updateGuruInputSchema = z.object({
  id: z.number(),
  nama: z.string().optional(),
  nip: z.string().optional()
});

export type UpdateGuruInput = z.infer<typeof updateGuruInputSchema>;

export const updateSiswaInputSchema = z.object({
  id: z.number(),
  nama: z.string().optional(),
  nis: z.string().optional(),
  kelas_id: z.number().optional()
});

export type UpdateSiswaInput = z.infer<typeof updateSiswaInputSchema>;

// Authentication response schema
export const authResponseSchema = z.object({
  success: z.boolean(),
  user: userSchema.optional(),
  token: z.string().optional(),
  message: z.string().optional()
});

export type AuthResponse = z.infer<typeof authResponseSchema>;