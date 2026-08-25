import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService, TOKEN_KEY, USER_KEY } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);

    const initAuth = async () => {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      const storedUser = authService.getCurrentUser();

      if (storedToken && storedUser) {
        try {
          // Strictly verify the token with the server
          const verifiedUser = await authService.getMe();
          if (verifiedUser && verifiedUser.id) {
            setUser(verifiedUser);
          } else {
            await authService.logout();
            setUser(null);
          }
        } catch (err) {
          console.warn('Session verification failed on startup. Clearing stale credentials:', err?.message);
          await authService.logout();
          setUser(null);
        }
      } else {
        await authService.logout();
        setUser(null);
      }
      setLoading(false);
    };

    initAuth();

    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, []);

  const login = async (email, password) => {
    try {
      const loggedUser = await authService.login(email, password);
      setUser(loggedUser);
      return { success: true, user: loggedUser };
    } catch (err) {
      await authService.logout();
      setUser(null);
      return { success: false, error: err.message || 'Login failed' };
    }
  };

  const loginWithOtp = async (phone, otp, portalRole = 'citizen') => {
    try {
      const loggedUser = await authService.loginWithWhatsAppOTP(phone, otp, portalRole);
      setUser(loggedUser);
      return { success: true, user: loggedUser };
    } catch (err) {
      await authService.logout();
      setUser(null);
      return { success: false, error: err.message || 'OTP verification failed' };
    }
  };

  const register = async (userData) => {
    try {
      const res = await authService.register(userData);
      return { success: true, data: res };
    } catch (err) {
      return { success: false, error: err.message || 'Registration failed' };
    }
  };

  const registerWithOtp = async (payload) => {
    try {
      const newUser = await authService.registerWithVerifiedPhone(payload);
      setUser(newUser);
      return { success: true, user: newUser };
    } catch (err) {
      return { success: false, error: err.message || 'Registration failed' };
    }
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  const updateUser = async (updatedData) => {
    if (!user) return;
    try {
      const updated = await authService.updateProfile(user.id, updatedData);
      setUser(updated);
      return { success: true, user: updated };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to update profile' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        loginWithOtp,
        register,
        registerWithOtp,
        logout,
        updateUser,
        loading,
        isAuthenticated: !!user
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
