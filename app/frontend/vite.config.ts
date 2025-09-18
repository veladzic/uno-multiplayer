import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const buildBackendTarget = () => {
  const explicitUrl = process.env.VITE_BACKEND_URL?.trim();
  if (explicitUrl) {
    return explicitUrl;
  }

  const host = process.env.VITE_BACKEND_HOST?.trim();
  if (host) {
    const protocol = (process.env.VITE_BACKEND_PROTOCOL ?? 'http').replace(/:$/, '');
    const port = process.env.VITE_BACKEND_PORT?.trim();
    const portSegment = port ? `:${port}` : '';
    return `${protocol}://${host}${portSegment}`;
  }

  return 'http://localhost:4000';
};

const backendTarget = buildBackendTarget();
console.log('vite proxy target:', backendTarget);

const parseAllowedHosts = (value?: string) =>
  value?.split(',').map((item) => item.trim()).filter(Boolean) ?? [];

const allowedHostsFromEnv = parseAllowedHosts(process.env.VITE_ALLOWED_HOSTS);
const defaultAllowedHosts = ['localhost', '127.0.0.1', 'uno.veladzic.site'];
const allowedHosts = allowedHostsFromEnv.length > 0 ? allowedHostsFromEnv : defaultAllowedHosts;

const proxyConfig = {
  '/api': {
    target: backendTarget,
    changeOrigin: true
  },
  '/socket.io': {
    target: backendTarget,
    changeOrigin: true,
    ws: true
  }
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: proxyConfig,
    allowedHosts
  },
  preview: {
    host: true,
    port: 5173,
    proxy: proxyConfig,
    allowedHosts
  }
});
