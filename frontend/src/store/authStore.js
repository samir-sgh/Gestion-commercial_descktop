import { create } from "zustand";
import authApi from "../api/auth";
import permissionsApi from "../api/permissions";

const loadPermissions = async (role) => {
  if (!role) return [];
  try {
    const res = await permissionsApi.getRolePermissions(role);
    return res?.data || [];
  } catch (error) {
    console.error(error);
    return [];
  }
};

const useAuthStore = create((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  permissions: [],

  login: async (email, password) => {
    const result = await authApi.login(email, password);

    const user = result?.user || result?.data?.user || result;
    const permissions = await loadPermissions(user?.role);

    localStorage.setItem("desktopUser", JSON.stringify({ ...user, permissions }));

    set({
      user: { ...user, permissions },
      isAuthenticated: true,
      isLoading: false,
      permissions,
    });

    return result;
  },

  logout: async () => {
    try {
      await authApi.logout();
    } catch (error) {
      console.error(error);
    } finally {
      localStorage.removeItem("desktopUser");

      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        permissions: [],
      });
    }
  },

  fetchCurrentUser: async () => {
    try {
      const savedUser = localStorage.getItem("desktopUser");

      if (savedUser) {
        const user = JSON.parse(savedUser);
        const permissions = user?.permissions?.length ? user.permissions : await loadPermissions(user?.role);

        set({
          user: { ...user, permissions },
          isAuthenticated: true,
          isLoading: false,
          permissions,
        });

        return;
      }

      // Timeout safety to prevent infinite white screen if Tauri IPC hangs
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Auth timeout')), 4000)
      );

      const result = await Promise.race([authApi.me(), timeoutPromise]);
      const user = result?.user || result?.data || result;

      if (!user) {
        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          permissions: [],
        });
        return;
      }

      const permissions = await loadPermissions(user?.role);
      localStorage.setItem("desktopUser", JSON.stringify({ ...user, permissions }));

      set({
        user: { ...user, permissions },
        isAuthenticated: true,
        isLoading: false,
        permissions,
      });
    } catch (error) {
      localStorage.removeItem("desktopUser");

      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        permissions: [],
      });
    }
  },

  updateProfile: async (profileData) => {
    const result = await authApi.updateProfile(profileData);
    const user = result?.user || result?.data || result;
    const permissions = await loadPermissions(user?.role);

    localStorage.setItem("desktopUser", JSON.stringify({ ...user, permissions }));

    set({
      user: { ...user, permissions },
      permissions,
    });

    return result;
  },

  setCurrentUser: async (user) => {
    const permissions = await loadPermissions(user?.role);
    localStorage.setItem("desktopUser", JSON.stringify({ ...user, permissions }));

    set({
      user: { ...user, permissions },
      isAuthenticated: true,
      permissions,
    });
  },

  refreshPermissions: async () => {
    const { user } = get();
    const permissions = await loadPermissions(user?.role);
    const nextUser = { ...user, permissions };
    localStorage.setItem("desktopUser", JSON.stringify(nextUser));
    set({ user: nextUser, permissions });
  },

  changePassword: async (currentPassword, newPassword) => {
    return await authApi.changePassword(currentPassword, newPassword);
  },

  hasRole: (role) => {
    const { user } = get();
    return user?.role === role;
  },

  hasAnyRole: (...roles) => {
    const { user } = get();
    return roles.includes(user?.role);
  },

  hasPermission: (permission) => {
    if (!permission) return true;
    const { permissions } = get();
    return permissions.includes(permission);
  },
}));

export default useAuthStore;
