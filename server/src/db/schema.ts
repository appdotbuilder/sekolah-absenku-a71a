import { 
  serial, 
  text, 
  pgTable, 
  timestamp, 
  integer,
  pgEnum,
  date
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Define enums
export const userRoleEnum = pgEnum('user_role', ['admin', 'guru', 'siswa']);
export const attendanceStatusEnum = pgEnum('attendance_status', ['hadir', 'izin', 'sakit', 'alpha']);
export const leaveTypeEnum = pgEnum('leave_type', ['izin', 'sakit']);
export const verificationStatusEnum = pgEnum('verification_status', ['pending', 'approved', 'rejected']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  role: userRoleEnum('role').notNull(),
  login_identifier: text('login_identifier').notNull().unique(), // username/NIP/NIS
  password: text('password').notNull(), // hashed password
  nama_lengkap: text('nama_lengkap').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Kelas (Classes) table
export const kelasTable = pgTable('kelas', {
  id: serial('id').primaryKey(),
  nama_kelas: text('nama_kelas').notNull(), // e.g., '10A', '11B'
  wali_kelas_id: integer('wali_kelas_id'), // Foreign key to guru table
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Guru (Teachers) table
export const guruTable = pgTable('guru', {
  id: serial('id').primaryKey(),
  nama: text('nama').notNull(),
  nip: text('nip').notNull().unique(),
  user_id: integer('user_id').notNull(), // Foreign key to users table
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Siswa (Students) table
export const siswaTable = pgTable('siswa', {
  id: serial('id').primaryKey(),
  nama: text('nama').notNull(),
  nis: text('nis').notNull().unique(),
  kelas_id: integer('kelas_id').notNull(), // Foreign key to kelas table
  user_id: integer('user_id').notNull(), // Foreign key to users table
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Absensi (Attendance) table
export const absensiTable = pgTable('absensi', {
  id: serial('id').primaryKey(),
  siswa_id: integer('siswa_id').notNull(), // Foreign key to siswa table
  tanggal: date('tanggal').notNull(), // Date only, not timestamp
  waktu_masuk: timestamp('waktu_masuk'), // Timestamp for check-in
  waktu_pulang: timestamp('waktu_pulang'), // Timestamp for check-out
  status: attendanceStatusEnum('status').notNull(),
  catatan: text('catatan'), // Optional notes
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// IzinSakit (Leave/Sick Requests) table
export const izinSakitTable = pgTable('izin_sakit', {
  id: serial('id').primaryKey(),
  siswa_id: integer('siswa_id').notNull(), // Foreign key to siswa table
  tanggal_mulai: date('tanggal_mulai').notNull(),
  tanggal_selesai: date('tanggal_selesai').notNull(),
  jenis: leaveTypeEnum('jenis').notNull(),
  alasan: text('alasan').notNull(),
  status_verifikasi: verificationStatusEnum('status_verifikasi').default('pending').notNull(),
  verified_by_user_id: integer('verified_by_user_id'), // Foreign key to users table
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// GuruKelasAkses (Teacher Class Access) table
export const guruKelasAksesTable = pgTable('guru_kelas_akses', {
  id: serial('id').primaryKey(),
  guru_id: integer('guru_id').notNull(), // Foreign key to guru table
  kelas_id: integer('kelas_id').notNull(), // Foreign key to kelas table
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Define relations
export const usersRelations = relations(usersTable, ({ one, many }) => ({
  guru: one(guruTable, {
    fields: [usersTable.id],
    references: [guruTable.user_id],
  }),
  siswa: one(siswaTable, {
    fields: [usersTable.id],
    references: [siswaTable.user_id],
  }),
  verifiedRequests: many(izinSakitTable),
}));

export const kelasRelations = relations(kelasTable, ({ one, many }) => ({
  waliKelas: one(guruTable, {
    fields: [kelasTable.wali_kelas_id],
    references: [guruTable.id],
  }),
  siswa: many(siswaTable),
  guruKelasAkses: many(guruKelasAksesTable),
}));

export const guruRelations = relations(guruTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [guruTable.user_id],
    references: [usersTable.id],
  }),
  waliKelas: many(kelasTable),
  guruKelasAkses: many(guruKelasAksesTable),
}));

export const siswaRelations = relations(siswaTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [siswaTable.user_id],
    references: [usersTable.id],
  }),
  kelas: one(kelasTable, {
    fields: [siswaTable.kelas_id],
    references: [kelasTable.id],
  }),
  absensi: many(absensiTable),
  izinSakit: many(izinSakitTable),
}));

export const absensiRelations = relations(absensiTable, ({ one }) => ({
  siswa: one(siswaTable, {
    fields: [absensiTable.siswa_id],
    references: [siswaTable.id],
  }),
}));

export const izinSakitRelations = relations(izinSakitTable, ({ one }) => ({
  siswa: one(siswaTable, {
    fields: [izinSakitTable.siswa_id],
    references: [siswaTable.id],
  }),
  verifiedBy: one(usersTable, {
    fields: [izinSakitTable.verified_by_user_id],
    references: [usersTable.id],
  }),
}));

export const guruKelasAksesRelations = relations(guruKelasAksesTable, ({ one }) => ({
  guru: one(guruTable, {
    fields: [guruKelasAksesTable.guru_id],
    references: [guruTable.id],
  }),
  kelas: one(kelasTable, {
    fields: [guruKelasAksesTable.kelas_id],
    references: [kelasTable.id],
  }),
}));

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;

export type Kelas = typeof kelasTable.$inferSelect;
export type NewKelas = typeof kelasTable.$inferInsert;

export type Guru = typeof guruTable.$inferSelect;
export type NewGuru = typeof guruTable.$inferInsert;

export type Siswa = typeof siswaTable.$inferSelect;
export type NewSiswa = typeof siswaTable.$inferInsert;

export type Absensi = typeof absensiTable.$inferSelect;
export type NewAbsensi = typeof absensiTable.$inferInsert;

export type IzinSakit = typeof izinSakitTable.$inferSelect;
export type NewIzinSakit = typeof izinSakitTable.$inferInsert;

export type GuruKelasAkses = typeof guruKelasAksesTable.$inferSelect;
export type NewGuruKelasAkses = typeof guruKelasAksesTable.$inferInsert;

// Export all tables for relation queries
export const tables = {
  users: usersTable,
  kelas: kelasTable,
  guru: guruTable,
  siswa: siswaTable,
  absensi: absensiTable,
  izinSakit: izinSakitTable,
  guruKelasAkses: guruKelasAksesTable,
};