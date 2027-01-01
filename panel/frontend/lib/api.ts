import { getBasePath } from './basepath';

function getApiBase(): string {
  if (typeof window === 'undefined') return '/api';
  const base = getBasePath();
  return `${window.location.origin}${base}/api`;
}
const API_BASE = getApiBase();

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

export function setToken(token: string) {
  localStorage.setItem('token', token);
}

export function clearToken() {
  localStorage.removeItem('token');
}

function isLocalDevPreview(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    window.location.port === '3000'
  );
}

function mockLocalResponse(path: string, options: RequestInit): any | null {
  if (!isLocalDevPreview()) return null;

  if (path === '/auth/login' && options.method === 'POST') {
    try {
      const body = JSON.parse(String(options.body || '{}'));
      if (body.username === 'admin' && body.password === 'admin') {
        return { token: 'local-preview-token', username: 'admin' };
      }
      throw new Error('Invalid credentials (use admin / admin for local preview)');
    } catch (e: any) {
      throw e;
    }
  }
  if (path === '/auth/me') return { username: 'admin' };
  if (path === '/auth/check') return { needs_setup: false };

  if (path === '/dashboard') {
    return {
      total: 2,
      running_count: 2,
      stopped_count: 0,
      error_count: 0,
      instances: [
        { id: 1, name: 'Iran → Germany (GRE + Obfs)', mode: 'local', status: 'running', uptime: 14820 },
        { id: 2, name: 'Iran → Finland (ICMPv6 Fallback)', mode: 'local', status: 'running', uptime: 5210 },
      ],
    };
  }
  if (path === '/system') {
    return {
      hostname: 'hunnter-edge-ir01',
      os: 'linux',
      arch: 'amd64',
      cpus: 8,
      goroutines: 42,
      memory_mb: 34,
      go_version: 'go1.23.4',
    };
  }
  if (path === '/network/radar') {
    const jitter = +(3.4 + Math.random() * 4.2).toFixed(1);
    const cf = +(32 + Math.random() * 10).toFixed(1);
    const gg = +(40 + Math.random() * 12).toFixed(1);
    const q9 = +(44 + Math.random() * 10).toFixed(1);
    return {
      timestamp: Math.floor(Date.now() / 1000),
      avg_latency_ms: +((cf + gg + q9) / 3).toFixed(1),
      packet_loss_pct: 0,
      jitter_ms: jitter,
      status: 'optimal',
      iran_mode: 'GLOBAL_OPEN',
      rx_bytes: 1842910420,
      tx_bytes: 942184920,
      upload_kbps: +(210 + Math.random() * 140).toFixed(2),
      download_kbps: +(680 + Math.random() * 320).toFixed(2),
      cpu_pct: +(6.5 + Math.random() * 8.5).toFixed(1),
      cpu_cores: 8,
      ram_pct: +(72.4 + Math.random() * 4.8).toFixed(1),
      ram_used_mb: 647.18,
      ram_total_mb: 843.08,
      protocols: [
        { protocol: 'TCP 443 (TLS)', open: true, detail: 'Reachable' },
        { protocol: 'TCP 80 (HTTP)', open: true, detail: 'Reachable' },
        { protocol: 'UDP 53 (DNS)', open: true, detail: 'Recursive Open' },
        { protocol: 'Domestic IR', open: true, detail: 'Online' },
      ],
      targets: [
        { name: 'Cloudflare TLS', address: '1.1.1.1:443', category: 'intl_tcp', latency_ms: cf, online: true },
        { name: 'Google TLS', address: '8.8.8.8:443', category: 'intl_tcp', latency_ms: gg, online: true },
        { name: 'Cloudflare HTTP', address: '1.1.1.1:80', category: 'intl_http', latency_ms: q9, online: true },
        { name: 'Global DNS (UDP 53)', address: '1.1.1.1:53', category: 'dns', latency_ms: cf + 4, online: true },
        { name: 'Domestic IR (Arvan)', address: '185.143.232.253:443', category: 'domestic', latency_ms: 8.0, online: true },
      ],
    };
  }
  if (path === '/instances' && (!options.method || options.method === 'GET')) {
    return [
      {
        id: 1, name: 'Iran → Germany (GRE + Obfs)', mode: 'local', status: 'running', uptime: 14820,
        send_transport: 'gre', recv_transport: 'gre', listen_addr: '127.0.0.1:5000',
        remote_addr: '203.0.113.10', remote_port: 8090, recv_port: 5001, spoof_ip: '198.51.100.42',
        spoof_port: 443, mtu: 1380, dup_packets: 1, obfuscate_key: 'hunnter-secret', pad_min: 16, pad_max: 64,
      },
      {
        id: 2, name: 'Iran → Finland (ICMPv6 Fallback)', mode: 'local', status: 'running', uptime: 5210,
        send_transport: 'icmpv6', recv_transport: 'esp', listen_addr: '127.0.0.1:5002',
        remote_addr: '203.0.113.20', remote_port: 8090, recv_port: 5003, spoof_ip: '198.51.100.88',
        spoof_port: 443, mtu: 1380, dup_packets: 2, obfuscate_key: '', pad_min: 0, pad_max: 0,
      },
    ];
  }
  if (path.startsWith('/instances/') && path.endsWith('/spoof-ips')) {
    return { content: '198.51.100.42\n198.51.100.0/28', count: 17 };
  }
  if (path.startsWith('/instances/')) {
    return {
      instance: {
        id: 1, name: 'Iran → Germany (GRE + Obfs)', mode: 'local',
        send_transport: 'gre', recv_transport: 'gre', listen_addr: '127.0.0.1:5000',
        remote_addr: '203.0.113.10', remote_port: 8090, recv_port: 5001, spoof_ip: '198.51.100.42',
        spoof_port: 443, peer_spoof_ip: '', xdp_interface: 'eth0', mtu: 1380, dup_packets: 1,
        obfuscate_key: 'hunnter-secret', pad_min: 16, pad_max: 64,
      },
      status: 'running',
      uptime: 14820,
      error: '',
    };
  }
  if (path === '/tester/status') {
    return { status: 'idle', total_ips: 0, tested_ips: 0, passed_ips: 0, progress: 0 };
  }
  if (path === '/tester/results') {
    return { results: [] };
  }
  return { ok: true };
}

async function request(path: string, options: RequestInit = {}): Promise<any> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (err) {
    const mock = mockLocalResponse(path, options);
    if (mock !== null) return mock;
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if ((res.status === 404 || !contentType.includes('application/json')) && isLocalDevPreview()) {
    const mock = mockLocalResponse(path, options);
    if (mock !== null) return mock;
  }

  if (res.status === 401) {
    clearToken();
    if (typeof window !== 'undefined') window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Auth
export const api = {
  checkAuth: () => request('/auth/check'),
  login: (username: string, password: string) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  setup: (username: string, password: string) =>
    request('/auth/setup', { method: 'POST', body: JSON.stringify({ username, password }) }),
  me: () => request('/auth/me'),

  // Dashboard
  dashboard: () => request('/dashboard'),
  system: () => request('/system'),
  networkRadar: () => request('/network/radar'),

  // Tunnel Instances
  listInstances: () => request('/instances'),
  createInstance: (data: any) => request('/instances', { method: 'POST', body: JSON.stringify(data) }),
  getInstance: (id: number) => request(`/instances/${id}`),
  updateInstance: (id: number, data: any) => request(`/instances/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteInstance: (id: number) => request(`/instances/${id}`, { method: 'DELETE' }),

  // Instance Control
  instanceStart: (id: number) => request(`/instances/${id}/start`, { method: 'POST' }),
  instanceStop: (id: number) => request(`/instances/${id}/stop`, { method: 'POST' }),
  instanceRestart: (id: number) => request(`/instances/${id}/restart`, { method: 'POST' }),
  instanceStatus: (id: number) => request(`/instances/${id}/status`),

  // Instance Spoof IPs
  getInstanceSpoofIPs: (id: number) => request(`/instances/${id}/spoof-ips`),
  setInstanceSpoofIPs: (id: number, content: string) =>
    request(`/instances/${id}/spoof-ips`, { method: 'PUT', body: JSON.stringify({ content }) }),

  // Tester
  testerStart: (data: any) => request('/tester/start', { method: 'POST', body: JSON.stringify(data) }),
  testerStatus: () => request('/tester/status'),
  testerStop: () => request('/tester/stop', { method: 'POST' }),
  testerResults: () => request('/tester/results'),
  testerDownloadUrl: () => `${API_BASE}/tester/download?token=${getToken()}`,
  testerUpload: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/tester/upload`, {
      method: 'POST',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  },

  // Settings, Domain/HTTPS, Backup/Restore & Online Updates
  changePassword: (oldPassword: string, newPassword: string) =>
    request('/settings/password', { method: 'PUT', body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }) }),
  getPanelSettings: () => request('/settings/panel'),
  savePanelSettings: (data: { domain: string; ssl_cert: string; ssl_key: string; ssl_cert_pem?: string; ssl_key_pem?: string }) =>
    request('/settings/panel', { method: 'PUT', body: JSON.stringify(data) }),
  backupDownloadUrl: () => `${API_BASE}/settings/backup?token=${getToken()}`,
  restoreBackup: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/settings/restore`, {
      method: 'POST',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Restore failed');
    return data;
  },
  checkUpdate: () => request('/settings/update/check'),
  applyUpdate: () => request('/settings/update/apply', { method: 'POST' }),
  getTelegramSettings: () => request('/settings/telegram'),
  saveTelegramSettings: (data: { bot_token: string; chat_id: string; channel?: string; alerts_enabled: boolean }) =>
    request('/settings/telegram', { method: 'PUT', body: JSON.stringify(data) }),
  testTelegramAlert: () => request('/settings/telegram/test', { method: 'POST' }),
};
