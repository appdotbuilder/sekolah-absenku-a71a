import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { 
  School, 
  Menu, 
  X, 
  Home, 
  Users, 
  Calendar, 
  FileText, 
  Settings, 
  LogOut,
  User,
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  Clock,
  UserCheck
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import type { UserRole } from '../../../server/src/schema';

interface LayoutProps {
  children: React.ReactNode;
  currentPath: string;
  setCurrentPath: (path: string) => void;
}

interface NavItem {
  icon: React.ReactNode;
  label: string;
  path: string;
  roles: UserRole[];
}

export function Layout({ children, currentPath, setCurrentPath }: LayoutProps) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;

  const navigationItems: NavItem[] = [
    {
      icon: <Home className="w-5 h-5" />,
      label: 'Dashboard',
      path: 'dashboard',
      roles: ['admin', 'guru', 'siswa']
    },
    {
      icon: <ClipboardCheck className="w-5 h-5" />,
      label: 'Absensi',
      path: 'attendance',
      roles: ['siswa', 'guru', 'admin']
    },
    {
      icon: <Users className="w-5 h-5" />,
      label: 'Manajemen Siswa',
      path: 'students',
      roles: ['admin', 'guru']
    },
    {
      icon: <GraduationCap className="w-5 h-5" />,
      label: 'Manajemen Guru',
      path: 'teachers',
      roles: ['admin']
    },
    {
      icon: <BookOpen className="w-5 h-5" />,
      label: 'Manajemen Kelas',
      path: 'classes',
      roles: ['admin']
    },
    {
      icon: <UserCheck className="w-5 h-5" />,
      label: 'Izin & Sakit',
      path: 'leave-requests',
      roles: ['siswa', 'guru', 'admin']
    },
    {
      icon: <FileText className="w-5 h-5" />,
      label: 'Laporan',
      path: 'reports',
      roles: ['guru', 'admin']
    },
    {
      icon: <Clock className="w-5 h-5" />,
      label: 'Riwayat Absen',
      path: 'history',
      roles: ['siswa']
    }
  ];

  const filteredNavItems = navigationItems.filter(item => 
    item.roles.includes(user.role)
  );

  const getUserInitials = () => {
    return user.nama_lengkap
      .split(' ')
      .map(name => name.charAt(0))
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  const getRoleLabel = () => {
    switch (user.role) {
      case 'admin': return 'Administrator';
      case 'guru': return 'Guru';
      case 'siswa': return 'Siswa';
      default: return 'User';
    }
  };

  const getRoleColor = () => {
    switch (user.role) {
      case 'admin': return 'bg-red-500';
      case 'guru': return 'bg-blue-500';
      case 'siswa': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex flex-col h-full bg-white shadow-lg">
          {/* Sidebar header */}
          <div className="flex items-center justify-between p-6 border-b bg-gradient-primary">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <School className="w-6 h-6 text-white" />
              </div>
              <div className="text-white">
                <h1 className="font-bold text-lg">Sekolah Absenku</h1>
                <p className="text-sm text-white/80">Sistem Absensi</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(false)}
              className="text-white hover:bg-white/20 lg:hidden"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-1">
            {filteredNavItems.map((item) => (
              <button
                key={item.path}
                onClick={() => {
                  setCurrentPath(item.path);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left rounded-lg transition-colors duration-200 ${
                  currentPath === item.path
                    ? 'bg-blue-50 text-blue-700 border-r-2 border-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {item.icon}
                <span className="font-medium">{item.label}</span>
              </button>
            ))}
          </nav>

          {/* User info */}
          <div className="p-4 border-t bg-gray-50">
            <div className="flex items-center gap-3 mb-3">
              <Avatar className="w-10 h-10">
                <AvatarFallback className={`${getRoleColor()} text-white font-semibold`}>
                  {getUserInitials()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900 truncate">
                  {user.nama_lengkap}
                </p>
                <p className="text-sm text-gray-500">{getRoleLabel()}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="lg:ml-64 flex flex-col min-h-screen">
        {/* Header */}
        <header className="bg-white shadow-sm border-b">
          {/* Demo Mode Notice */}
          {user.login_identifier && (user.login_identifier === 'admin01' || user.login_identifier.startsWith('G00') || user.login_identifier.startsWith('2021')) && (
            <div className="bg-yellow-50 border-b border-yellow-200 px-4 py-2">
              <div className="flex items-center justify-center gap-2 text-yellow-800">
                <div className="w-4 h-4 bg-yellow-500 rounded-full flex items-center justify-center">
                  <span className="text-white text-xs font-bold">!</span>
                </div>
                <span className="text-sm font-medium">
                  Mode Demo - Beberapa fitur menggunakan data contoh karena backend belum sepenuhnya terhubung
                </span>
              </div>
            </div>
          )}
          
          <div className="flex items-center justify-between px-4 py-4">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden"
              >
                <Menu className="w-5 h-5" />
              </Button>
              <div>
                <h2 className="text-2xl font-bold text-gray-900 capitalize">
                  {currentPath === 'dashboard' ? 'Dashboard' : 
                   currentPath === 'attendance' ? 'Absensi' :
                   currentPath === 'students' ? 'Manajemen Siswa' :
                   currentPath === 'teachers' ? 'Manajemen Guru' :
                   currentPath === 'classes' ? 'Manajemen Kelas' :
                   currentPath === 'leave-requests' ? 'Izin & Sakit' :
                   currentPath === 'reports' ? 'Laporan' :
                   currentPath === 'history' ? 'Riwayat Absen' :
                   currentPath}
                </h2>
                <p className="text-gray-600">
                  Selamat datang, {user.nama_lengkap}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-gray-900">
                  {new Date().toLocaleDateString('id-ID', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </p>
                <p className="text-xs text-gray-500">
                  {new Date().toLocaleTimeString('id-ID')}
                </p>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className={`${getRoleColor()} text-white`}>
                        {getUserInitials()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end">
                  <div className="flex items-center gap-2 p-2">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className={`${getRoleColor()} text-white text-sm`}>
                        {getUserInitials()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium">{user.nama_lengkap}</p>
                      <p className="text-xs text-muted-foreground">{getRoleLabel()}</p>
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setCurrentPath('profile')}>
                    <User className="mr-2 h-4 w-4" />
                    <span>Profil</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setCurrentPath('settings')}>
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Pengaturan</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={logout} className="text-red-600">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Keluar</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Main content area */}
        <main className="flex-1 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}