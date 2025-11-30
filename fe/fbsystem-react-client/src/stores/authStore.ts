import { jwtDecode } from 'jwt-decode';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';


interface UserInfo {
    username: string;
    roles: string[];
}

interface AuthState {
  token: string | null;
  userInfo: UserInfo | null;
  setToken: (token: string) => void;
  clearToken: () => void;
}

const decodeToken = (token: string): UserInfo | null => {
    try {
        const decoded: { 
            "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name": string;
            "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": string | string[]; 
         } = jwtDecode(token);

        const roles = typeof decoded["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] === 'string'
                      ? [decoded["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"]]
                      : decoded["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] || [];

        return {
            username: decoded["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"],
            roles: roles
        };
    } catch (error) {
        console.error("Lỗi giải mã token:", error);
        return null;
    }
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      userInfo: null, // Khởi tạo userInfo là null
      setToken: (token) => {
          const userInfo = decodeToken(token); // Giải mã khi set token
          set({ token, userInfo });
      },
      clearToken: () => set({ token: null, userInfo: null }), // Xóa cả userInfo khi logout
    }),
    {
      name: 'auth-storage',
    }
  )
);