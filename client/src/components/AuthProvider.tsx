import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { trpc } from '@/utils/trpc';
import type { User } from '../../../server/src/schema';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (loginIdentifier: string, password: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
  }, []);

  const login = useCallback(async (loginIdentifier: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      
      // STUB IMPLEMENTATION: Since backend auth is not implemented yet,
      // we'll create mock authentication for demo purposes
      const mockUsers = {
        'admin01': { id: 1, role: 'admin', login_identifier: 'admin01', nama_lengkap: 'Administrator' },
        'G001': { id: 2, role: 'guru', login_identifier: 'G001', nama_lengkap: 'Budi Santoso' },
        '2021001': { id: 3, role: 'siswa', login_identifier: '2021001', nama_lengkap: 'Ahmad Fauzi' },
        '2021002': { id: 4, role: 'siswa', login_identifier: '2021002', nama_lengkap: 'Siti Aisyah' }
      };

      const validPasswords = {
        'admin01': 'admin123',
        'G001': 'guru123',
        '2021001': 'siswa123',
        '2021002': 'siswa123'
      };

      if (mockUsers[loginIdentifier as keyof typeof mockUsers] && validPasswords[loginIdentifier as keyof typeof validPasswords] === password) {
        const user = mockUsers[loginIdentifier as keyof typeof mockUsers];
        const mockToken = `mock_token_${user.id}_${Date.now()}`;
        
        setUser(user as any);
        setToken(mockToken);
        localStorage.setItem('auth_token', mockToken);
        localStorage.setItem('auth_user', JSON.stringify(user));
        return true;
      }

      // Try actual API call as fallback
      const response = await trpc.auth.login.mutate({
        login_identifier: loginIdentifier,
        password: password,
      });

      if (response.success && response.user && response.token) {
        setUser(response.user);
        setToken(response.token);
        localStorage.setItem('auth_token', response.token);
        localStorage.setItem('auth_user', JSON.stringify(response.user));
        return true;
      }
      return false;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const verifyToken = useCallback(async (savedToken: string) => {
    try {
      // STUB IMPLEMENTATION: For demo purposes, accept mock tokens
      if (savedToken.startsWith('mock_token_')) {
        return true;
      }
      
      const response = await trpc.auth.verifyToken.query({ token: savedToken });
      if (response.success && response.user) {
        setUser(response.user);
        setToken(savedToken);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Token verification error:', error);
      return false;
    }
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      const savedToken = localStorage.getItem('auth_token');
      const savedUser = localStorage.getItem('auth_user');

      if (savedToken && savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser) as User;
          const isValid = await verifyToken(savedToken);
          
          if (isValid) {
            setUser(parsedUser);
            setToken(savedToken);
          } else {
            logout();
          }
        } catch (error) {
          console.error('Error parsing saved user:', error);
          logout();
        }
      }
      setIsLoading(false);
    };

    checkAuth();
  }, [logout, verifyToken]);

  const isAuthenticated = !!user && !!token;

  const value: AuthContextType = {
    user,
    token,
    isLoading,
    login,
    logout,
    isAuthenticated,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}