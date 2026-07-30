import { create } from "zustand";

const useSessionStore = create((set, get) => ({
  isAppReady: false,
  isOnline: true,
  currentPage: null,
  lastSyncAt: null,

  setAppReady: (value) => {
    set({ isAppReady: value });
  },

  setOnline: (value) => {
    set({ isOnline: value });
  },

  setCurrentPage: (page) => {
    set({ currentPage: page });
  },

  setLastSyncAt: () => {
    set({ lastSyncAt: new Date().toISOString() });
  },

  resetSession: () => {
    set({
      isAppReady: false,
      isOnline: true,
      currentPage: null,
      lastSyncAt: null,
    });
  },
}));

export default useSessionStore;