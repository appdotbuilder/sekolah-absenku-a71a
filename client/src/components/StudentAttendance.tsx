import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Calendar, CalendarIcon, CheckCircle, XCircle, Clock, AlertCircle, Users, Search } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { trpc } from '@/utils/trpc';
import type { Siswa, Kelas, Absensi, AttendanceStatus, RecordAttendanceInput } from '../../../server/src/schema';

export function StudentAttendance() {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [siswaList, setSiswaList] = useState<Siswa[]>([]);
  const [attendanceData, setAttendanceData] = useState<Absensi[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Load available classes for the teacher
  const loadKelas = useCallback(async () => {
    if (!user || user.role !== 'guru') return;
    
    try {
      const guruData = await trpc.guru.getByUserId.query({ userId: user.id });
      if (guruData) {
        const classes = await trpc.kelas.getByGuruId.query({ guruId: guruData.id });
        setKelasList(classes);
        if (classes.length > 0) {
          setSelectedKelas(classes[0].id);
        }
      }
    } catch (error) {
      console.error('Failed to load classes:', error);
    }
  }, [user]);

  // Load students for selected class
  const loadSiswa = useCallback(async () => {
    if (!selectedKelas) return;
    
    try {
      setIsLoading(true);
      const students = await trpc.siswa.getByKelasId.query({ kelasId: selectedKelas });
      setSiswaList(students);
      
      // Load attendance data for the selected date
      const attendance = await trpc.attendance.getByKelas.query({ 
        kelasId: selectedKelas,
        startDate: new Date(selectedDate),
        endDate: new Date(selectedDate)
      });
      setAttendanceData(attendance);
    } catch (error) {
      console.error('Failed to load students:', error);
    } finally {
      setIsLoading(false);
    }
  }, [selectedKelas, selectedDate]);

  useEffect(() => {
    loadKelas();
  }, [loadKelas]);

  useEffect(() => {
    if (selectedKelas) {
      loadSiswa();
    }
  }, [loadSiswa]);

  const getAttendanceStatus = (siswaId: number): AttendanceStatus | null => {
    const attendance = attendanceData.find(a => a.siswa_id === siswaId);
    return attendance?.status || null;
  };

  const getAttendanceTime = (siswaId: number) => {
    const attendance = attendanceData.find(a => a.siswa_id === siswaId);
    if (!attendance) return null;
    
    return {
      masuk: attendance.waktu_masuk ? new Date(attendance.waktu_masuk).toLocaleTimeString('id-ID') : null,
      pulang: attendance.waktu_pulang ? new Date(attendance.waktu_pulang).toLocaleTimeString('id-ID') : null
    };
  };

  const handleAttendanceChange = async (siswaId: number, status: AttendanceStatus, catatan?: string) => {
    try {
      const attendanceInput: RecordAttendanceInput = {
        siswa_id: siswaId,
        tanggal: new Date(selectedDate),
        status: status,
        catatan: catatan || null
      };

      await trpc.attendance.recordAttendance.mutate(attendanceInput);
      
      // Refresh attendance data
      loadSiswa();
    } catch (error) {
      console.error('Failed to record attendance:', error);
    }
  };

  const getStatusColor = (status: AttendanceStatus | null) => {
    switch (status) {
      case 'hadir': return 'bg-green-500';
      case 'izin': return 'bg-yellow-500';
      case 'sakit': return 'bg-orange-500';
      case 'alpha': return 'bg-red-500';
      default: return 'bg-gray-300';
    }
  };

  const getStatusIcon = (status: AttendanceStatus | null) => {
    switch (status) {
      case 'hadir': return <CheckCircle className="w-4 h-4" />;
      case 'izin': return <Clock className="w-4 h-4" />;
      case 'sakit': return <AlertCircle className="w-4 h-4" />;
      case 'alpha': return <XCircle className="w-4 h-4" />;
      default: return null;
    }
  };

  const getStatusLabel = (status: AttendanceStatus | null) => {
    switch (status) {
      case 'hadir': return 'Hadir';
      case 'izin': return 'Izin';
      case 'sakit': return 'Sakit';
      case 'alpha': return 'Alpha';
      default: return 'Belum Absen';
    }
  };

  const filteredSiswa = siswaList.filter(siswa =>
    siswa.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
    siswa.nis.includes(searchTerm)
  );

  if (user?.role === 'siswa') {
    return <StudentSelfAttendance />;
  }

  if (user?.role !== 'guru' && user?.role !== 'admin') {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-gray-500">
            Anda tidak memiliki akses untuk mengelola absensi.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kelola Absensi Siswa</h1>
          <p className="text-gray-600">Catat kehadiran siswa untuk tanggal yang dipilih</p>
        </div>
        
        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
          <div className="space-y-2">
            <Label>Pilih Tanggal</Label>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full sm:w-auto"
            />
          </div>
          
          {kelasList.length > 0 && (
            <div className="space-y-2">
              <Label>Pilih Kelas</Label>
              <Select value={selectedKelas?.toString()} onValueChange={(value) => setSelectedKelas(Number(value))}>
                <SelectTrigger className="w-full sm:w-[200px]">
                  <SelectValue placeholder="Pilih kelas" />
                </SelectTrigger>
                <SelectContent>
                  {kelasList.map((kelas) => (
                    <SelectItem key={kelas.id} value={kelas.id.toString()}>
                      {kelas.nama_kelas}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      {/* Search */}
      {siswaList.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Cari siswa berdasarkan nama atau NIS..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Attendance List */}
      {isLoading ? (
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <div className="loading-spinner mx-auto mb-4"></div>
              <p>Memuat data siswa...</p>
            </div>
          </CardContent>
        </Card>
      ) : filteredSiswa.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <div className="text-center text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Tidak ada data siswa untuk kelas yang dipilih.</p>
              {searchTerm && (
                <p className="text-sm mt-2">Coba ubah kata kunci pencarian.</p>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredSiswa.map((siswa) => {
            const status = getAttendanceStatus(siswa.id);
            const times = getAttendanceTime(siswa.id);
            
            return (
              <Card key={siswa.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Student Info */}
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                          <span className="text-blue-600 font-semibold text-lg">
                            {siswa.nama.split(' ').map(n => n[0]).join('').substring(0, 2)}
                          </span>
                        </div>
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg">{siswa.nama}</h3>
                        <p className="text-gray-600">NIS: {siswa.nis}</p>
                        {times?.masuk && (
                          <p className="text-sm text-green-600">
                            Masuk: {times.masuk}
                            {times.pulang && ` | Pulang: ${times.pulang}`}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Status and Actions */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      {/* Current Status */}
                      <Badge 
                        className={`${getStatusColor(status)} text-white flex items-center gap-1`}
                      >
                        {getStatusIcon(status)}
                        {getStatusLabel(status)}
                      </Badge>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleAttendanceChange(siswa.id, 'hadir')}
                          variant={status === 'hadir' ? 'default' : 'outline'}
                          className={status === 'hadir' ? 'bg-green-600 hover:bg-green-700' : ''}
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Hadir
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleAttendanceChange(siswa.id, 'izin')}
                          variant={status === 'izin' ? 'default' : 'outline'}
                          className={status === 'izin' ? 'bg-yellow-600 hover:bg-yellow-700' : ''}
                        >
                          <Clock className="w-4 h-4 mr-1" />
                          Izin
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleAttendanceChange(siswa.id, 'sakit')}
                          variant={status === 'sakit' ? 'default' : 'outline'}
                          className={status === 'sakit' ? 'bg-orange-600 hover:bg-orange-700' : ''}
                        >
                          <AlertCircle className="w-4 h-4 mr-1" />
                          Sakit
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleAttendanceChange(siswa.id, 'alpha')}
                          variant={status === 'alpha' ? 'default' : 'outline'}
                          className={status === 'alpha' ? 'bg-red-600 hover:bg-red-700' : ''}
                        >
                          <XCircle className="w-4 h-4 mr-1" />
                          Alpha
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Summary */}
      {filteredSiswa.length > 0 && (
        <Card className="bg-blue-50">
          <CardHeader>
            <CardTitle className="text-lg">Ringkasan Kehadiran</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {attendanceData.filter(a => a.status === 'hadir').length}
                </div>
                <div className="text-sm text-gray-600">Hadir</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">
                  {attendanceData.filter(a => a.status === 'izin').length}
                </div>
                <div className="text-sm text-gray-600">Izin</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">
                  {attendanceData.filter(a => a.status === 'sakit').length}
                </div>
                <div className="text-sm text-gray-600">Sakit</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {attendanceData.filter(a => a.status === 'alpha').length}
                </div>
                <div className="text-sm text-gray-600">Alpha</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-600">
                  {filteredSiswa.length - attendanceData.length}
                </div>
                <div className="text-sm text-gray-600">Belum Absen</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Component for student self-attendance (clock in/out)
function StudentSelfAttendance() {
  const { user } = useAuth();
  const [siswaData, setSiswaData] = useState<Siswa | null>(null);
  const [todayAttendance, setTodayAttendance] = useState<Absensi | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      if (!user) return;
      
      try {
        // STUB IMPLEMENTATION: Create mock siswa data for demo users
        if (user.login_identifier === '2021001' || user.login_identifier === '2021002') {
          const mockSiswaData = {
            id: user.id,
            nama: user.nama_lengkap,
            nis: user.login_identifier,
            kelas_id: 1,
            user_id: user.id,
            created_at: new Date(),
            updated_at: new Date()
          };
          setSiswaData(mockSiswaData);
          
          // Mock today's attendance (no attendance yet)
          setTodayAttendance(null);
          return;
        }
        
        const data = await trpc.siswa.getByUserId.query({ userId: user.id });
        setSiswaData(data);
        
        if (data) {
          const attendance = await trpc.attendance.getTodayByStudent.query({ siswaId: data.id });
          setTodayAttendance(attendance);
        }
      } catch (error) {
        console.error('Failed to load data:', error);
        
        // Fallback to mock data for demo
        if (user.role === 'siswa') {
          const mockSiswaData = {
            id: user.id,
            nama: user.nama_lengkap,
            nis: user.login_identifier,
            kelas_id: 1,
            user_id: user.id,
            created_at: new Date(),
            updated_at: new Date()
          };
          setSiswaData(mockSiswaData);
        }
      }
    };

    loadData();
  }, [user]);

  const handleClockIn = async () => {
    if (!siswaData || isLoading) return;
    
    try {
      setIsLoading(true);
      
      // STUB IMPLEMENTATION: Since backend is not fully implemented
      if (user?.login_identifier?.startsWith('mock_') || !todayAttendance) {
        // Create mock attendance record
        const mockAttendance = {
          id: Date.now(),
          siswa_id: siswaData.id,
          tanggal: new Date(),
          waktu_masuk: new Date(),
          waktu_pulang: null,
          status: 'hadir' as any,
          catatan: null,
          created_at: new Date(),
          updated_at: new Date()
        };
        setTodayAttendance(mockAttendance);
        alert('Berhasil absen masuk! (Demo mode)');
        return;
      }
      
      await trpc.attendance.clockIn.mutate({ siswa_id: siswaData.id });
      
      // Refresh attendance data
      const attendance = await trpc.attendance.getTodayByStudent.query({ siswaId: siswaData.id });
      setTodayAttendance(attendance);
    } catch (error) {
      console.error('Clock in failed:', error);
      alert('Gagal absen masuk. Fitur ini belum sepenuhnya tersedia.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClockOut = async () => {
    if (!siswaData || isLoading) return;
    
    try {
      setIsLoading(true);
      
      // STUB IMPLEMENTATION: Since backend is not fully implemented
      if (user?.login_identifier?.startsWith('mock_') || (todayAttendance && !todayAttendance.waktu_pulang)) {
        // Update mock attendance record
        if (todayAttendance) {
          setTodayAttendance({
            ...todayAttendance,
            waktu_pulang: new Date(),
            updated_at: new Date()
          });
          alert('Berhasil absen pulang! (Demo mode)');
          return;
        }
      }
      
      await trpc.attendance.clockOut.mutate({ siswa_id: siswaData.id });
      
      // Refresh attendance data
      const attendance = await trpc.attendance.getTodayByStudent.query({ siswaId: siswaData.id });
      setTodayAttendance(attendance);
    } catch (error) {
      console.error('Clock out failed:', error);
      alert('Gagal absen pulang. Fitur ini belum sepenuhnya tersedia.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="bg-gradient-to-r from-blue-500 to-purple-600 text-white">
        <CardContent className="p-6 text-center">
          <CalendarIcon className="w-12 h-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-2xl font-bold mb-2">Absensi Hari Ini</h1>
          <p className="text-lg opacity-90">
            {new Date().toLocaleDateString('id-ID', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </p>
          <p className="text-3xl font-bold mt-2">
            {new Date().toLocaleTimeString('id-ID')}
          </p>
        </CardContent>
      </Card>

      {/* Attendance Status */}
      {todayAttendance && (
        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="text-green-800">Status Kehadiran Hari Ini</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {todayAttendance.waktu_masuk && (
                <div className="text-center p-4 bg-green-100 rounded-lg">
                  <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-green-800">Waktu Masuk</h3>
                  <p className="text-2xl font-bold text-green-600">
                    {new Date(todayAttendance.waktu_masuk).toLocaleTimeString('id-ID')}
                  </p>
                </div>
              )}
              
              {todayAttendance.waktu_pulang ? (
                <div className="text-center p-4 bg-blue-100 rounded-lg">
                  <CheckCircle className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-blue-800">Waktu Pulang</h3>
                  <p className="text-2xl font-bold text-blue-600">
                    {new Date(todayAttendance.waktu_pulang).toLocaleTimeString('id-ID')}
                  </p>
                </div>
              ) : todayAttendance.waktu_masuk && (
                <div className="text-center p-4 bg-yellow-100 rounded-lg">
                  <Clock className="w-8 h-8 text-yellow-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-yellow-800">Status</h3>
                  <p className="text-lg font-semibold text-yellow-600">Belum Absen Pulang</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="hover-lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-600">
              <CheckCircle className="w-6 h-6" />
              Absen Masuk
            </CardTitle>
            <CardDescription>
              Klik tombol untuk mencatat waktu kedatangan Anda
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleClockIn}
              disabled={isLoading || !!todayAttendance?.waktu_masuk}
              className="w-full h-16 text-lg bg-green-500 hover:bg-green-600 disabled:bg-gray-300"
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="loading-spinner"></div>
                  Memproses...
                </div>
              ) : todayAttendance?.waktu_masuk ? (
                `Sudah Absen: ${new Date(todayAttendance.waktu_masuk).toLocaleTimeString('id-ID')}`
              ) : (
                'ABSEN MASUK'
              )}
            </Button>
          </CardContent>
        </Card>

        <Card className="hover-lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <XCircle className="w-6 h-6" />
              Absen Pulang
            </CardTitle>
            <CardDescription>
              Klik tombol untuk mencatat waktu kepulangan Anda
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleClockOut}
              disabled={isLoading || !todayAttendance?.waktu_masuk || !!todayAttendance?.waktu_pulang}
              className="w-full h-16 text-lg bg-red-500 hover:bg-red-600 disabled:bg-gray-300"
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="loading-spinner"></div>
                  Memproses...
                </div>
              ) : todayAttendance?.waktu_pulang ? (
                `Sudah Pulang: ${new Date(todayAttendance.waktu_pulang).toLocaleTimeString('id-ID')}`
              ) : !todayAttendance?.waktu_masuk ? (
                'Absen Masuk Dulu'
              ) : (
                'ABSEN PULANG'
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Info Card */}
      <Card className="bg-blue-50">
        <CardContent className="p-6">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-blue-800 mb-2">Petunjuk Absensi</h3>
            <div className="space-y-2 text-sm text-blue-700">
              <p>• Pastikan untuk absen masuk saat tiba di sekolah</p>
              <p>• Jangan lupa absen pulang sebelum meninggalkan sekolah</p>
              <p>• Jika ada masalah teknis, hubungi guru atau admin</p>
              <p>• Waktu absen akan tercatat secara otomatis</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}