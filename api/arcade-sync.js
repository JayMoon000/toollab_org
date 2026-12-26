'use strict';

const crypto = require('node:crypto');

const CODE_REGEX = /^TL-[A-Z0-9]{4}$/;
const PIN_REGEX = /^\d{4}$/;

const SNAPSHOT_TTL_SECONDS = 90 * 24 * 60 * 60; // 90일 (7,776,000초)
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_SECONDS = 10 * 60; // 10분 (600초)
const MAX_SNAPSHOT_BYTES = 64 * 1024; // 64KB 상한

function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  if (origin === 'https://toollab.org' || origin === 'https://www.toollab.org') {
    return true;
  }
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

function applyHeaders(req, res) {
  const origin = req && req.headers ? req.headers.origin || '' : '';
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://toollab.org');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
}

function sendJson(res, status, payload, extraHeaders) {
  if (extraHeaders && typeof extraHeaders === 'object') {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, String(v));
    }
  }
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hashPin(pin, salt, pepper) {
  return crypto
    .createHash('sha256')
    .update(`${salt}:${pin}:${pepper || ''}`)
    .digest('hex');
}

function verifyPin(pin, salt, expectedHash, pepper) {
  if (
    typeof pin !== 'string' ||
    typeof salt !== 'string' ||
    typeof expectedHash !== 'string' ||
    expectedHash.length !== 64
  ) {
    return false;
  }
  const computed = hashPin(pin, salt, pepper);
  try {
    const a = Buffer.from(computed, 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function createKvAdapter(env) {
  const safeEnv = env || process.env;

  // 1) Vercel KV / Upstash Redis REST API 우선 지원
  const upstashUrl = (
    safeEnv.KV_REST_API_URL ||
    safeEnv.UPSTASH_REDIS_REST_URL ||
    ''
  ).replace(/\/+$/, '');
  const upstashToken =
    safeEnv.KV_REST_API_TOKEN || safeEnv.UPSTASH_REDIS_REST_TOKEN || '';

  if (upstashUrl && upstashToken) {
    const execUpstash = async (command) => {
      const response = await fetch(upstashUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Upstash KV HTTP ${response.status}: ${errText.slice(0, 160)}`);
      }
      const data = await response.json();
      if (data && data.error) {
        throw new Error(`Upstash KV error: ${data.error}`);
      }
      return data ? data.result : null;
    };

    return {
      provider: 'upstash-kv',
      async get(key) {
        const result = await execUpstash(['GET', key]);
        return typeof result === 'string' ? result : null;
      },
      async set(key, value, ttlSeconds) {
        await execUpstash(['SET', key, value, 'EX', Math.max(60, Math.floor(ttlSeconds))]);
      },
      async del(key) {
        await execUpstash(['DEL', key]);
      },
    };
  }

  // 2) Cloudflare KV REST API 지원
  const cfAccountId = safeEnv.CLOUDFLARE_ACCOUNT_ID || safeEnv.CF_ACCOUNT_ID || '';
  const cfNamespaceId =
    safeEnv.CLOUDFLARE_KV_NAMESPACE_ID || safeEnv.CF_KV_NAMESPACE_ID || '';
  const cfApiToken = safeEnv.CLOUDFLARE_API_TOKEN || safeEnv.CF_API_TOKEN || '';

  if (cfAccountId && cfNamespaceId && cfApiToken) {
    const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
      cfAccountId
    )}/storage/kv/namespaces/${encodeURIComponent(cfNamespaceId)}/values`;
    const authHeader = { Authorization: `Bearer ${cfApiToken}` };

    return {
      provider: 'cloudflare-kv',
      async get(key) {
        const response = await fetch(`${baseUrl}/${encodeURIComponent(key)}`, {
          method: 'GET',
          headers: authHeader,
        });
        if (response.status === 404) return null;
        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          throw new Error(`Cloudflare KV GET HTTP ${response.status}: ${errText.slice(0, 160)}`);
        }
        return await response.text();
      },
      async set(key, value, ttlSeconds) {
        const ttl = Math.max(60, Math.floor(ttlSeconds));
        const response = await fetch(
          `${baseUrl}/${encodeURIComponent(key)}?expiration_ttl=${ttl}`,
          {
            method: 'PUT',
            headers: {
              ...authHeader,
              'Content-Type': 'application/json; charset=utf-8',
            },
            body: value,
          }
        );
        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          throw new Error(`Cloudflare KV PUT HTTP ${response.status}: ${errText.slice(0, 160)}`);
        }
      },
      async del(key) {
        const response = await fetch(`${baseUrl}/${encodeURIComponent(key)}`, {
          method: 'DELETE',
          headers: authHeader,
        });
        if (response.status === 404) return;
        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          throw new Error(`Cloudflare KV DELETE HTTP ${response.status}: ${errText.slice(0, 160)}`);
        }
      },
    };
  }

  return null;
}

async function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return req.body.trim() ? JSON.parse(req.body) : {};
    }
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString('utf8');
      return str.trim() ? JSON.parse(str) : {};
    }
    if (isPlainObject(req.body)) {
      return req.body;
    }
  }

  return await new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_SNAPSHOT_BYTES + 8192) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeSnapshotForStorage(rawSnapshot) {
  if (!isPlainObject(rawSnapshot)) {
    return null;
  }

  const clone = { ...rawSnapshot };
  // 혹시라도 평문 PIN 필드가 포함되어 있으면 저장 전 제거
  delete clone.pin;
  if (isPlainObject(clone.syncConfig)) {
    clone.syncConfig = {
      playerCode:
        typeof clone.syncConfig.playerCode === 'string'
          ? clone.syncConfig.playerCode
          : '',
      pinHash: '',
      lastSyncedAt:
        typeof clone.syncConfig.lastSyncedAt === 'string'
          ? clone.syncConfig.lastSyncedAt
          : null,
    };
  }

  const serialized = JSON.stringify(clone);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_SNAPSHOT_BYTES) {
    return { error: 'SNAPSHOT_TOO_LARGE' };
  }

  return { value: clone };
}

function parseJsonSafe(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function createHandler(options) {
  const customKv = options && options.kv ? options.kv : null;
  const nowFn = options && typeof options.now === 'function' ? options.now : () => Date.now();
  const env = (options && options.env) || process.env;

  return async function arcadeSyncHandler(req, res) {
    applyHeaders(req, res);

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, {
        ok: false,
        error: 'METHOD_NOT_ALLOWED',
        message: 'POST 요청만 지원합니다.',
      });
      return;
    }

    const kv = customKv || createKvAdapter(env);
    if (!kv) {
      sendJson(res, 503, {
        ok: false,
        error: 'KV_NOT_CONFIGURED',
        message: '서버에 기기 동기화 저장소(KV) 환경변수가 설정되지 않았습니다.',
      });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, {
          ok: false,
          error: 'PAYLOAD_TOO_LARGE',
          message: '동기화 데이터 크기가 허용 한도를 초과했습니다.',
        });
        return;
      }
      sendJson(res, 400, {
        ok: false,
        error: 'INVALID_JSON',
        message: '올바른 JSON 요청 본문이 아닙니다.',
      });
      return;
    }

    const rawCode = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const rawPin = typeof body.pin === 'string' ? body.pin.trim() : '';

    if (!CODE_REGEX.test(rawCode)) {
      sendJson(res, 400, {
        ok: false,
        error: 'INVALID_CODE',
        message: '기기 코드는 TL- 뒤에 영문 대문자 또는 숫자 4자리(예: TL-A7K2)여야 합니다.',
      });
      return;
    }

    if (!PIN_REGEX.test(rawPin)) {
      sendJson(res, 400, {
        ok: false,
        error: 'INVALID_PIN_FORMAT',
        message: 'PIN 번호는 숫자 4자리여야 합니다.',
      });
      return;
    }

    const hasSnapshot = body.snapshot !== undefined && body.snapshot !== null;
    const action =
      body.action === 'save' || body.action === 'load'
        ? body.action
        : hasSnapshot
        ? 'save'
        : 'load';

    const pepper = typeof env.ARCADE_SYNC_PEPPER === 'string' ? env.ARCADE_SYNC_PEPPER : '';
    const dataKey = `arcade_sync:${rawCode}`;
    const failKey = `arcade_sync_fail:${rawCode}`;

    const checkLockStatus = async () => {
      const failRecord = parseJsonSafe(await kv.get(failKey));
      const now = nowFn();
      if (failRecord && typeof failRecord.lockedUntil === 'number' && failRecord.lockedUntil > now) {
        const retryAfterSeconds = Math.max(1, Math.ceil((failRecord.lockedUntil - now) / 1000));
        return { locked: true, retryAfterSeconds, failRecord };
      }
      return { locked: false, retryAfterSeconds: 0, failRecord };
    };

    const recordPinFailure = async (prevFailRecord) => {
      const prevCount =
        prevFailRecord && typeof prevFailRecord.count === 'number' && prevFailRecord.count > 0
          ? prevFailRecord.count
          : 0;
      const nextCount = prevCount + 1;
      const now = nowFn();

      if (nextCount >= MAX_FAILED_ATTEMPTS) {
        const lockedUntil = now + LOCK_DURATION_SECONDS * 1000;
        await kv.set(
          failKey,
          JSON.stringify({ count: nextCount, lockedUntil }),
          LOCK_DURATION_SECONDS
        );
        return {
          lockedNow: true,
          remainingAttempts: 0,
          retryAfterSeconds: LOCK_DURATION_SECONDS,
        };
      }

      await kv.set(
        failKey,
        JSON.stringify({ count: nextCount, lockedUntil: 0 }),
        LOCK_DURATION_SECONDS
      );
      return {
        lockedNow: false,
        remainingAttempts: MAX_FAILED_ATTEMPTS - nextCount,
        retryAfterSeconds: 0,
      };
    };

    try {
      // ------------------------------------------------------------------
      // 1) 저장 (SAVE): { code, pin, snapshot }
      // ------------------------------------------------------------------
      if (action === 'save') {
        const sanitized = sanitizeSnapshotForStorage(body.snapshot);
        if (!sanitized) {
          sendJson(res, 400, {
            ok: false,
            error: 'INVALID_SNAPSHOT',
            message: '저장할 포인트 스냅샷 데이터가 올바르지 않습니다.',
          });
          return;
        }
        if (sanitized.error === 'SNAPSHOT_TOO_LARGE') {
          sendJson(res, 413, {
            ok: false,
            error: 'SNAPSHOT_TOO_LARGE',
            message: '스냅샷 크기가 64KB 한도를 초과했습니다.',
          });
          return;
        }

        const existingRecord = parseJsonSafe(await kv.get(dataKey));

        // 이미 동일 코드가 존재하면 기존 PIN 일치 여부를 검증하여 타인 데이터 덮어쓰기 방지
        if (existingRecord && typeof existingRecord.pinHash === 'string' && typeof existingRecord.pinSalt === 'string') {
          const lockState = await checkLockStatus();
          if (lockState.locked) {
            sendJson(
              res,
              429,
              {
                ok: false,
                error: 'TOO_MANY_ATTEMPTS',
                retryAfterSeconds: lockState.retryAfterSeconds,
                message: 'PIN 검증이 5회 연속 실패하여 10분간 요청이 제한됩니다. 잠시 후 다시 시도해 주세요.',
              },
              { 'Retry-After': lockState.retryAfterSeconds }
            );
            return;
          }

          const matched = verifyPin(rawPin, existingRecord.pinSalt, existingRecord.pinHash, pepper);
          if (!matched) {
            const failResult = await recordPinFailure(lockState.failRecord);
            if (failResult.lockedNow) {
              sendJson(
                res,
                429,
                {
                  ok: false,
                  error: 'TOO_MANY_ATTEMPTS',
                  retryAfterSeconds: failResult.retryAfterSeconds,
                  message: 'PIN 검증이 5회 연속 실패하여 10분간 요청이 제한됩니다. 잠시 후 다시 시도해 주세요.',
                },
                { 'Retry-After': failResult.retryAfterSeconds }
              );
              return;
            }
            sendJson(res, 409, {
              ok: false,
              error: 'CODE_IN_USE',
              remainingAttempts: failResult.remainingAttempts,
              message: `이미 사용 중인 기기 코드입니다. 기존 PIN을 입력하거나 [새 코드]를 생성해 주세요. (남은 시도: ${failResult.remainingAttempts}회)`,
            });
            return;
          }

          await kv.del(failKey);
        }

        const pinSalt = crypto.randomBytes(16).toString('hex');
        const pinHash = hashPin(rawPin, pinSalt, pepper);
        const updatedAt = new Date(nowFn()).toISOString();

        const record = {
          version: 1,
          code: rawCode,
          pinSalt,
          pinHash,
          snapshot: sanitized.value,
          updatedAt,
        };

        await kv.set(dataKey, JSON.stringify(record), SNAPSHOT_TTL_SECONDS);

        sendJson(res, 200, {
          ok: true,
          code: rawCode,
          updatedAt,
          ttlDays: 90,
          message: '이제 다른 기기에서 위 코드와 PIN 4자리만 입력하면 포인트를 바로 불러올 수 있습니다.',
        });
        return;
      }

      // ------------------------------------------------------------------
      // 2) 불러오기 (LOAD): { code, pin }
      // ------------------------------------------------------------------
      const lockState = await checkLockStatus();
      if (lockState.locked) {
        sendJson(
          res,
          429,
          {
            ok: false,
            error: 'TOO_MANY_ATTEMPTS',
            retryAfterSeconds: lockState.retryAfterSeconds,
            message: 'PIN 검증이 5회 연속 실패하여 10분간 조회가 제한됩니다. 잠시 후 다시 시도해 주세요.',
          },
          { 'Retry-After': lockState.retryAfterSeconds }
        );
        return;
      }

      const storedRecord = parseJsonSafe(await kv.get(dataKey));
      if (
        !storedRecord ||
        typeof storedRecord.pinSalt !== 'string' ||
        typeof storedRecord.pinHash !== 'string' ||
        !isPlainObject(storedRecord.snapshot)
      ) {
        sendJson(res, 404, {
          ok: false,
          error: 'NOT_FOUND',
          message: '해당 기기 코드로 저장된 데이터를 찾을 수 없습니다. 코드를 다시 확인해 주세요.',
        });
        return;
      }

      const pinMatches = verifyPin(rawPin, storedRecord.pinSalt, storedRecord.pinHash, pepper);
      if (!pinMatches) {
        const failResult = await recordPinFailure(lockState.failRecord);
        if (failResult.lockedNow) {
          sendJson(
            res,
            429,
            {
              ok: false,
              error: 'TOO_MANY_ATTEMPTS',
              retryAfterSeconds: failResult.retryAfterSeconds,
              message: 'PIN 검증이 5회 연속 실패하여 10분간 조회가 제한됩니다. 잠시 후 다시 시도해 주세요.',
            },
            { 'Retry-After': failResult.retryAfterSeconds }
          );
          return;
        }

        sendJson(res, 401, {
          ok: false,
          error: 'INVALID_PIN',
          remainingAttempts: failResult.remainingAttempts,
          message: `PIN 번호가 일치하지 않습니다. (남은 시도: ${failResult.remainingAttempts}회)`,
        });
        return;
      }

      // PIN 일치 시 실패 카운터 초기화
      await kv.del(failKey);

      sendJson(res, 200, {
        ok: true,
        code: rawCode,
        updatedAt: typeof storedRecord.updatedAt === 'string' ? storedRecord.updatedAt : null,
        snapshot: storedRecord.snapshot,
      });
    } catch (err) {
      console.error('[arcade-sync] KV operation error:', err && err.message ? err.message : err);
      sendJson(res, 502, {
        ok: false,
        error: 'KV_UPSTREAM_ERROR',
        message: '동기화 서버 통신 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      });
    }
  };
}

const defaultHandler = createHandler();
defaultHandler._internal = {
  CODE_REGEX,
  PIN_REGEX,
  SNAPSHOT_TTL_SECONDS,
  MAX_FAILED_ATTEMPTS,
  LOCK_DURATION_SECONDS,
  hashPin,
  verifyPin,
  createKvAdapter,
  createHandler,
};

module.exports = defaultHandler;
