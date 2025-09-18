const stripTrailingSlash = (value: string) => value.replace(/\/$/, '');

const backendBaseFromEnv = (() => {
  const host = import.meta.env.VITE_BACKEND_HOST?.toString().trim();
  if (!host) {
    return null;
  }

  const protocol = (import.meta.env.VITE_BACKEND_PROTOCOL ?? 'https')
    .toString()
    .replace(/:$/, '');
  const port = import.meta.env.VITE_BACKEND_PORT?.toString().trim();
  const portSegment = port ? ':' + port : '';
  return protocol + '//' + host + portSegment;
})();

const runtimeDefaultBackend = (() => {
  if (typeof window === 'undefined') {
    return 'http://localhost:4000';
  }
  const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
  const host = window.location.hostname || 'localhost';
  const port = import.meta.env.VITE_DEFAULT_BACKEND_PORT
    ? String(import.meta.env.VITE_DEFAULT_BACKEND_PORT)
    : '4000';
  return protocol + '//' + host + ':' + port;
})();

const fallbackBackendBase = backendBaseFromEnv ?? runtimeDefaultBackend;

export const API_BASE_URL = stripTrailingSlash(
  import.meta.env.VITE_API_BASE_URL || fallbackBackendBase
);

export const SOCKET_BASE_URL = stripTrailingSlash(
  import.meta.env.VITE_SOCKET_BASE_URL || backendBaseFromEnv || fallbackBackendBase
);

export const TURN_TIMEOUT_MS = Number(import.meta.env.VITE_TURN_TIMEOUT_MS || 25000);
