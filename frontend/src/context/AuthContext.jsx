import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import apiClient from '../services/apiClient';
import LogoutConfirmModal from '../components/common/LogoutConfirmModal';

export const AuthContext = createContext(null);

const readStoredSession = () => {
  const savedToken =
    localStorage.getItem('accessToken') ||
    sessionStorage.getItem('accessToken');
  const savedUser =
    localStorage.getItem('currentUser') ||
    sessionStorage.getItem('currentUser');

  if (!savedToken || !savedUser) {
    return { token: null, user: null };
  }

  try {
    return { token: savedToken, user: JSON.parse(savedUser) };
  } catch (error) {
    console.error('Lỗi phân tích dữ liệu user đã lưu:', error);
    localStorage.removeItem('accessToken');
    localStorage.removeItem('currentUser');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('currentUser');
    return { token: null, user: null };
  }
};

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(readStoredSession);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const { user, token } = session;

  useEffect(() => {
    const handleSessionExpired = () => {
      setSession({ token: null, user: null });
    };

    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => window.removeEventListener('auth:session-expired', handleSessionExpired);
  }, []);

  const handleLogin = useCallback((loginData, rememberMe = true) => {
    const { accessToken, user: userInfo } = loginData;
    const storage = rememberMe ? localStorage : sessionStorage;
    const otherStorage = rememberMe ? sessionStorage : localStorage;

    otherStorage.removeItem('accessToken');
    otherStorage.removeItem('currentUser');

    storage.setItem('accessToken', accessToken);
    storage.setItem('currentUser', JSON.stringify(userInfo));

    setSession({ token: accessToken, user: userInfo });
  }, []);

  // Thực hiện đăng xuất ngay lập tức (xóa token và gọi API)
  const forceLogout = useCallback(() => {
    apiClient.post('/auth/logout').catch(() => { });
    localStorage.removeItem('accessToken');
    localStorage.removeItem('currentUser');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('currentUser');

    setSession({ token: null, user: null });
  }, []);

  // Mở modal xác nhận đăng xuất khi người dùng click
  const handleLogout = useCallback(() => {
    setIsLogoutModalOpen(true);
  }, []);

  // Người dùng xác nhận đăng xuất trên modal
  const confirmLogout = useCallback(() => {
    setIsLogoutModalOpen(false);
    forceLogout();
  }, [forceLogout]);

  // Người dùng bấm Hủy trên modal
  const cancelLogout = useCallback(() => {
    setIsLogoutModalOpen(false);
  }, []);

  const handleUpdateUser = useCallback((newUserData) => {
    setSession((prev) => {
      const merged = { ...prev.user, ...newUserData };
      // Ghi vào đúng nơi đã lưu phiên để vẫn giữ lựa chọn "Ghi nhớ đăng nhập".
      const storage = localStorage.getItem('currentUser') ? localStorage : sessionStorage;
      storage.setItem('currentUser', JSON.stringify(merged));
      return { ...prev, user: merged };
    });
  }, []);

  const value = useMemo(() => ({
    user,
    token,
    isAuthenticated: Boolean(token),
    isLoading: false,
    login: handleLogin,
    logout: handleLogout,
    forceLogout,
    confirmLogout,
    cancelLogout,
    openLogoutModal: handleLogout,
    updateUser: handleUpdateUser,
  }), [user, token, handleLogin, handleLogout, forceLogout, confirmLogout, cancelLogout, handleUpdateUser]);

  return (
    <AuthContext.Provider value={value}>
      {children}
      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onConfirm={confirmLogout}
        onCancel={cancelLogout}
      />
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