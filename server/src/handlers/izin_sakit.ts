import { db } from '../db';
import { izinSakitTable, siswaTable, absensiTable } from '../db/schema';
import { 
  type CreateIzinSakitInput,
  type VerifyIzinSakitInput,
  type IzinSakit 
} from '../schema';
import { eq, desc, and, gte, lte } from 'drizzle-orm';

// Helper function to format Date to YYYY-MM-DD string
function formatDateToString(date: Date): string {
  return date.toISOString().split('T')[0];
}

// Helper function to parse date string to Date
function parseDateString(dateStr: string): Date {
  return new Date(dateStr + 'T00:00:00.000Z');
}

export async function createIzinSakitRequest(input: CreateIzinSakitInput): Promise<IzinSakit> {
  try {
    // Validate date range - end date must be >= start date
    if (input.tanggal_selesai < input.tanggal_mulai) {
      throw new Error('Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
    }

    // Verify student exists
    const siswa = await db.select()
      .from(siswaTable)
      .where(eq(siswaTable.id, input.siswa_id))
      .execute();

    if (siswa.length === 0) {
      throw new Error('Siswa tidak ditemukan');
    }

    // Format dates to strings for database
    const tanggalMulaiStr = formatDateToString(input.tanggal_mulai);
    const tanggalSelesaiStr = formatDateToString(input.tanggal_selesai);

    // Check for overlapping requests
    const overlappingRequests = await db.select()
      .from(izinSakitTable)
      .where(
        and(
          eq(izinSakitTable.siswa_id, input.siswa_id),
          eq(izinSakitTable.status_verifikasi, 'approved'),
          // Check for any overlap between date ranges
          and(
            lte(izinSakitTable.tanggal_mulai, tanggalSelesaiStr),
            gte(izinSakitTable.tanggal_selesai, tanggalMulaiStr)
          )
        )
      )
      .execute();

    if (overlappingRequests.length > 0) {
      throw new Error('Sudah ada izin yang disetujui untuk periode tanggal tersebut');
    }

    // Create the request
    const result = await db.insert(izinSakitTable)
      .values({
        siswa_id: input.siswa_id,
        tanggal_mulai: tanggalMulaiStr,
        tanggal_selesai: tanggalSelesaiStr,
        jenis: input.jenis,
        alasan: input.alasan,
        status_verifikasi: 'pending'
      })
      .returning()
      .execute();

    // Convert string dates back to Date objects for response
    const request = result[0];
    return {
      ...request,
      tanggal_mulai: parseDateString(request.tanggal_mulai),
      tanggal_selesai: parseDateString(request.tanggal_selesai)
    };
  } catch (error) {
    console.error('Failed to create izin sakit request:', error);
    throw error;
  }
}

export async function getIzinSakitRequests(): Promise<IzinSakit[]> {
  try {
    const result = await db.select()
      .from(izinSakitTable)
      .orderBy(desc(izinSakitTable.created_at))
      .execute();

    // Convert string dates to Date objects
    return result.map(request => ({
      ...request,
      tanggal_mulai: parseDateString(request.tanggal_mulai),
      tanggal_selesai: parseDateString(request.tanggal_selesai)
    }));
  } catch (error) {
    console.error('Failed to get izin sakit requests:', error);
    throw error;
  }
}

export async function getIzinSakitByStudent(siswaId: number): Promise<IzinSakit[]> {
  try {
    const result = await db.select()
      .from(izinSakitTable)
      .where(eq(izinSakitTable.siswa_id, siswaId))
      .orderBy(desc(izinSakitTable.created_at))
      .execute();

    // Convert string dates to Date objects
    return result.map(request => ({
      ...request,
      tanggal_mulai: parseDateString(request.tanggal_mulai),
      tanggal_selesai: parseDateString(request.tanggal_selesai)
    }));
  } catch (error) {
    console.error('Failed to get izin sakit requests by student:', error);
    throw error;
  }
}

export async function getPendingIzinSakitRequests(): Promise<IzinSakit[]> {
  try {
    const result = await db.select()
      .from(izinSakitTable)
      .where(eq(izinSakitTable.status_verifikasi, 'pending'))
      .orderBy(desc(izinSakitTable.created_at))
      .execute();

    // Convert string dates to Date objects
    return result.map(request => ({
      ...request,
      tanggal_mulai: parseDateString(request.tanggal_mulai),
      tanggal_selesai: parseDateString(request.tanggal_selesai)
    }));
  } catch (error) {
    console.error('Failed to get pending izin sakit requests:', error);
    throw error;
  }
}

export async function verifyIzinSakitRequest(input: VerifyIzinSakitInput): Promise<IzinSakit> {
  try {
    // Get the request first to validate it exists
    const existingRequest = await db.select()
      .from(izinSakitTable)
      .where(eq(izinSakitTable.id, input.id))
      .execute();

    if (existingRequest.length === 0) {
      throw new Error('Permintaan izin tidak ditemukan');
    }

    const request = existingRequest[0];

    // Verify request is still pending
    if (request.status_verifikasi !== 'pending') {
      throw new Error('Permintaan izin sudah diverifikasi sebelumnya');
    }

    // Update verification status
    const result = await db.update(izinSakitTable)
      .set({
        status_verifikasi: input.status_verifikasi,
        verified_by_user_id: input.verified_by_user_id,
        updated_at: new Date()
      })
      .where(eq(izinSakitTable.id, input.id))
      .returning()
      .execute();

    const updatedRequest = result[0];

    // If approved, automatically create/update attendance records
    if (input.status_verifikasi === 'approved') {
      await createAttendanceRecordsForApprovedLeave({
        ...updatedRequest,
        tanggal_mulai: parseDateString(updatedRequest.tanggal_mulai),
        tanggal_selesai: parseDateString(updatedRequest.tanggal_selesai)
      });
    }

    // Convert string dates to Date objects for response
    return {
      ...updatedRequest,
      tanggal_mulai: parseDateString(updatedRequest.tanggal_mulai),
      tanggal_selesai: parseDateString(updatedRequest.tanggal_selesai)
    };
  } catch (error) {
    console.error('Failed to verify izin sakit request:', error);
    throw error;
  }
}

export async function getIzinSakitById(id: number): Promise<IzinSakit | null> {
  try {
    const result = await db.select()
      .from(izinSakitTable)
      .where(eq(izinSakitTable.id, id))
      .execute();

    if (result.length === 0) {
      return null;
    }

    // Convert string dates to Date objects
    const request = result[0];
    return {
      ...request,
      tanggal_mulai: parseDateString(request.tanggal_mulai),
      tanggal_selesai: parseDateString(request.tanggal_selesai)
    };
  } catch (error) {
    console.error('Failed to get izin sakit by ID:', error);
    throw error;
  }
}

// Helper function to create attendance records for approved leave
async function createAttendanceRecordsForApprovedLeave(request: IzinSakit): Promise<void> {
  try {
    const startDate = new Date(request.tanggal_mulai);
    const endDate = new Date(request.tanggal_selesai);
    
    // Create attendance records for each date in the range
    const dates: Date[] = [];
    const currentDate = new Date(startDate);
    
    while (currentDate <= endDate) {
      dates.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // For each date, create or update attendance record
    for (const date of dates) {
      const dateStr = formatDateToString(date);
      
      // Check if attendance record already exists for this date
      const existingAttendance = await db.select()
        .from(absensiTable)
        .where(
          and(
            eq(absensiTable.siswa_id, request.siswa_id),
            eq(absensiTable.tanggal, dateStr)
          )
        )
        .execute();

      const status = request.jenis; // 'izin' or 'sakit'
      const catatan = `${request.jenis === 'izin' ? 'Izin' : 'Sakit'}: ${request.alasan}`;

      if (existingAttendance.length === 0) {
        // Create new attendance record
        await db.insert(absensiTable)
          .values({
            siswa_id: request.siswa_id,
            tanggal: dateStr,
            status: status,
            catatan: catatan
          })
          .execute();
      } else {
        // Update existing attendance record only if current status is 'alpha'
        // Don't override existing 'hadir' status
        const currentRecord = existingAttendance[0];
        if (currentRecord.status === 'alpha') {
          await db.update(absensiTable)
            .set({
              status: status,
              catatan: catatan,
              updated_at: new Date()
            })
            .where(eq(absensiTable.id, currentRecord.id))
            .execute();
        }
      }
    }
  } catch (error) {
    console.error('Failed to create attendance records for approved leave:', error);
    // Don't throw here as the main verification was successful
  }
}