const timeoutMs = 12_000;

export const checkService = async (service) => {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let httpStatus = null;
  try {
    const response = await fetch(service.checkUrl, {
      method: 'GET',
      headers: { accept: 'application/json,text/html;q=0.9,*/*;q=0.8' },
      cache: 'no-store',
      signal: controller.signal,
    });

    httpStatus = response.status;
    let ok = response.ok;
    let reason;
    if (ok && service.jsonStatusField) {
      // A 2xx JSON health check fails on its status field; record the value and any false `checks` entries.
      const body = await response.json().catch(error => {
        if (error instanceof SyntaxError) return null;
        throw error;
      });
      const value = body?.[service.jsonStatusField];
      ok = value === service.jsonStatusValue;
      const failing = Object.keys(body?.checks ?? {}).filter((name) => body.checks[name] === false);
      if (!ok) reason = body ? `${service.jsonStatusField}: ${value}${failing.length ? ` (${failing.join(', ')} failing)` : ''}` : 'body is not JSON';
    } else {
      void response.body?.cancel().catch(() => {});
    }

    return {
      ok,
      status: ok ? 'operational' : 'down',
      httpStatus,
      latencyMs: Date.now() - startedAt,
      checkedAt: new Date().toISOString(),
      ...(reason && { reason }),
    };
  } catch {
    return {
      ok: false,
      status: 'down',
      httpStatus,
      latencyMs: Date.now() - startedAt,
      checkedAt: new Date().toISOString(),
      reason: controller.signal.aborted ? 'timeout' : 'network error',
    };
  } finally {
    clearTimeout(timeout);
  }
};
