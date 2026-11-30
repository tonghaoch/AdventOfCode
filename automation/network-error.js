// Only known transport codes are exposed. Never log raw exceptions, URLs containing
// credentials, headers, cookies, or request bodies from a failed fetch.
const allowed = new Set([
  'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH',
  'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT', 'UND_ERR_SOCKET',
  'CERT_HAS_EXPIRED', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'ERR_TLS_CERT_ALTNAME_INVALID', 'ABORT_ERR',
]);
export function transportCodes(error) {
  const codes = new Set(), seen = new Set(), queue = [error];
  while (queue.length && seen.size < 30) {
    const item = queue.shift();
    if (!item || typeof item !== 'object' || seen.has(item)) continue;
    seen.add(item);
    if (allowed.has(item.code)) codes.add(item.code);
    // Undici uses a cause message, not a code, for redirect:'error'.
    if (item.message === 'unexpected redirect') codes.add('REDIRECT_BLOCKED');
    if (['TimeoutError', 'AbortError'].includes(item.name)) codes.add(item.name);
    queue.push(item.cause, ...(Array.isArray(item.errors) ? item.errors.slice(0, 10) : []));
  }
  return [...codes];
}
export function aocNetworkError(error, method, route, phase) {
  const codes = transportCodes(error);
  const safeRoute = /^\/\d{4}(?:\/day\/\d{1,2}(?:\/input|\/answer)?)?$/.test(route) ? route : '[route omitted]';
  const message = `AoC ${method} ${safeRoute} failed while ${phase} (${codes.join(', ') || 'unclassified transport error'}). ` +
    (method === 'POST' ? 'Submission outcome may be unknown; state retained, no automatic retry. Run the read-only doctor command.' : 'No automatic retry was performed.');
  const result = new Error(message);
  result.name = 'AocNetworkError';
  result.diagnostic = { method, route: safeRoute, phase, codes };
  return result;
}
