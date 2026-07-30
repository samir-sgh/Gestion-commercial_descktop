import apiClient from './client';

export const notificationsApi = {
  getCenter: (userId = null) => apiClient.invoke('get_notifications_center', { userId: userId ? Number(userId) : null }),
  createNotification: (data) => apiClient.invoke('create_notification', { data: normalizeNotification(data) }),
  markNotificationRead: (id) => apiClient.invoke('mark_notification_read', { id: Number(id) }),
  sendMessage: (data) => apiClient.invoke('send_internal_message', { data: normalizeMessage(data) }),
  markMessageRead: (id) => apiClient.invoke('mark_internal_message_read', { id: Number(id) }),
};

const normalizeNotification = (data) => ({
  user_id: data.user_id ? Number(data.user_id) : null,
  type: data.type || 'INFO',
  titre: data.titre?.trim() || '',
  message: data.message?.trim() || null,
  module: data.module?.trim() || null,
  entity_id: data.entity_id ? Number(data.entity_id) : null,
});

const normalizeMessage = (data) => ({
  expediteur_id: Number(data.expediteur_id),
  destinataire_id: Number(data.destinataire_id),
  sujet: data.sujet?.trim() || '',
  contenu: data.contenu?.trim() || '',
});

export default notificationsApi;
