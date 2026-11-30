const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function request(path, { method = 'GET', body, timeoutMs = 90000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      method,
      headers: JSON_HEADERS,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { msg: text }; }
    if (!res.ok) {
      const err = new Error(data?.msg || `请求失败（HTTP ${res.status}）`);
      err.status = res.status;
      throw err;
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('请求超时，请稍后重试');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  meta: () => request('/api/meta'),
  report: () => request('/api/report'),
  reports: (days = 7) => request(`/api/reports?days=${days}`),
  days: (n = 30) => request(`/api/days?days=${n}`),
  runlog: (limit = 5) => request(`/api/runlog?limit=${limit}`),
  lastpush: () => request('/api/lastpush'),
  run: () => request('/api/run', { method: 'POST', timeoutMs: 120000 }),
  push: () => request('/api/push', { method: 'POST', timeoutMs: 30000 }),
};
