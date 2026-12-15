// SQLite executes the Worker's SQL. Yield between D1 calls so concurrent requests overlap.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { setImmediate as turn } from 'node:timers/promises';
import worker from '../src/index.js';

export function localWorker(schedule, migrated = true) {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0003_night_stats.sql', import.meta.url), 'utf8'));
  if (migrated) db.exec(readFileSync(new URL('../migrations/0012_night_stats_cache.sql', import.meta.url), 'utf8'));
  db.exec(`CREATE TABLE upstream_cache (key TEXT PRIMARY KEY, body TEXT, hash TEXT,
    fetched_at INTEGER DEFAULT 0, changed_at INTEGER DEFAULT 0, lock_until INTEGER DEFAULT 0, last_error TEXT)`);
  db.prepare("INSERT INTO upstream_cache(key,body,hash) VALUES('schedule',?,'s1')").run(JSON.stringify(schedule));
  const kv = new Map(), counts = {}, hooks = {};
  const count = (k, n = 1) => { counts[k] = (counts[k] || 0) + n; };
  function prepare(sql, args = []) {
    const execute = (method) => {
      const statement = db.prepare(sql);
      const params = Object.fromEntries(args.map((x, i) => [i+1, x]));
      const result = statement[method](...(args.length ? [params] : []));
      count('sql');
      if (method === 'all' && sql.includes('FROM bolus_entries')) count('bolusRows', result.length);
      if (method === 'all' && sql.includes('FROM night_stats_log')) count('historyRows', result.length);
      if (result?.body && args[0] === 'schedule') count('scheduleBytes', Buffer.byteLength(result.body));
      return result;
    };
    return {
      bind: (...values) => prepare(sql, values),
      first: async () => { await turn(); return execute('get') ?? null; },
      all: async () => {
        await turn();
        const results = execute('all');
        await hooks.afterQuery?.();
        return {results};
      },
      run: async () => { await turn(); return {meta: execute('run')}; },
      execute, read: /^SELECT /i.test(sql.trim())
    };
  }
  const env = {
    APP_PASSWORD: 'local-test',
    DB: {prepare, async batch(items) {
      await hooks.beforeBatch?.();
      db.exec('BEGIN');
      try {
        const results = items.map(s => s.read ? {results: s.execute('all')} : {meta: s.execute('run')});
        db.exec('COMMIT');
        return results;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    }},
    MINKA_EMOJI: {
      async getWithMetadata() { count('grid'); return null; },
      async get(key, type) {
        const value = kv.get(key) ?? null;
        if (key.startsWith('ns::')) {
          count('plans');
          await hooks.readPlan?.(key);
        }
        return value && type === 'json' ? JSON.parse(value) : value;
      },
      async put(key, value) { kv.set(key, value); }
    }
  };
  async function request(route, data, token = 'local-test') {
    const pending = [];
    const req = new Request('https://example.test/api/' + route, {
      method: data ? 'POST' : 'GET', headers: {authorization: 'Bearer ' + token, 'content-type':'application/json'},
      body: data && JSON.stringify(data)
    });
    const res = await worker.fetch(req, env, {waitUntil(p) { pending.push(p); }});
    return {res, done: Promise.all(pending)};
  }
  const fatigue = () => db.prepare("SELECT * FROM upstream_cache WHERE key='fatigue'").get();
  return {db, kv, counts, hooks, env, request, fatigue};
}
