import { invoke } from '@tauri-apps/api/core';

const permissionsApi = {
  getMatrix: () => invoke('get_permissions_matrix'),
  getRolePermissions: (role) => invoke('get_role_permissions', { role }),
  updateRolePermissions: (role, permissions) => invoke('update_role_permissions', { data: { role, permissions } }),
};

export default permissionsApi;
