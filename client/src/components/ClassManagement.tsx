import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { 
  BookOpen, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Eye, 
  Users,
  GraduationCap,
  UserCheck
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { trpc } from '@/utils/trpc';
import type { 
  Kelas, 
  Guru, 
  Siswa,
  CreateKelasInput, 
  UpdateKelasInput 
} from '../../../server/src/schema';

export function ClassManagement() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<Kelas[]>([]);
  const [teachers, setTeachers] = useState<Guru[]>([]);
  const [students, setStudents] = useState<Siswa[]>([]);
  const [filteredClasses, setFilteredClasses] = useState<Kelas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<Kelas | null>(null);
  const [classStudents, setClassStudents] = useState<Siswa[]>([]);

  // Form states
  const [addFormData, setAddFormData] = useState<CreateKelasInput>({
    nama_kelas: '',
    wali_kelas_id: null
  });

  const [editFormData, setEditFormData] = useState<UpdateKelasInput>({
    id: 0,
    nama_kelas: '',
    wali_kelas_id: null
  });

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [classesData, teachersData, studentsData] = await Promise.all([
        trpc.kelas.getAll.query(),
        trpc.guru.getAll.query(),
        trpc.siswa.getAll.query()
      ]);
      
      setClasses(classesData);
      setTeachers(teachersData);
      setStudents(studentsData);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter classes based on search
  useEffect(() => {
    let filtered = classes;

    if (searchTerm) {
      filtered = filtered.filter(kelas =>
        kelas.nama_kelas.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredClasses(filtered);
  }, [classes, searchTerm]);

  const loadClassStudents = async (kelasId: number) => {
    try {
      const studentsData = await trpc.siswa.getByKelasId.query({ kelasId });
      setClassStudents(studentsData);
    } catch (error) {
      console.error('Failed to load class students:', error);
    }
  };

  const getTeacherName = (guruId: number | null) => {
    if (!guruId) return 'Belum ditentukan';
    const teacher = teachers.find(t => t.id === guruId);
    return teacher?.nama || 'Tidak diketahui';
  };

  const getStudentCount = (kelasId: number) => {
    return students.filter(s => s.kelas_id === kelasId).length;
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      await trpc.kelas.create.mutate(addFormData);
      
      // Reset form
      setAddFormData({
        nama_kelas: '',
        wali_kelas_id: null
      });
      
      setAddDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Failed to create class:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      await trpc.kelas.update.mutate(editFormData);
      setEditDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Failed to update class:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (kelasId: number) => {
    const studentCount = getStudentCount(kelasId);
    
    if (studentCount > 0) {
      alert(`Tidak dapat menghapus kelas ini karena masih ada ${studentCount} siswa terdaftar.`);
      return;
    }

    if (!confirm('Apakah Anda yakin ingin menghapus kelas ini?')) {
      return;
    }

    try {
      await trpc.kelas.delete.mutate({ id: kelasId });
      loadData();
    } catch (error) {
      console.error('Failed to delete class:', error);
    }
  };

  const openEditDialog = (kelas: Kelas) => {
    setSelectedClass(kelas);
    setEditFormData({
      id: kelas.id,
      nama_kelas: kelas.nama_kelas,
      wali_kelas_id: kelas.wali_kelas_id
    });
    setEditDialogOpen(true);
  };

  const openViewDialog = async (kelas: Kelas) => {
    setSelectedClass(kelas);
    await loadClassStudents(kelas.id);
    setViewDialogOpen(true);
  };

  if (user?.role !== 'admin') {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-gray-500">
            Anda tidak memiliki akses untuk mengelola data kelas.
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
          <h1 className="text-2xl font-bold">Manajemen Kelas</h1>
          <p className="text-gray-600">Kelola kelas dan wali kelas</p>
        </div>
        
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-2" />
              Tambah Kelas
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Tambah Kelas Baru</DialogTitle>
              <DialogDescription>
                Buat kelas baru dan tentukan wali kelasnya.
              </DialogDescription>
            </DialogHeader>
            
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nama_kelas">Nama Kelas</Label>
                <Input
                  id="nama_kelas"
                  value={addFormData.nama_kelas}
                  onChange={(e) => setAddFormData(prev => ({ ...prev, nama_kelas: e.target.value }))}
                  placeholder="Contoh: 10A, 11B, 12IPA1"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="wali_kelas_id">Wali Kelas (Opsional)</Label>
                <Select 
                  value={addFormData.wali_kelas_id?.toString() || ''} 
                  onValueChange={(value) => setAddFormData(prev => ({ 
                    ...prev, 
                    wali_kelas_id: value ? parseInt(value) : null 
                  }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih wali kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Belum ditentukan</SelectItem>
                    {teachers.map((teacher) => (
                      <SelectItem key={teacher.id} value={teacher.id.toString()}>
                        {teacher.nama} (NIP: {teacher.nip})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isSubmitting ? (
                    <>
                      <div className="loading-spinner mr-2"></div>
                      Menambahkan...
                    </>
                  ) : (
                    'Tambah Kelas'
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Cari kelas berdasarkan nama..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Kelas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {classes.length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Ada Wali Kelas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {classes.filter(c => c.wali_kelas_id).length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Belum Ada Wali</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {classes.filter(c => !c.wali_kelas_id).length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Siswa</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {students.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Classes List */}
      {isLoading ? (
        <div className="grid gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="flex justify-between">
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/3"></div>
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
      ) : filteredClasses.length === 0 ? (
        <Card>
          <CardContent className="p-12">
            <div className="text-center text-gray-500">
              <BookOpen className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-semibold mb-2">Tidak Ada Data Kelas</h3>
              <p>
                {searchTerm 
                  ? 'Tidak ada kelas yang sesuai dengan pencarian Anda.'
                  : 'Belum ada data kelas. Tambah kelas pertama untuk memulai.'
                }
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredClasses.map((kelas) => {
            const studentCount = getStudentCount(kelas.id);
            
            return (
              <Card key={kelas.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Class Info */}
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0">
                        <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center">
                          <BookOpen className="w-7 h-7 text-green-600" />
                        </div>
                      </div>
                      <div>
                        <h3 className="font-semibold text-xl">{kelas.nama_kelas}</h3>
                        <div className="flex items-center gap-4 text-gray-600 mt-1">
                          <div className="flex items-center gap-1">
                            <GraduationCap className="w-4 h-4" />
                            <span>Wali: {getTeacherName(kelas.wali_kelas_id)}</span>
                          </div>
                          <Badge variant="outline" className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {studentCount} Siswa
                          </Badge>
                        </div>
                        <div className="text-sm text-gray-500 mt-1">
                          Dibuat: {new Date(kelas.created_at).toLocaleDateString('id-ID')}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openViewDialog(kelas)}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        Detail
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(kelas)}
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(kelas.id)}
                        className="text-red-600 hover:text-red-700 hover:border-red-600"
                        disabled={studentCount > 0}
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Hapus
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Kelas</DialogTitle>
            <DialogDescription>
              Perbarui informasi kelas di bawah ini.
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-nama_kelas">Nama Kelas</Label>
              <Input
                id="edit-nama_kelas"
                value={editFormData.nama_kelas || ''}
                onChange={(e) => setEditFormData(prev => ({ ...prev, nama_kelas: e.target.value }))}
                placeholder="Contoh: 10A, 11B, 12IPA1"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-wali_kelas">Wali Kelas</Label>
              <Select 
                value={editFormData.wali_kelas_id?.toString() || ''} 
                onValueChange={(value) => setEditFormData(prev => ({ 
                  ...prev, 
                  wali_kelas_id: value ? parseInt(value) : null 
                }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih wali kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Belum ditentukan</SelectItem>
                  {teachers.map((teacher) => (
                    <SelectItem key={teacher.id} value={teacher.id.toString()}>
                      {teacher.nama} (NIP: {teacher.nip})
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
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Detail Kelas</DialogTitle>
          </DialogHeader>
          
          {selectedClass && (
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <BookOpen className="w-8 h-8 text-green-600" />
                </div>
                <div>
                  <h3 className="text-2xl font-semibold">{selectedClass.nama_kelas}</h3>
                  <p className="text-gray-600">
                    Wali Kelas: {getTeacherName(selectedClass.wali_kelas_id)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-600">Jumlah Siswa</Label>
                  <p className="mt-1 text-2xl font-bold text-blue-600">
                    {classStudents.length}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">ID Kelas</Label>
                  <p className="mt-1 text-lg">{selectedClass.id}</p>
                </div>
              </div>

              {/* Student List */}
              <div>
                <Label className="text-sm font-medium text-gray-600">Daftar Siswa</Label>
                <div className="mt-2 max-h-60 overflow-y-auto">
                  {classStudents.length > 0 ? (
                    <div className="space-y-2">
                      {classStudents.map((student, index) => (
                        <div key={student.id} className="flex items-center justify-between p-2 bg-white border rounded">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center text-xs font-medium text-blue-600">
                              {index + 1}
                            </span>
                            <div>
                              <p className="font-medium">{student.nama}</p>
                              <p className="text-sm text-gray-500">NIS: {student.nis}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 italic p-4 text-center border rounded">
                      Belum ada siswa yang terdaftar di kelas ini
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t pt-4 space-y-2 text-sm text-gray-500">
                <p>
                  <span className="font-medium">Dibuat:</span>{' '}
                  {new Date(selectedClass.created_at).toLocaleDateString('id-ID', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
                <p>
                  <span className="font-medium">Terakhir diupdate:</span>{' '}
                  {new Date(selectedClass.updated_at).toLocaleDateString('id-ID', {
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