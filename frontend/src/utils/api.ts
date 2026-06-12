export const getApiBaseUrl = (): string => {
  const stored = localStorage.getItem('quant_api_base_url');
  if (stored) return stored;
  
  // Default: Use current serving computer's hostname on backend port 8000
  const hostname = window.location.hostname || '127.0.0.1';
  return `http://${hostname}:8000`;
};

export const setApiBaseUrl = (url: string) => {
  // Strip trailing slash if present
  const cleanUrl = url.trim().replace(/\/+$/, "");
  localStorage.setItem('quant_api_base_url', cleanUrl);
};

export const getWebSocketUrl = (): string => {
  const apiBase = getApiBaseUrl();
  const credentials = localStorage.getItem('quant_auth_credentials');
  const authParam = credentials ? `?auth=${encodeURIComponent(credentials)}` : '';

  try {
    const urlObj = new URL(apiBase);
    const wsProto = urlObj.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProto}//${urlObj.host}/ws${authParam}`;
  } catch (e) {
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const hostname = window.location.hostname || '127.0.0.1';
    return `${wsProto}//${hostname}:8000/ws${authParam}`;
  }
};

// Global Fetch Interceptor for HTTP Basic Auth
const originalFetch = window.fetch;
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : (input instanceof Request ? input.url : '');
  const apiBase = getApiBaseUrl();
  
  // Only intercept requests directed to our backend
  if (url.startsWith(apiBase) || url.startsWith('/api/')) {
    const credentials = localStorage.getItem('quant_auth_credentials');
    if (credentials) {
      init = init || {};
      init.headers = init.headers || {};
      
      if (init.headers instanceof Headers) {
        if (!init.headers.has('Authorization')) {
          init.headers.set('Authorization', `Basic ${credentials}`);
        }
      } else if (Array.isArray(init.headers)) {
        if (!init.headers.some(([k]) => k.toLowerCase() === 'authorization')) {
          init.headers.push(['Authorization', `Basic ${credentials}`]);
        }
      } else {
        const headersObj = init.headers as Record<string, string>;
        if (!headersObj['Authorization'] && !headersObj['authorization']) {
          headersObj['Authorization'] = `Basic ${credentials}`;
        }
      }
    }
  }

  try {
    const response = await originalFetch(input, init);
    if (response.status === 401) {
      window.dispatchEvent(new Event('quant_unauthorized'));
    }
    return response;
  } catch (err) {
    throw err;
  }
};
