import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { AUTH } from "@/config/constants";
import { clearStoredToken, getStoredToken, setStoredToken } from "@/lib/api/client";
import { queryClient } from "@/app/queryClient";
import type { User } from "@/lib/schemas/auth.schema";

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;

  setAuth: (user: User, token: string) => void;
  setUser: (user: User) => void;
  logout: () => void;
  setHydrated: (hydrated: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: getStoredToken(),
      isAuthenticated: !!getStoredToken(),
      isHydrated: false,

      setAuth: (user, token) => {
        setStoredToken(token);
        queryClient.clear();
        set({
          user,
          token,
          isAuthenticated: true,
        });
      },

      setUser: (user) => {
        set({ user });
      },

      logout: () => {
        clearStoredToken();
        queryClient.clear();
        set({
          user: null,
          token: null,
          isAuthenticated: false,
        });
      },

      setHydrated: (hydrated) => {
        set({ isHydrated: hydrated });
      },
    }),
    {
      name: "webguard-auth",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);

export const selectUser = (state: AuthState) => state.user;
export const selectIsAuthenticated = (state: AuthState) => state.isAuthenticated;
export const selectToken = (state: AuthState) => state.token;