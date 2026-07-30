import { create } from "zustand";
import {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
} from "../api/users";

const useUserStore = create((set) => ({
  users: [],
  selectedUser: null,
  isLoading: false,
  error: null,

  fetchUsers: async (params = {}) => {
    set({ isLoading: true, error: null });

    try {
      const result = await getUsers(params);
      set({
        users: result?.data || result || [],
        isLoading: false,
      });
      return result;
    } catch (error) {
      set({
        error: error?.message || "Erreur lors du chargement des utilisateurs",
        isLoading: false,
      });
      throw error;
    }
  },

  fetchUserById: async (id) => {
    set({ isLoading: true, error: null });

    try {
      const result = await getUserById(id);
      const user = result?.data || result;

      set({
        selectedUser: user,
        isLoading: false,
      });

      return user;
    } catch (error) {
      set({
        error: error?.message || "Erreur lors du chargement utilisateur",
        isLoading: false,
      });
      throw error;
    }
  },

  addUser: async (userData) => {
    const result = await createUser(userData);
    const user = result?.data || result;

    set((state) => ({
      users: [user, ...state.users],
    }));

    return result;
  },

  editUser: async (id, userData) => {
    const result = await updateUser(id, userData);
    const updatedUser = result?.data || result;

    set((state) => ({
      users: state.users.map((user) =>
        user.id === id ? updatedUser : user
      ),
      selectedUser:
        state.selectedUser?.id === id ? updatedUser : state.selectedUser,
    }));

    return result;
  },

  removeUser: async (id) => {
    const result = await deleteUser(id);

    set((state) => ({
      users: state.users.filter((user) => user.id !== id),
      selectedUser:
        state.selectedUser?.id === id ? null : state.selectedUser,
    }));

    return result;
  },

  clearSelectedUser: () => {
    set({ selectedUser: null });
  },

  clearError: () => {
    set({ error: null });
  },
}));

export default useUserStore;