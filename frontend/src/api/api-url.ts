export function apiUrl(path: string): string {
  if (!path.startsWith('/api/') || path.startsWith('//') || path.includes('\\')) {
    throw new Error('API requests must use a root-relative /api path.')
  }

  const configuredApiOrigin = import.meta.env.VITE_API_BASE_URL?.trim() ?? ''
  if (configuredApiOrigin.length === 0) {
    return path
  }

  let parsedOrigin: URL
  try {
    parsedOrigin = new URL(configuredApiOrigin)
  } catch {
    throw new Error('VITE_API_BASE_URL must be an HTTP(S) origin.')
  }

  if (
    !['http:', 'https:'].includes(parsedOrigin.protocol) ||
    parsedOrigin.origin !== configuredApiOrigin.replace(/\/$/, '') ||
    parsedOrigin.username.length > 0 ||
    parsedOrigin.password.length > 0
  ) {
    throw new Error('VITE_API_BASE_URL must be an HTTP(S) origin.')
  }

  return `${parsedOrigin.origin}${path}`
}
