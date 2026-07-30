import { invoke } from "@tauri-apps/api/core";

const apiClient = {
  invoke: async (command, payload = {}) => {
    try {
      return await invoke(command, payload);
    } catch (error) {
      console.error(`Tauri command error: ${command}`, error);
      const enriched = new Error(error?.message || error?.data || String(error));
      enriched.data = error?.data;
      enriched.original = error;
      throw enriched;
    }
  },
};

export default apiClient;
