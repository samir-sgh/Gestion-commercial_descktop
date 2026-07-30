import { create } from 'zustand';

const useUIStore = create((set) => ({
  // Sidebar state
  sidebarOpen: true,
  sidebarCollapsed: false,

  // Enterprise shell state
  commandPaletteOpen: false,
  notificationsOpen: false,
  tenantSwitcherOpen: false,
  profileDrawerOpen: false,
  activeTenant: 'Entreprise principale',
  themeMode: 'light',

  // Loading states
  globalLoading: false,

  // Notifications
  notifications: [],
  unreadCount: 0,

  // Actions
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebarCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  toggleCommandPalette: () => set((state) => ({ commandPaletteOpen: !state.commandPaletteOpen })),
  setNotificationsOpen: (open) => set({ notificationsOpen: open }),
  setTenantSwitcherOpen: (open) => set({ tenantSwitcherOpen: open }),
  setProfileDrawerOpen: (open) => set({ profileDrawerOpen: open }),
  setActiveTenant: (tenant) => set({ activeTenant: tenant }),
  setThemeMode: (themeMode) => set({ themeMode }),

  setGlobalLoading: (loading) => set({ globalLoading: loading }),

  addNotification: (notification) => set((state) => ({
    notifications: [notification, ...state.notifications],
    unreadCount: state.unreadCount + 1,
  })),

  markAllRead: () => set({ unreadCount: 0 }),

  removeNotification: (id) => set((state) => ({
    notifications: state.notifications.filter((n) => n.id !== id),
  })),
}));

export default useUIStore;
