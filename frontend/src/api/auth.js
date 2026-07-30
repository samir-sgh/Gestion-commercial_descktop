import apiClient from "./client";

const authApi = {
  login: (email, password) =>
    apiClient.invoke("login", { email, password }),

  logout: () =>
    apiClient.invoke("logout"),

  me: () =>
    apiClient.invoke("get_current_user"),

  updateProfile: (profileData) =>
    apiClient.invoke("update_profile", { profileData }),

  changePassword: (currentPassword, newPassword) =>
    apiClient.invoke("change_password", {
      currentPassword,
      newPassword,
    }),
};

export default authApi;