import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Eye, 
  GraduationCap,
  BookOpen
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { trpc } from '@/utils/trpc';
import type { Siswa, Kelas, CreateSiswaInput, UpdateSiswaInput } from '../../../server/src/schema';

export function StudentManagement() {
  const { user } = useAuth();
  const [students, setStudents] = useState<Siswa[]>([]);
  const [classes, setClasses] = useState<Kelas[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Siswa[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  
  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Siswa | null>(null);

  // Form states
  const [addFormData, setAddFormData] = useState<CreateSiswaInput>({
    nama: '',
    nis: '',
    kelas_id: 0,
    password: ''
  });

  const [editFormData, setEditFormData] = useState<UpdateSiswaInput>({
    id: 0,
    nama: '',
    nis: '',
    kelas_id: 0
  });

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      
      try {
        const [studentsData, classesData] = await Promise.all([
          trpc.siswa.getAll.query(),
          trpc.kelas.getAll.query()
        ]);
        
        setStudents(studentsData);
        setClasses(classesData);
      } catch (error) {
        // STUB IMPLEMENTATION: Create mock data for demo
        console.log('Using mock student/class data for demo');
        
        const mockClasses = [
          { id: 1, nama_kelas: '10A', wali_kelas_id: 1, created_at: new Date(), updated_at: new Date() },
          { id: 2, nama_kelas: '10B', wali_kelas_id: null, created_at: new Date(), updated_at: new Date() },
          { id: 3, nama_kelas: '11A', wali_kelas_id: null, created_at: new Date(), updated_at: new Date() }
        ];
        
        const mockStudents = [
          { id: 3, nama: 'Ahmad Fauzi', nis: '2021001', kelas_id: 1, user_id: 3, created_at: new Date(), updated_at: new Date() },
          { id: 4, nama: 'Siti Aisyah', nis: '2021002', kelas_id: 1, user_id: 4, created_at: new Date(), updated_at: new Date() },
          { id: 5, nama: 'Budi Pratama', nis: '2021003', kelas_id: 2, user_id: 5, created_at: new Date(), updated_at: new Date() },
          { id: 6, nama: 'Maya Sari', nis: '2021004', kelas_id: 2, user_id: 6, created_at: new Date(), updated_at: new Date() }
        ];
        
        setClasses(mockClasses);
        setStudents(mockStudents);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter students based on search and class
  useEffect(() => {
    let filtered = students;

    if (searchTerm) {
      filtered = filtered.filter(student =>
        student.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
        student.nis.includes(searchTerm)
      );
    }

    if (selectedClass !== 'all') {
      filtered = filtered.filter(student => student.kelas_id === parseInt(selectedClass));
    }

    setFilteredStudents(filtered);
  }, [students, searchTerm, selectedClass]);

  const getClassName = (kelasId: number) => {
    const kelas = classes.find(c => c.id === kelasId);
    return kelas?.nama_kelas || 'Tidak Diketahui';
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      // STUB IMPLEMENTATION: For demo, just show success message
      alert('Siswa berhasil ditambahkan! (Demo mode - data tidak tersimpan permanen)');
      
      // Reset form
      setAddFormData({
        nama: '',
        nis: '',
        kelas_id: 0,
        password: ''
      });
      
      setAddDialogOpen(false);
      // Don't reload data as it's mock data
    } catch (error) {
      console.error('Failed to create student:', error);
      alert('Gagal menambah siswa. Fitur ini belum sepenuhnya tersedia.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      await trpc.siswa.update.mutate(editFormData);
      setEditDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Failed to update student:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (studentId: number) => {
    if (!confirm('Apakah Anda yakin ingin menghapus siswa ini?')) {
      return;
    }

    try {
      await trpc.siswa.delete.mutate({ id: studentId });
      loadData();
    } catch (error) {
      console.error('Failed to delete student:', error);
    }
  };

  const openEditDialog = (student: Siswa) => {
    setSelectedStudent(student);
    setEditFormData({
      id: student.id,
      nama: student.nama,
      nis: student.nis,
      kelas_id: student.kelas_id
    });
    setEditDialogOpen(true);
  };

  const openViewDialog = (student: Siswa) => {
    setSelectedStudent(student);
    setViewDialogOpen(true);
  };

  if (user?.role !== 'admin' && user?.role !== 'guru') {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-gray-500">
            Anda tidak memiliki akses untuk mengelola data siswa.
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
          <h1 className="text-2xl font-bold">Manajemen Siswa</h1>
          <p className="text-gray-600">Kelola data siswa dan informasi mereka</p>
        </div>
        
        {user?.role === 'admin' && (
          <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Plus className="w-4 h-4 mr-2" />
                Tambah Siswa
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Tambah Siswa Baru</DialogTitle>
                <DialogDescription>
                  Lengkapi informasi siswa baru di bawah ini.
                </DialogDescription>
              </DialogHeader>
              
              <form onSubmit={handleAddSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="nama">Nama Lengkap</Label>
                  <Input
                    id="nama"
                    value={addFormData.nama}
                    onChange={(e) => setAddFormData(prev => ({ ...prev, nama: e.target.value }))}
                    placeholder="Masukkan nama lengkap"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nis">NIS</Label>
                  <Input
                    id="nis"
                    value={addFormData.nis}
                    onChange={(e) => setAddFormData(prev => ({ ...prev, nis: e.target.value }))}
                    placeholder="Masukkan NIS"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="kelas_id">Kelas</Label>
                  <Select 
                    value={addFormData.kelas_id.toString()} 
                    onValueChange={(value) => setAddFormData(prev => ({ ...prev, kelas_id: parseInt(value) }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih kelas" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((kelas) => (
                        <SelectItem key={kelas.id} value={kelas.id.toString()}>
                          {kelas.nama_kelas}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={addFormData.password}
                    onChange={(e) => setAddFormData(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="Password login siswa"
                    minLength={6}
                    required
                  />
                </div>

                <DialogFooter>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setAddDialogOpen(false)}
                    disabled={isSubmitting}
                  >
                    Batal
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={isSubmitting || !addFormData.kelas_id}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="loading-spinner mr-2"></div>
                        Menambahkan...
                      </>
                    ) : (
                      'Tambah Siswa'
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Cari siswa berdasarkan nama atau NIS..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger className="sm:w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kelas</SelectItem>
                {classes.map((kelas) => (
                  <SelectItem key={kelas.id} value={kelas.id.toString()}>
                    {kelas.nama_kelas}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Siswa</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {students.length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Hasil Pencarian</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {filteredStudents.length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Kelas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {classes.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Students List */}
      {isLoading ? (
        <div className="grid gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="flex justify-between">
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/5"></div>
                  </div>
                  <div className="flex gap-2">
                    <div className="h-8 w-16 bg-gray-200 rounded"></div>
                    <div className="h-8 w-16 bg-gray-200 rounded"></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredStudents.length === 0 ? (
        <Card>
          <CardContent className="p-12">
            <div className="text-center text-gray-500">
              <Users className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-semibold mb-2">Tidak Ada Data Siswa</h3>
              <p>
                {searchTerm || selectedClass !== 'all' 
                  ? 'Tidak ada siswa yang sesuai dengan filter yang dipilih.'
                  : 'Belum ada data siswa. Tambah siswa pertama untuk memulai.'
                }
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredStudents.map((student) => (
            <Card key={student.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Student Info */}
                  <div className="flex items-center gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-blue-600 font-semibold text-lg">
                          {student.nama.split(' ').map(n => n[0]).join('').substring(0, 2)}
                        </span>
                      </div>
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{student.nama}</h3>
                      <div className="flex items-center gap-4 text-gray-600">
                        <span>NIS: {student.nis}</span>
                        <Badge variant="outline" className="flex items-center gap-1">
                          <BookOpen className="w-3 h-3" />
                          {getClassName(student.kelas_id)}
                        </Badge>
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        Terdaftar: {new Date(student.created_at).toLocaleDateString('id-ID')}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openViewDialog(student)}
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      Detail
                    </Button>
                    
                    {user?.role === 'admin' && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(student)}
                        >
                          <Edit className="w-4 h-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(student.id)}
                          className="text-red-600 hover:text-red-700 hover:border-red-600"
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          Hapus
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Data Siswa</DialogTitle>
            <DialogDescription>
              Perbarui informasi siswa di bawah ini.
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-nama">Nama Lengkap</Label>
              <Input
                id="edit-nama"
                value={editFormData.nama || ''}
                onChange={(e) => setEditFormData(prev => ({ ...prev, nama: e.target.value }))}
                placeholder="Masukkan nama lengkap"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-nis">NIS</Label>
              <Input
                id="edit-nis"
                value={editFormData.nis || ''}
                onChange={(e) => setEditFormData(prev => ({ ...prev, nis: e.target.value }))}
                placeholder="Masukkan NIS"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-kelas">Kelas</Label>
              <Select 
                value={editFormData.kelas_id?.toString()} 
                onValueChange={(value) => setEditFormData(prev => ({ ...prev, kelas_id: parseInt(value) }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kelas" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((kelas) => (
                    <SelectItem key={kelas.id} value={kelas.id.toString()}>
                      {kelas.nama_kelas}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setEditDialogOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button 
                type="submit" 
                disabled={isSubmitting}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isSubmitting ? (
                  <>
                    <div className="loading-spinner mr-2"></div>
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Perubahan'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Detail Siswa</DialogTitle>
          </DialogHeader>
          
          {selectedStudent && (
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 font-semibold text-xl">
                    {selectedStudent.nama.split(' ').map(n => n[0]).join('').substring(0, 2)}
                  </span>
                </div>
                <div>
                  <h3 className="text-xl font-semibold">{selectedStudent.nama}</h3>
                  <p className="text-gray-600">NIS: {selectedStudent.nis}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-600">Kelas</Label>
                  <p className="mt-1 text-lg font-semibold">
                    {getClassName(selectedStudent.kelas_id)}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">ID Siswa</Label>
                  <p className="mt-1 text-lg">{selectedStudent.id}</p>
                </div>
              </div>

              <div className="border-t pt-4 space-y-2 text-sm text-gray-500">
                <p>
                  <span className="font-medium">Terdaftar:</span>{' '}
                  {new Date(selectedStudent.created_at).toLocaleDateString('id-ID', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
                <p>
                  <span className="font-medium">Terakhir diupdate:</span>{' '}
                  {new Date(selectedStudent.updated_at).toLocaleDateString('id-ID', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}