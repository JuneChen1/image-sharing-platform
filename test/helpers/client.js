// 很薄的 HTTP 客戶端：回傳 { status, body, headers }，body 是解析好的 JSON（不是 JSON 就是 null）
function createClient(baseUrl) {
  async function request(method, urlPath, { token, json, body, headers = {} } = {}) {
    const options = { method, headers: { ...headers } };
    if (token) options.headers.Authorization = `Bearer ${token}`;
    if (json !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(json);
    } else if (body !== undefined) {
      options.body = body; // 例如 FormData，Content-Type 由 fetch 自己設定
    }

    const response = await fetch(`${baseUrl}${urlPath}`, options);
    const contentType = response.headers.get('content-type') || '';
    let parsed = null;
    let buffer = null;
    if (contentType.includes('application/json')) {
      parsed = await response.json();
    } else {
      buffer = Buffer.from(await response.arrayBuffer());
    }

    return { status: response.status, body: parsed, buffer, headers: response.headers };
  }

  return {
    request,
    get: (urlPath, options) => request('GET', urlPath, options),
    post: (urlPath, options) => request('POST', urlPath, options),
    patch: (urlPath, options) => request('PATCH', urlPath, options),
    delete: (urlPath, options) => request('DELETE', urlPath, options)
  };
}

module.exports = { createClient };
