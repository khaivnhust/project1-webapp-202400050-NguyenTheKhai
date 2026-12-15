const API_BASE = '/api';

async function parseJsonResponse(response) {
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const message =
      data?.error?.message ||
      `Lỗi kết nối máy chủ (mã ${response.status})`;
    const err = new Error(message);
    err.status = response.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export async function fetchLanguages() {
  const res = await fetch(`${API_BASE}/languages`);
  return parseJsonResponse(res);
}

export async function fetchExamples(language) {
  const query = language ? `?language=${encodeURIComponent(language)}` : '';
  const res = await fetch(`${API_BASE}/examples${query}`);
  return parseJsonResponse(res);
}

export async function runTrace({ language, code, stdin = '' }) {
  const res = await fetch(`${API_BASE}/trace`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language, code, stdin }),
  });
  return parseJsonResponse(res);
}
