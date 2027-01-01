/*******************************************************************************
    Final Adblocker — updater
    Looks at the project's GitHub repository for a newer version, tells the
    user, and installs it when they press Update (or on its own when the
    small helper script is installed).
******************************************************************************/

import {
    browser,
    localRead,
    localWrite,
    runtime,
} from './ext.js';

export const REPO = 'ZackFairSldrFrst/final-adblocker';
export const BRANCH = 'main';
const RAW_BASE = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/`;
const UPDATE_URL = RAW_BASE + 'update.json';
const HOST = 'com.finaladblocker.updater';
const ALARM = 'faUpdateCheck';
const PERIOD_MIN = 360;
const MIN_GAP_MS = 15 * 60 * 1000;
const DOWNLOAD_FOLDER = 'FinalAdblocker';
// Where the "Donate" link points. update.json can override this remotely.
export const DONATE_URL = 'https://ko-fi.com/zackfairsldrfrst';

const ICON_ON = { 16: '/img/icon_16.png', 32: '/img/icon_32.png', 64: '/img/icon_64.png', 128: '/img/icon_128.png' };
const ICON_NEW = { 16: '/img/icon_16_new.png', 32: '/img/icon_32_new.png', 64: '/img/icon_64_new.png', 128: '/img/icon_128_new.png' };

let state = {
    checkedAt: 0,
    latest: '',
    published: '',
    available: false,
    error: '',
    busy: false,
    applied: '',
    autoDownloads: false,
    donate: '',
};
let loaded = false;
let checking = null;
let applying = null;

/******************************************************************************/

function cmpVersion(a, b) {
    const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
    const n = Math.max(pa.length, pb.length);
    for ( let i = 0; i < n; i++ ) {
        const x = pa[i] || 0;
        const y = pb[i] || 0;
        if ( x !== y ) { return x > y ? 1 : -1; }
    }
    return 0;
}

async function load() {
    if ( loaded ) { return; }
    loaded = true;
    const saved = await localRead('faUpdate');
    if ( saved && typeof saved === 'object' ) {
        state = Object.assign(state, saved);
    }
}

async function save() {
    await localWrite('faUpdate', state);
}

function currentVersion() {
    return runtime.getManifest().version;
}

function refreshAvailable() {
    state.available = state.latest !== '' &&
        cmpVersion(state.latest, currentVersion()) > 0;
}

async function paintIcon() {
    try {
        if ( state.available ) {
            await browser.action.setIcon({ path: ICON_NEW });
            await browser.action.setTitle({ title: `Final Adblocker — version ${state.latest} is ready` });
        } else {
            await browser.action.setIcon({ path: ICON_ON });
            await browser.action.setTitle({ title: 'Final Adblocker' });
        }
    } catch {
    }
}

/******************************************************************************/

function sendToHost(msg) {
    return new Promise(resolve => {
        try {
            runtime.sendNativeMessage(HOST, msg, response => {
                const err = runtime.lastError;
                if ( err ) {
                    resolve({ ok: false, error: err.message || String(err) });
                } else {
                    resolve(response || { ok: false, error: 'no response' });
                }
            });
        } catch ( e ) {
            resolve({ ok: false, error: String(e) });
        }
    });
}

export async function helperStatus() {
    const res = await sendToHost({ cmd: 'ping' });
    return { installed: res?.ok === true, version: res?.version || '' };
}

/******************************************************************************/

async function fetchLatest() {
    const res = await fetch(UPDATE_URL + '?t=' + Date.now(), { cache: 'no-store' });
    if ( res.ok !== true ) {
        throw new Error(`GitHub answered ${res.status}`);
    }
    const data = await res.json();
    if ( typeof data?.version !== 'string' || data.version === '' ) {
        throw new Error('update file is not valid');
    }
    return data;
}

export async function checkForUpdate(force = false) {
    await load();
    if ( checking ) { return checking; }
    if ( force !== true && (Date.now() - state.checkedAt) < MIN_GAP_MS ) {
        return getUpdateState();
    }
    checking = (async ( ) => {
        try {
            const data = await fetchLatest();
            state.latest = data.version;
            state.published = data.published || '';
            if ( typeof data.donate === 'string' && /^https:\/\//.test(data.donate) ) {
                state.donate = data.donate;
            }
            state.error = '';
            state.checkedAt = Date.now();
        } catch ( e ) {
            state.error = String(e?.message || e);
            state.checkedAt = Date.now();
        }
        refreshAvailable();
        await save();
        await paintIcon();
        checking = null;
        return getUpdateState();
    })();
    return checking;
}

export async function getUpdateState() {
    await load();
    refreshAvailable();
    return {
        current: currentVersion(),
        latest: state.latest,
        published: state.published,
        available: state.available,
        checkedAt: state.checkedAt,
        error: state.error,
        busy: state.busy || applying !== null,
        applied: state.applied,
        autoDownloads: state.autoDownloads === true,
        donate: state.donate || DONATE_URL,
    };
}

/******************************************************************************/

function mimeFor(path) {
    if ( path.endsWith('.json') ) { return 'application/json'; }
    if ( path.endsWith('.js') || path.endsWith('.mjs') ) { return 'text/javascript'; }
    if ( path.endsWith('.css') ) { return 'text/css'; }
    if ( path.endsWith('.html') || path.endsWith('.htm') ) { return 'text/html'; }
    if ( path.endsWith('.txt') || path.endsWith('.md') ) { return 'text/plain'; }
    if ( path.endsWith('.png') ) { return 'image/png'; }
    if ( path.endsWith('.svg') ) { return 'image/svg+xml'; }
    if ( path.endsWith('.woff2') ) { return 'font/woff2'; }
    return 'application/octet-stream';
}

function toBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let out = '';
    for ( let i = 0; i < bytes.length; i += 0x8000 ) {
        out += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(out);
}

// Download one file into the extension's own folder. GitHub serves files as
// plain text, so Chrome would save them with a .txt extension; fetching the
// bytes here and handing chrome.downloads a data: URL keeps the real name.
async function downloadOne(url, filename, path) {
    let dataUrl;
    try {
        const res = await fetch(url, { cache: 'no-store' });
        if ( res.ok !== true ) {
            return { ok: false, error: `GitHub answered ${res.status}` };
        }
        const buffer = await res.arrayBuffer();
        dataUrl = `data:${mimeFor(path)};base64,${toBase64(buffer)}`;
    } catch ( e ) {
        return { ok: false, error: String(e?.message || e) };
    }
    return new Promise(resolve => {
        const listener = delta => {
            if ( delta.id !== id ) { return; }
            if ( delta.state?.current === 'complete' ) {
                browser.downloads.onChanged.removeListener(listener);
                resolve({ ok: true });
            } else if ( delta.state?.current === 'interrupted' ) {
                browser.downloads.onChanged.removeListener(listener);
                resolve({ ok: false, error: delta.error?.current || 'interrupted' });
            }
        };
        let id;
        browser.downloads.download({
            url: dataUrl,
            filename,
            conflictAction: 'overwrite',
            saveAs: false,
        }, downloadId => {
            const err = runtime.lastError;
            if ( err || typeof downloadId !== 'number' ) {
                resolve({ ok: false, error: err?.message || 'download failed' });
                return;
            }
            id = downloadId;
            browser.downloads.onChanged.addListener(listener);
        });
    });
}

async function sha256Hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function localHashes() {
    // The update.json shipped in this version lists the hashes of its own files.
    try {
        const res = await fetch(runtime.getURL('/update.json'), { cache: 'no-store' });
        const data = await res.json();
        return data.files || {};
    } catch {
        return {};
    }
}

async function applyWithDownloads(remote) {
    const local = await localHashes();
    const changed = [];
    for ( const [ path, hash ] of Object.entries(remote.files || {}) ) {
        if ( local[path] !== hash ) { changed.push(path); }
    }
    if ( changed.length === 0 ) {
        return { ok: true, method: 'downloads', changed: 0, reload: false };
    }
    const stamp = '?v=' + encodeURIComponent(remote.version);
    let failed = '';
    for ( const path of changed ) {
        const res = await downloadOne(RAW_BASE + path + stamp, `${DOWNLOAD_FOLDER}/${path}`, path);
        if ( res.ok !== true ) {
            failed = `${path}: ${res.error}`;
            break;
        }
    }
    if ( failed !== '' ) {
        return { ok: false, method: 'downloads', error: failed, changed: changed.length };
    }
    // Keep the hash list in the folder in step with the files just written.
    await downloadOne(UPDATE_URL + stamp, `${DOWNLOAD_FOLDER}/update.json`, 'update.json');
    return { ok: true, method: 'downloads', changed: changed.length, reload: true };
}

export async function applyUpdate() {
    await load();
    if ( applying ) { return applying; }
    applying = (async ( ) => {
        state.busy = true;
        try {
            const remote = await fetchLatest();
            if ( cmpVersion(remote.version, currentVersion()) <= 0 ) {
                state.latest = remote.version;
                state.available = false;
                state.error = '';
                await save();
                await paintIcon();
                return { ok: true, method: 'none', changed: 0, reload: false, message: 'You are on the latest version.' };
            }
            // 1. The helper script can write into the extension's own folder.
            const viaHelper = await sendToHost({ cmd: 'update', repo: REPO, branch: BRANCH });
            if ( viaHelper?.ok === true ) {
                state.latest = remote.version;
                state.available = false;
                state.applied = remote.version;
                state.error = '';
                await save();
                setTimeout(( ) => runtime.reload(), 350);
                return { ok: true, method: 'helper', changed: viaHelper.changed ?? -1, reload: true, version: remote.version };
            }
            // 2. Otherwise write the changed files into Downloads/FinalAdblocker.
            const result = await applyWithDownloads(remote);
            if ( result.ok === true ) {
                state.latest = remote.version;
                state.available = false;
                state.applied = remote.version;
                state.error = '';
                await save();
                if ( result.reload ) {
                    setTimeout(( ) => runtime.reload(), 350);
                }
                return Object.assign({ version: remote.version }, result);
            }
            state.error = result.error || 'update failed';
            await save();
            return result;
        } catch ( e ) {
            state.error = String(e?.message || e);
            await save();
            return { ok: false, error: state.error };
        } finally {
            state.busy = false;
            applying = null;
        }
    })();
    return applying;
}

/******************************************************************************/

export async function initUpdater() {
    await load();
    // If the version we wrote last time is now the running version, updates
    // through the Downloads folder work, so they can install on their own.
    if ( state.applied !== '' ) {
        if ( state.applied === currentVersion() ) {
            state.autoDownloads = true;
            state.applied = '';
            await save();
        }
    }
    refreshAvailable();
    await paintIcon();
    browser.alarms.create(ALARM, { periodInMinutes: PERIOD_MIN, delayInMinutes: 1 });
    browser.alarms.onAlarm.addListener(alarm => {
        if ( alarm.name !== ALARM ) { return; }
        checkForUpdate(true).then(async ( ) => {
            if ( state.available === false || state.busy ) { return; }
            if ( state.autoDownloads ) {
                applyUpdate();
                return;
            }
            const helper = await helperStatus();
            if ( helper.installed ) { applyUpdate(); }
        });
    });
    runtime.onInstalled.addListener(( ) => {
        setTimeout(( ) => checkForUpdate(true), 5000);
    });
    runtime.onStartup?.addListener(( ) => {
        checkForUpdate(false);
    });
}
