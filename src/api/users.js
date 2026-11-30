import { fetchApi } from './client.js';

export function getUsers() {
  return fetchApi('/api/admin/users');
}

export function fetchUserAccessContext(userId) {
  return fetchApi(`/api/admin/users/${encodeURIComponent(userId)}/access-context`);
}

export function createUser(payload) {
  return fetchApi('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUser(id, payload) {
  return fetchApi(`/api/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteUser(id) {
  return fetchApi(`/api/admin/users/${id}`, {
    method: 'DELETE',
  });
}

export function deleteUsers(ids) {
  return fetchApi('/api/admin/users/bulk-delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

export async function fetchUserConnectBillingStatement(userId) {
  const data = await fetchApi(`/api/admin/users/${userId}/connect-billing-statement`);
  return Array.isArray(data?.entries) ? data.entries : [];
}

export async function fetchUserSavedPaymentMethods(userId) {
  return fetchApi(`/api/admin/users/${userId}/saved-payment-methods`);
}

export async function fetchUserTransactions(userId) {
  const data = await fetchApi(`/api/admin/users/${userId}/transactions`);
  return Array.isArray(data) ? data : [];
}
