import apiClient from "./client";

export const getUsers = (params = {}) =>
  apiClient.invoke("get_users", { params });

export const getUserById = (id) =>
  apiClient.invoke("get_user_by_id", { id });

export const createUser = (userData) =>
  apiClient.invoke("create_user", { userData });

export const updateUser = (id, userData) =>
  apiClient.invoke("update_user", { id, userData });

export const deleteUser = (id) =>
  apiClient.invoke("delete_user", { id });