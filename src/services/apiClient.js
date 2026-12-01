export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export async function apiRequest(endpoint, options = {}) {
  const { headers = {}, body, ...rest } = options
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...rest,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body && !isFormData && typeof body !== 'string' ? JSON.stringify(body) : body,
  })

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({}))
    throw new Error(errorPayload.message || `Request failed (${response.status})`)
  }

  if (response.status === 204) return null
  return response.json()
}
