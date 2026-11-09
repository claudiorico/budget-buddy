const BASE = 'https://www.googleapis.com';
const UPLOAD_BASE = 'https://www.googleapis.com/upload';
const CACHE_PREFIX = 'bb_driveId:';

class DriveError extends Error {
  constructor(action, status) {
    super(`Drive ${action} failed: ${status}`);
    this.name = 'DriveError';
    this.status = status;
  }
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

function cacheKey(name) {
  return CACHE_PREFIX + name;
}

function getCachedId(name) {
  return localStorage.getItem(cacheKey(name));
}

function setCachedId(name, id) {
  localStorage.setItem(cacheKey(name), id);
}

function removeCachedId(name) {
  localStorage.removeItem(cacheKey(name));
}

async function listAppDataFiles(token) {
  const url = `${BASE}/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime)`;
  const res = await fetch(url, { headers: authHeader(token) });
  if (!res.ok) throw new DriveError('list', res.status);
  const json = await res.json();
  return json.files;
}

async function downloadFile(token, fileId) {
  const url = `${BASE}/drive/v3/files/${fileId}?alt=media`;
  const res = await fetch(url, { headers: authHeader(token) });
  if (!res.ok) throw new DriveError('download', res.status);
  return res.text();
}

async function createFile(token, name, content) {
  const boundary = '-------314159265358979323846';
  const metadata = JSON.stringify({ name, parents: ['appDataFolder'] });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const res = await fetch(`${UPLOAD_BASE}/drive/v3/files?uploadType=multipart`, {
    method: 'POST',
    headers: {
      ...authHeader(token),
      'Content-Type': `multipart/related; boundary="${boundary}"`,
    },
    body,
  });
  if (!res.ok) throw new DriveError('create', res.status);
  const json = await res.json();
  setCachedId(name, json.id);
  return json.id;
}

async function updateFile(token, fileId, content) {
  const res = await fetch(`${UPLOAD_BASE}/drive/v3/files/${fileId}?uploadType=media`, {
    method: 'PATCH',
    headers: {
      ...authHeader(token),
      'Content-Type': 'application/json',
    },
    body: content,
  });
  if (!res.ok) throw new DriveError('update', res.status);
}

async function findFileIdByName(token, name) {
  const files = await listAppDataFiles(token);
  const found = files.find(f => f.name === name);
  if (!found) return null;
  setCachedId(name, found.id);
  return found.id;
}

// High-level: write data to a named file (create or update)
export async function writeFile(token, name, data) {
  const content = JSON.stringify(data);
  const cachedId = getCachedId(name);
  if (cachedId) {
    try {
      await updateFile(token, cachedId, content);
      return;
    } catch (e) {
      if (!(e instanceof DriveError) || e.status !== 404) throw e;
      removeCachedId(name);
    }
  }

  const existingId = await findFileIdByName(token, name);
  if (existingId) {
    await updateFile(token, existingId, content);
    return;
  }
  await createFile(token, name, content);
}

// High-level: read a named file; returns null if not found
export async function readFile(token, name, files) {
  let fileId = getCachedId(name);
  if (!fileId) {
    const list = files ?? (await listAppDataFiles(token));
    const found = list.find(f => f.name === name);
    if (!found) return null;
    fileId = found.id;
    setCachedId(name, fileId);
  }

  try {
    const text = await downloadFile(token, fileId);
    return JSON.parse(text);
  } catch (e) {
    if (!(e instanceof DriveError) || e.status !== 404) throw e;
    removeCachedId(name);
  }

  const freshId = await findFileIdByName(token, name);
  if (!freshId) return null;
  const text = await downloadFile(token, freshId);
  return JSON.parse(text);
}

// Populate localStorage ID cache from Drive listing
export async function syncFileIds(token) {
  const files = await listAppDataFiles(token);
  for (const f of files) {
    setCachedId(f.name, f.id);
  }
}

export async function hasExpenseFiles(token) {
  const files = await listAppDataFiles(token);
  return files.some((file) => /^expenses_\d{4}\.json$/.test(file.name));
}
