import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  BookOpen, 
  GraduationCap, 
  Users, 
  Clock, 
  Calendar, 
  CheckCircle,
  School,
  User,
  Key
} from 'lucide-react';
import { useAuth } from './AuthProvider';

export function LoginPage() {
  const { login, isLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('admin');
  const [formData, setFormData] = useState({
    loginIdentifier: '',
    password: ''
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (field: keyof typeof formData) => (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setFormData(prev => ({ ...prev, [field]: e.target.value }));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!formData.loginIdentifier || !formData.password) {
      setError('Semua field harus diisi');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const success = await login(formData.loginIdentifier, formData.password);
      if (!success) {
        setError('Login gagal. Periksa username/NIP/NIS dan password Anda.');
      }
    } catch (error) {
      setError('Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPlaceholder = () => {
    switch (activeTab) {
      case 'admin': return 'Username Admin';
      case 'guru': return 'NIP';
      case 'siswa': return 'NIS';
      default: return 'Login ID';
    }
  };

  const getRoleLabel = () => {
    switch (activeTab) {
      case 'admin': return 'Administrator';
      case 'guru': return 'Guru';
      case 'siswa': return 'Siswa';
      default: return 'User';
    }
  };

  const getRoleIcon = () => {
    switch (activeTab) {
      case 'admin': return <User className="w-5 h-5" />;
      case 'guru': return <GraduationCap className="w-5 h-5" />;
      case 'siswa': return <Users className="w-5 h-5" />;
      default: return <User className="w-5 h-5" />;
    }
  };

  return (
    <div className="min-h-screen bg-school-pattern flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-8 items-center">
        {/* Left side - Hero section */}
        <div className="text-center lg:text-left text-white space-y-6 animate-fade-in">
          <div className="flex items-center justify-center lg:justify-start gap-3 mb-8">
            <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-sm">
              <School className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl lg:text-4xl font-bold">Sekolah Absenku</h1>
          </div>
          
          <div className="space-y-4">
            <h2 className="text-2xl lg:text-3xl font-semibold leading-tight">
              Sistem Absensi Sekolah Modern
            </h2>
            <p className="text-lg text-white/80 leading-relaxed">
              Platform digital untuk mengelola kehadiran siswa dengan mudah, praktis, dan akurat. 
              Dapatkan laporan real-time dan tingkatkan efisiensi administrasi sekolah.
            </p>
          </div>

          {/* Features grid */}
          <div className="grid grid-cols-2 gap-4 mt-8">
            <div className="flex items-center gap-3 p-4 bg-white/10 rounded-xl backdrop-blur-sm hover-glass animate-float">
              <Clock className="w-6 h-6 text-green-300" />
              <span className="text-sm font-medium">Absen Real-time</span>
            </div>
            <div className="flex items-center gap-3 p-4 bg-white/10 rounded-xl backdrop-blur-sm hover-glass animate-float" style={{animationDelay: '0.5s'}}>
              <Calendar className="w-6 h-6 text-blue-300" />
              <span className="text-sm font-medium">Laporan Lengkap</span>
            </div>
            <div className="flex items-center gap-3 p-4 bg-white/10 rounded-xl backdrop-blur-sm hover-glass animate-float" style={{animationDelay: '1s'}}>
              <CheckCircle className="w-6 h-6 text-yellow-300" />
              <span className="text-sm font-medium">Mudah Digunakan</span>
            </div>
            <div className="flex items-center gap-3 p-4 bg-white/10 rounded-xl backdrop-blur-sm hover-glass animate-float" style={{animationDelay: '1.5s'}}>
              <BookOpen className="w-6 h-6 text-purple-300" />
              <span className="text-sm font-medium">Multi-Platform</span>
            </div>
          </div>

          {/* Demo credentials */}
          <div className="mt-8 p-4 bg-white/10 rounded-xl backdrop-blur-sm">
            <h3 className="font-semibold mb-3 text-center">Demo Login:</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
              <div className="text-center">
                <div className="font-medium">Admin</div>
                <div className="text-white/70">admin01 / admin123</div>
              </div>
              <div className="text-center">
                <div className="font-medium">Guru</div>
                <div className="text-white/70">G001 / guru123</div>
              </div>
              <div className="text-center">
                <div className="font-medium">Siswa</div>
                <div className="text-white/70">2021001 / siswa123</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Login form */}
        <div className="w-full max-w-md mx-auto animate-slide-in">
          <Card className="glass-card shadow-2xl">
            <CardHeader className="text-center pb-4">
              <div className="mx-auto w-16 h-16 bg-gradient-primary rounded-full flex items-center justify-center mb-4">
                <Key className="w-8 h-8 text-white" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-800">
                Masuk ke Sistem
              </CardTitle>
              <CardDescription className="text-gray-600">
                Pilih role Anda dan masukkan kredensial untuk melanjutkan
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-3 mb-6">
                  <TabsTrigger value="admin" className="text-xs">
                    <User className="w-4 h-4 mr-1" />
                    Admin
                  </TabsTrigger>
                  <TabsTrigger value="guru" className="text-xs">
                    <GraduationCap className="w-4 h-4 mr-1" />
                    Guru
                  </TabsTrigger>
                  <TabsTrigger value="siswa" className="text-xs">
                    <Users className="w-4 h-4 mr-1" />
                    Siswa
                  </TabsTrigger>
                </TabsList>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="loginIdentifier" className="flex items-center gap-2">
                      {getRoleIcon()}
                      {getRoleLabel()}
                    </Label>
                    <Input
                      id="loginIdentifier"
                      type="text"
                      placeholder={getPlaceholder()}
                      value={formData.loginIdentifier}
                      onChange={handleInputChange('loginIdentifier')}
                      className="h-12 text-lg"
                      disabled={isSubmitting}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password" className="flex items-center gap-2">
                      <Key className="w-4 h-4" />
                      Password
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Masukkan password"
                      value={formData.password}
                      onChange={handleInputChange('password')}
                      className="h-12 text-lg"
                      disabled={isSubmitting}
                      required
                    />
                  </div>

                  {error && (
                    <Alert className="border-red-200 bg-red-50">
                      <AlertDescription className="text-red-800">
                        {error}
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    className="w-full h-12 text-lg font-semibold bg-gradient-primary hover:opacity-90 transition-all duration-300"
                    disabled={isSubmitting || isLoading}
                  >
                    {isSubmitting || isLoading ? (
                      <div className="flex items-center gap-2">
                        <div className="loading-spinner"></div>
                        Memverifikasi...
                      </div>
                    ) : (
                      `Masuk sebagai ${getRoleLabel()}`
                    )}
                  </Button>
                </form>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}