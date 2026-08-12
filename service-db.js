'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'aether-online.db');
fs.mkdirSync(DATA_DIR, { recursive: true });

// v8-1 stabilization: keep a small rolling backup set before SQLite opens.
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
try {
  if (fs.existsSync(DB_PATH) && fs.statSync(DB_PATH).size > 0) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(DB_PATH, path.join(BACKUP_DIR, `aether-online-${stamp}.db`));
    const files = fs.readdirSync(BACKUP_DIR).filter(x => x.endsWith('.db')).sort().reverse();
    for (const old of files.slice(5)) fs.unlinkSync(path.join(BACKUP_DIR, old));
  }
} catch (err) { console.warn('database backup skipped:', err.message); }

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 3000;

  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    last_login INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY(account_id) REFERENCES accounts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS characters (
    id TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    class_id TEXT NOT NULL,
    server_id TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    save_json TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    FOREIGN KEY(account_id) REFERENCES accounts(id) ON DELETE CASCADE,
    UNIQUE(account_id, slot)
  );

  CREATE INDEX IF NOT EXISTS idx_characters_account ON characters(account_id, slot);
  CREATE INDEX IF NOT EXISTS idx_characters_name ON characters(name);
  CREATE INDEX IF NOT EXISTS idx_characters_server ON characters(server_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);

  CREATE TABLE IF NOT EXISTS server_state (
    key TEXT PRIMARY KEY,
    json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

const q = {
  accountByUsername: db.prepare('SELECT * FROM accounts WHERE username = ? COLLATE NOCASE'),
  accountById: db.prepare('SELECT id, username, created_at, last_login FROM accounts WHERE id = ?'),
  insertAccount: db.prepare('INSERT INTO accounts(username,password_hash,password_salt,created_at,last_login) VALUES(?,?,?,?,?)'),
  updateLogin: db.prepare('UPDATE accounts SET last_login = ? WHERE id = ?'),
  insertSession: db.prepare('INSERT INTO sessions(token_hash,account_id,created_at,expires_at) VALUES(?,?,?,?)'),
  sessionByHash: db.prepare(`SELECT s.account_id,s.expires_at,a.username,a.created_at,a.last_login
    FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=?`),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash=?'),
  deleteExpiredSessions: db.prepare('DELETE FROM sessions WHERE expires_at < ?'),
  listCharacters: db.prepare('SELECT id,account_id,slot,name,class_id,server_id,level,save_json,created_at,updated_at,last_seen FROM characters WHERE account_id=? ORDER BY slot'),
  characterById: db.prepare('SELECT id,account_id,slot,name,class_id,server_id,level,save_json,created_at,updated_at,last_seen FROM characters WHERE id=?'),
  characterByName: db.prepare('SELECT id,account_id,slot,name,class_id,server_id,level,save_json,created_at,updated_at,last_seen FROM characters WHERE name=? COLLATE NOCASE'),
  insertCharacter: db.prepare('INSERT INTO characters(id,account_id,slot,name,class_id,server_id,level,save_json,created_at,updated_at,last_seen) VALUES(?,?,?,?,?,?,?,?,?,?,?)'),
  updateCharacter: db.prepare('UPDATE characters SET name=?,class_id=?,server_id=?,level=?,save_json=?,updated_at=?,last_seen=? WHERE id=?'),
  touchCharacter: db.prepare('UPDATE characters SET server_id=?,updated_at=?,last_seen=? WHERE id=?'),
  deleteCharacter: db.prepare('DELETE FROM characters WHERE id=? AND account_id=?'),
  allCharacters: db.prepare('SELECT id,account_id,slot,name,class_id,server_id,level,save_json,created_at,updated_at,last_seen FROM characters ORDER BY updated_at DESC'),
  countCharacters: db.prepare('SELECT COUNT(*) AS n FROM characters WHERE account_id=?'),
  slotUsed: db.prepare('SELECT 1 AS used FROM characters WHERE account_id=? AND slot=?'),
  stateByKey: db.prepare('SELECT json,updated_at FROM server_state WHERE key=?'),
  upsertState: db.prepare('INSERT INTO server_state(key,json,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET json=excluded.json,updated_at=excluded.updated_at'),
};

function normalizeUsername(value) {
  const username = String(value || '').trim();
  if (!/^[A-Za-z0-9_]{4,20}$/.test(username)) return null;
  return username;
}
function validatePassword(value) {
  const password = String(value || '');
  return password.length >= 8 && password.length <= 72;
}
function hashPassword(password, saltHex) {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}
function tokenHash(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}
function safeJsonParse(text, fallback = {}) {
  try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : fallback; } catch { return fallback; }
}
function publicAccount(row) {
  return row ? { id: Number(row.id), username: row.username, createdAt: Number(row.created_at), lastLogin: Number(row.last_login) } : null;
}
function rowCharacter(row) {
  if (!row) return null;
  const save = safeJsonParse(row.save_json, {});
  return {
    id: row.id,
    accountId: Number(row.account_id),
    slot: Number(row.slot),
    name: row.name,
    classId: row.class_id,
    serverId: row.server_id,
    level: Number(row.level) || 1,
    save,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    lastSeen: Number(row.last_seen)
  };
}

function register(usernameRaw, passwordRaw) {
  const username = normalizeUsername(usernameRaw);
  const password = String(passwordRaw || '');
  if (!username) return { ok: false, error: '아이디는 영문/숫자/_ 4~20자로 입력하세요.' };
  if (!validatePassword(password)) return { ok: false, error: '비밀번호는 8~72자로 입력하세요.' };
  if (q.accountByUsername.get(username)) return { ok: false, error: '이미 사용 중인 아이디입니다.' };
  const now = Date.now();
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  let result;
  try { result = q.insertAccount.run(username, hash, salt, now, now); }
  catch (err) { return { ok: false, error: err.code === 'SQLITE_CONSTRAINT_UNIQUE' ? '이미 사용 중인 아이디입니다.' : '계정 생성에 실패했습니다.' }; }
  const account = publicAccount(q.accountById.get(Number(result.lastInsertRowid)));
  return { ok: true, account };
}

function login(usernameRaw, passwordRaw) {
  const username = normalizeUsername(usernameRaw);
  const password = String(passwordRaw || '');
  if (!username || !validatePassword(password)) return { ok: false, error: '아이디 또는 비밀번호를 확인하세요.' };
  const row = q.accountByUsername.get(username);
  if (!row) {
    // Burn roughly the same CPU path to make username enumeration less obvious.
    crypto.scryptSync(password, crypto.randomBytes(16), 64);
    return { ok: false, error: '아이디 또는 비밀번호를 확인하세요.' };
  }
  const calc = Buffer.from(hashPassword(password, row.password_salt), 'hex');
  const expected = Buffer.from(row.password_hash, 'hex');
  const ok = calc.length === expected.length && crypto.timingSafeEqual(calc, expected);
  if (!ok) return { ok: false, error: '아이디 또는 비밀번호를 확인하세요.' };
  const now = Date.now();
  q.updateLogin.run(now, row.id);
  return { ok: true, account: publicAccount(q.accountById.get(row.id)) };
}

function createSession(accountId, ttlMs = 7 * 24 * 60 * 60 * 1000) {
  q.deleteExpiredSessions.run(Date.now());
  const raw = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  q.insertSession.run(tokenHash(raw), Number(accountId), now, now + ttlMs);
  return { token: raw, expiresAt: now + ttlMs };
}
function validateSession(token) {
  if (!token || String(token).length < 30) return null;
  const row = q.sessionByHash.get(tokenHash(token));
  if (!row) return null;
  if (Number(row.expires_at) <= Date.now()) {
    q.deleteSession.run(tokenHash(token));
    return null;
  }
  return { account: publicAccount({ id: row.account_id, username: row.username, created_at: row.created_at, last_login: row.last_login }), expiresAt: Number(row.expires_at) };
}
function revokeSession(token) {
  if (token) q.deleteSession.run(tokenHash(token));
}

function listCharacters(accountId) {
  return q.listCharacters.all(Number(accountId)).map(rowCharacter);
}
function getCharacter(characterId) {
  return rowCharacter(q.characterById.get(String(characterId || '')));
}
function getCharacterByName(name) {
  return rowCharacter(q.characterByName.get(String(name || '').trim()));
}
function nextFreeSlot(accountId, maxSlots = 5) {
  for (let slot = 1; slot <= maxSlots; slot++) if (!q.slotUsed.get(Number(accountId), slot)) return slot;
  return null;
}
function createCharacter({ accountId, name, classId, serverId, save = {}, id = null, maxSlots = 5 }) {
  const cleanName = String(name || '').trim();
  if (!/^[A-Za-z0-9가-힣_]{2,12}$/.test(cleanName)) return { ok: false, error: '캐릭터 이름은 한글/영문/숫자/_ 2~12자로 입력하세요.' };
  if (q.characterByName.get(cleanName)) return { ok: false, error: '이미 사용 중인 캐릭터 이름입니다.' };
  if (Number(q.countCharacters.get(Number(accountId)).n) >= maxSlots) return { ok: false, error: `캐릭터는 최대 ${maxSlots}개까지 만들 수 있습니다.` };
  const slot = nextFreeSlot(accountId, maxSlots);
  if (!slot) return { ok: false, error: '사용 가능한 캐릭터 슬롯이 없습니다.' };
  const charId = id || crypto.randomUUID();
  const now = Date.now();
  const initial = { ...save, name: cleanName, classId, level: Math.max(1, Number(save.level) || 1), lastServerId: serverId };
  try {
    q.insertCharacter.run(charId, Number(accountId), slot, cleanName, classId, serverId, initial.level, JSON.stringify(initial), now, now, now);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return { ok: false, error: '이미 사용 중인 캐릭터 이름 또는 슬롯입니다.' };
    return { ok: false, error: '캐릭터 생성에 실패했습니다.' };
  }
  return { ok: true, character: getCharacter(charId) };
}
function saveCharacter(characterId, save, metadata = {}) {
  const existing = getCharacter(characterId);
  if (!existing) return false;
  const now = Date.now();
  const name = String(metadata.name || save?.name || existing.name).slice(0, 12);
  const classId = String(metadata.classId || save?.classId || existing.classId);
  const serverId = String(metadata.serverId || save?.lastServerId || existing.serverId);
  const level = Math.max(1, Number(metadata.level || save?.level || existing.level) || 1);
  q.updateCharacter.run(name, classId, serverId, level, JSON.stringify(save || {}), now, now, characterId);
  return true;
}
function touchCharacter(characterId, serverId) {
  const now = Date.now();
  q.touchCharacter.run(String(serverId || 'LUNA-1'), now, now, String(characterId || ''));
}
function deleteCharacter(accountId, characterId) {
  const result = q.deleteCharacter.run(String(characterId || ''), Number(accountId));
  return Number(result.changes) > 0;
}
function allCharacterSaves() {
  const out = {};
  for (const row of q.allCharacters.all()) {
    const ch = rowCharacter(row);
    out[ch.id] = ch.save;
  }
  return out;
}
function characterOwnedBy(accountId, characterId) {
  const row = q.characterById.get(String(characterId || ''));
  return !!row && Number(row.account_id) === Number(accountId);
}


function getState(key, fallback = null) {
  const row = q.stateByKey.get(String(key));
  if (!row) return fallback;
  return safeJsonParse(row.json, fallback);
}
function setState(key, value) {
  q.upsertState.run(String(key), JSON.stringify(value ?? null), Date.now());
  return true;
}

function close() { try { db.close(); } catch {} }

module.exports = {
  DB_PATH,
  register,
  login,
  createSession,
  validateSession,
  revokeSession,
  listCharacters,
  getCharacter,
  getCharacterByName,
  createCharacter,
  saveCharacter,
  touchCharacter,
  deleteCharacter,
  allCharacterSaves,
  characterOwnedBy,
  getState,
  setState,
  close,
};
