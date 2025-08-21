import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { 
  GraduationCap, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Eye, 
  UserPlus,
  BookOpen,
  Users
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { trpc } from '@/utils/trpc';
import type { 
  Guru, 
  Kelas, 
  CreateGuruInput, 
  UpdateGuruInput, 
  CreateGuruKelasAksesInput 
} from '../../../server/src/schema';

export function TeacherManagement() {
  const { user } = useAuth();
  const [teachers, setTeachers] = useState<Guru[]>([]);
  const [classes, setClasses] = useState<Kelas[]>([]);
  const [filteredTeachers, setFilteredTeachers] = useState<Guru[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [classAccessDialogOpen, setClassAccessDialogOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<Guru | null>(null);
  const [teacherClasses, setTeacherClasses] = useState<Kelas[]>([]);

  // Form states
  const [addFormData, setAddFormData] = useState<CreateGuruInput>({
    nama: '',
    nip: '',
    password: ''
  });

  const [editFormData, setEditFormData] = useState<UpdateGuruInput>({
    id: 0,
    nama: '',
    nip: ''
  });

  const [selectedClassForAccess, setSelectedClassForAccess] = useState<number>(0);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [teachersData, classesData] = await Promise.all([
        trpc.guru.getAll.query(),
        trpc.kelas.getAll.query()
      ]);
      
      setTeachers(teachersData);
      setClasses(classesData);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter teachers based on search
  useEffect(() => {
    let filtered = teachers;

    if (searchTerm) {
      filtered = filtered.filter(teacher =>
        teacher.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
        teacher.nip.includes(searchTerm)
      );
    }

    setFilteredTeachers(filtered);
  }, [teachers, searchTerm]);

  const loadTeacherClasses = async (teacherId: number) => {
    try {
      const classesData = await trpc.kelas.getByGuruId.query({ guruId: teacherId });
      setTeacherClasses(classesData);
    } catch (error) {
      console.error('Failed to load teacher classes:', error);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      await trpc.guru.create.mutate(addFormData);
      
      // Reset form
      setAddFormData({
        nama: '',
        nip: '',
        password: ''
      });
      
      setAddDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Failed to create teacher:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      await trpc.guru.update.mutate(editFormData);
      setEditDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Failed to update teacher:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (teacherId: number) => {
    if (!confirm('Apakah Anda yakin ingin menghapus guru ini?')) {
      return;
    }

    try {
      await trpc.guru.delete.mutate({ id: teacherId });
      loadData();
    } catch (error) {
      console.error('Failed to delete teacher:', error);
    }
  };

  const handleAssignClass = async () => {
    if (!selectedTeacher || !selectedClassForAccess) return;

    try {
      const assignInput: CreateGuruKelasAksesInput = {
        guru_id: selectedTeacher.id,
        kelas_id: selectedClassForAccess
      };
      
      await trpc.guru.assignToKelas.mutate(assignInput);
      loadTeacherClasses(selectedTeacher.id);
      setSelectedClassForAccess(0);
    } catch (error) {
      console.error('Failed to assign class:', error);
    }
  };

  const handleRemoveClass = async (kelasId: number) => {
    if (!selectedTeacher) return;

    try {
      await trpc.guru.removeFromKelas.mutate({ 
        guruId: selectedTeacher.id, 
        kelasId: kelasId 
      });
      loadTeacherClasses(selectedTeacher.id);
    } catch (error) {
      console.error('Failed to remove class:', error);
    }
  };

  const openEditDialog = (teacher: Guru) => {
    setSelectedTeacher(teacher);
    setEditFormData({
      id: teacher.id,
      nama: teacher.nama,
      nip: teacher.nip
    });
    setEditDialogOpen(true);
  };

  const openViewDialog = async (teacher: Guru) => {
    setSelectedTeacher(teacher);
    await loadTeacherClasses(teacher.id);
    setViewDialogOpen(true);
  };

  const openClassAccessDialog = async (teacher: Guru) => {
    setSelectedTeacher(teacher);
    await loadTeacherClasses(teacher.id);
    setClassAccessDialogOpen(true);
  };

  const getHomeroomClass = (teacherId: number) => {
    return classes.find(c => c.wali_kelas_id === teacherId);
  };

  if (user?.role !== 'admin') {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-gray-500">
            Anda tidak memiliki akses untuk mengelola data guru.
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
          <h1 className="text-2xl font-bold">Manajemen Guru</h1>
          <p className="text-gray-600">Kelola data guru dan akses kelas mereka</p>
        </div>
        
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-2" />
              Tambah Guru
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Tambah Guru Baru</DialogTitle>
              <DialogDescription>
                Lengkapi informasi guru baru di bawah ini.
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
                <Label htmlFor="nip">NIP</Label>
                <Input
                  id="nip"
                  value={addFormData.nip}
                  onChange={(e) => setAddFormData(prev => ({ ...prev, nip: e.target.value }))}
                  placeholder="Masukkan NIP"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={addFormData.password}
                  onChange={(e) => setAddFormData(prev => ({ ...prev, password: e.target.value }))}
                  placeholder="Password login guru"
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
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isSubmitting ? (
                    <>
                      <div className="loading-spinner mr-2"></div>
                      Menambahkan...
                    </>
                  ) : (
                    'Tambah Guru'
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
              placeholder="Cari guru berdasarkan nama atau NIP..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Guru</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {teachers.length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Hasil Pencarian</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {filteredTeachers.length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Wali Kelas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {classes.filter(c => c.wali_kelas_id).length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Teachers List */}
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
      ) : filteredTeachers.length === 0 ? (
        <Card>
          <CardContent className="p-12">
            <div className="text-center text-gray-500">
              <GraduationCap className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-semibold mb-2">Tidak Ada Data Guru</h3>
              <p>
                {searchTerm 
                  ? 'Tidak ada guru yang sesuai dengan pencarian Anda.'
                  : 'Belum ada data guru. Tambah guru pertama untuk memulai.'
                }
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredTeachers.map((teacher) => {
            const homeroomClass = getHomeroomClass(teacher.id);
            
            return (
              <Card key={teacher.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Teacher Info */}
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0">
                        <div className="w-14 h-14 bg-purple-100 rounded-full flex items-center justify-center">
                          <span className="text-purple-600 font-semibold text-lg">
                            {teacher.nama.split(' ').map(n => n[0]).join('').substring(0, 2)}
                          </span>
                        </div>
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg">{teacher.nama}</h3>
                        <div className="flex items-center gap-4 text-gray-600">
                          <span>NIP: {teacher.nip}</span>
                          {homeroomClass && (
                            <Badge variant="outline" className="flex items-center gap-1 bg-green-50 text-green-700 border-green-200">
                              <Users className="w-3 h-3" />
                              Wali {homeroomClass.nama_kelas}
                            </Badge>
                          )}
                        </div>
                        <div className="text-sm text-gray-500 mt-1">
                          Terdaftar: {new Date(teacher.created_at).toLocaleDateString('id-ID')}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openViewDialog(teacher)}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        Detail
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openClassAccessDialog(teacher)}
                        className="text-blue-600 hover:text-blue-700 hover:border-blue-600"
                      >
                        <BookOpen className="w-4 h-4 mr-1" />
                        Kelas
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(teacher)}
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(teacher.id)}
                        className="text-red-600 hover:text-red-700 hover:border-red-600"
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
            <DialogTitle>Edit Data Guru</DialogTitle>
            <DialogDescription>
              Perbarui informasi guru di bawah ini.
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
              <Label htmlFor="edit-nip">NIP</Label>
              <Input
                id="edit-nip"
                value={editFormData.nip || ''}
                onChange={(e) => setEditFormData(prev => ({ ...prev, nip: e.target.value }))}
                placeholder="Masukkan NIP"
                required
              />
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
            <DialogTitle>Detail Guru</DialogTitle>
          </DialogHeader>
          
          {selectedTeacher && (
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center">
                  <span className="text-purple-600 font-semibold text-xl">
                    {selectedTeacher.nama.split(' ').map(n => n[0]).join('').substring(0, 2)}
                  </span>
                </div>
                <div>
                  <h3 className="text-xl font-semibold">{selectedTeacher.nama}</h3>
                  <p className="text-gray-600">NIP: {selectedTeacher.nip}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium text-gray-600">Wali Kelas</Label>
                  <p className="mt-1 text-lg">
                    {getHomeroomClass(selectedTeacher.id)?.nama_kelas || 'Tidak menjadi wali kelas'}
                  </p>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-600">Akses Kelas Tambahan</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {teacherClasses.length > 0 ? (
                      teacherClasses.map((kelas) => (
                        <Badge key={kelas.id} variant="outline" className="flex items-center gap-1">
                          <BookOpen className="w-3 h-3" />
                          {kelas.nama_kelas}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-gray-500 italic">Tidak ada akses kelas tambahan</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t pt-4 space-y-2 text-sm text-gray-500">
                <p>
                  <span className="font-medium">ID Guru:</span> {selectedTeacher.id}
                </p>
                <p>
                  <span className="font-medium">Terdaftar:</span>{' '}
                  {new Date(selectedTeacher.created_at).toLocaleDateString('id-ID', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
                <p>
                  <span className="font-medium">Terakhir diupdate:</span>{' '}
                  {new Date(selectedTeacher.updated_at).toLocaleDateString('id-ID', {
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

      {/* Class Access Dialog */}
      <Dialog open={classAccessDialogOpen} onOpenChange={setClassAccessDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Kelola Akses Kelas</DialogTitle>
            <DialogDescription>
              Berikan atau cabut akses guru ke kelas-kelas tertentu
            </DialogDescription>
          </DialogHeader>
          
          {selectedTeacher && (
            <div className="space-y-6">
              <div className="p-4 bg-gray-50 rounded-lg">
                <h3 className="font-semibold text-lg mb-2">{selectedTeacher.nama}</h3>
                <p className="text-gray-600">NIP: {selectedTeacher.nip}</p>
              </div>

              {/* Add class access */}
              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium">Berikan Akses Kelas Baru</Label>
                  <div className="flex gap-2 mt-2">
                    <Select 
                      value={selectedClassForAccess.toString()} 
                      onValueChange={(value) => setSelectedClassForAccess(parseInt(value))}
                    >
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Pilih kelas" />
                      </SelectTrigger>
                      <SelectContent>
                        {classes
                          .filter(kelas => !teacherClasses.some(tc => tc.id === kelas.id))
                          .map((kelas) => (
                            <SelectItem key={kelas.id} value={kelas.id.toString()}>
                              {kelas.nama_kelas}
                            </SelectItem>
                          ))
                        }
                      </SelectContent>
                    </Select>
                    <Button 
                      onClick={handleAssignClass}
                      disabled={!selectedClassForAccess}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <UserPlus className="w-4 h-4 mr-1" />
                      Tambah
                    </Button>
                  </div>
                </div>

                {/* Current class access */}
                <div>
                  <Label className="text-sm font-medium">Akses Kelas Saat Ini</Label>
                  <div className="mt-2 space-y-2">
                    {teacherClasses.length > 0 ? (
                      teacherClasses.map((kelas) => (
                        <div key={kelas.id} className="flex items-center justify-between p-3 bg-white border rounded-lg">
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-blue-600" />
                            <span className="font-medium">{kelas.nama_kelas}</span>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRemoveClass(kelas.id)}
                            className="text-red-600 hover:text-red-700 hover:border-red-600"
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            Hapus
                          </Button>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500 italic p-3">Tidak ada akses kelas tambahan</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}