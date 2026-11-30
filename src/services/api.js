const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')
const ACCESS_TOKEN_KEY = 'lab6_access_token'
const REFRESH_TOKEN_KEY = 'lab6_refresh_token'

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function saveTokens(tokens) {
  if (!tokens?.access_token || !tokens?.refresh_token) {
    throw new Error('The API did not return both authentication tokens.')
  }

  sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token)
  sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token)
}

export function hasSession() {
  return Boolean(sessionStorage.getItem(ACCESS_TOKEN_KEY))
}

export function clearSession() {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY)
  sessionStorage.removeItem(REFRESH_TOKEN_KEY)
}

async function send(path, { method = 'GET', body, authenticated = true } = {}) {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_BASE_URL is not configured.')
  }

  const headers = {
    Accept: 'application/json',
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (authenticated) {
    const token = sessionStorage.getItem(ACCESS_TOKEN_KEY)
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const contentType = response.headers.get('content-type') || ''
  let data

  if (contentType.includes('application/json')) {
    data = await response.json()
  } else {
    const responseText = await response.text()
    throw new ApiError(
      response.ok
        ? 'The API returned a response that was not JSON.'
        : `API request failed with HTTP ${response.status}: ${responseText.slice(0, 200)}`,
      response.status,
    )
  }

  if (!response.ok) {
    throw new ApiError(
      data.error || data.message || `API request failed with HTTP ${response.status}.`,
      response.status,
    )
  }

  return data
}

async function request(path, options, allowRefresh = true) {
  try {
    return await send(path, options)
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || !options?.authenticated || !allowRefresh) {
      if (error instanceof ApiError && error.status === 401) {
        clearSession()
      }
      throw error
    }

    const refreshToken = sessionStorage.getItem(REFRESH_TOKEN_KEY)
    if (!refreshToken) {
      clearSession()
      throw error
    }

    try {
      const refreshed = await send('/api/refresh', {
        method: 'POST',
        body: { refresh_token: refreshToken },
        authenticated: false,
      })

      saveTokens(refreshed.tokens)
      return await request(path, options, false)
    } catch (refreshError) {
      clearSession()
      throw refreshError
    }
  }
}

export async function login(username, password) {
  const response = await request(
    '/api/login',
    {
      method: 'POST',
      body: { username, password },
      authenticated: false,
    },
    false,
  )

  saveTokens(response.tokens)
  return response
}

export function getProducts() {
  return request('/api/products', { authenticated: true })
}

export function createProduct(product) {
  return request('/api/products', {
    method: 'POST',
    body: product,
    authenticated: true,
  })
}

export function updateProduct(id, product) {
  return request(`/api/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: product,
    authenticated: true,
  })
}

export function deleteProduct(id) {
  return request(`/api/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    authenticated: true,
  })
}

export async function logout() {
  const refreshToken = sessionStorage.getItem(REFRESH_TOKEN_KEY)

  try {
    if (refreshToken) {
      await send('/api/logout', {
        method: 'POST',
        body: { refresh_token: refreshToken },
        authenticated: false,
      })
    }
  } finally {
    clearSession()
  }
}
