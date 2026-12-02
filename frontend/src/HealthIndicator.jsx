import { useCallback, useEffect, useRef, useState } from 'react';

export default function HealthIndicator() {
  const [connection, setConnection] = useState({ status: 'checking', backend: 'Contacting backend...', database: 'Database not checked' });
  const [checking, setChecking] = useState(false);
  const active = useRef(null);
  const check = useCallback(async () => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setChecking(true);
    const timeout = setTimeout(() => controller.abort(), 5000);
    let live = false;
    try {
      const response = await fetch('/api/health', { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if ((await response.json()).status !== 'ok') throw new Error('Unexpected health status');
      live = true;
      const readiness = await fetch('/api/ready', { signal: controller.signal, cache: 'no-store' });
      if (!readiness.ok) throw new Error(`HTTP ${readiness.status}`);
      if ((await readiness.json()).database !== 'ready') throw new Error('Unexpected database readiness');
      if (active.current === controller) setConnection({ status: 'connected', backend: 'Backend connected', database: 'Database ready' });
    } catch (error) {
      const detail = error.name === 'AbortError' ? 'request timed out' : error.message;
      if (active.current === controller) setConnection({ status: 'error', backend: live ? 'Backend connected' : `Backend unavailable: ${detail}.`, database: live ? `Database unavailable: ${detail}. Check PostgreSQL, configuration and migrations.` : 'Database not checked' });
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) { active.current = null; setChecking(false); }
    }
  }, []);
  useEffect(() => {
    check();
    const interval = setInterval(check, 10000);
    return () => { clearInterval(interval); const controller = active.current; active.current = null; controller?.abort(); };
  }, [check]);
  return <div className={`health ${connection.status}`}><span role="status" aria-live="polite"><span className="status-dot" aria-hidden="true" /><span className="health-messages"><span>{connection.backend}</span><span>{connection.database}</span></span></span><button className="quiet small" disabled={checking} onClick={check} aria-label="Check backend connection">{checking ? 'Checking...' : 'Check'}</button></div>;
}
