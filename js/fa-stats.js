/*******************************************************************************
    Final Adblocker — stats
    Counts every request the blocker stops, per tab and all-time, and keeps a
    small daily history for the chart. Counts come from Chrome's own
    "rule matched" feedback (available to unpacked extensions).
******************************************************************************/

import {
    browser,
    localRead,
    localWrite,
    runtime,
    sessionRead,
    sessionWrite,
} from './ext.js';

const dnr = browser.declarativeNetRequest;

const KEY_STATS = 'faStats';
const KEY_TABS = 'faTabCounts';
const KEEP_DAYS = 30;

let stats = { total: 0, daily: {}, since: '' };
let loaded = false;
let dirty = false;
let flushTimer;
let tabCounts = new Map();
let tabDirty = false;
let tabFlushTimer;
let allowIds = null;      // Map<rulesetId, Set<ruleId>> for "allow" rules
let modifyIds = null;     // Map<rulesetId, Set<ruleId>> for header-only rules
let pending = [];         // events that arrive before the id lists are ready

/******************************************************************************/

export function dayKey(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
}

function pruneDaily(daily) {
    const keep = new Set();
    const now = new Date();
    for ( let i = 0; i < KEEP_DAYS; i++ ) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        keep.add(dayKey(d));
    }
    for ( const k of Object.keys(daily) ) {
        if ( keep.has(k) === false ) { delete daily[k]; }
    }
    return daily;
}

async function loadIds() {
    if ( allowIds !== null ) { return; }
    allowIds = new Map();
    modifyIds = new Map();
    try {
        const res = await fetch(runtime.getURL('/js/fa-rules.json'));
        const data = await res.json();
        for ( const [ rs, ids ] of Object.entries(data.allow || {}) ) {
            allowIds.set(rs, new Set(ids));
        }
        for ( const [ rs, ids ] of Object.entries(data.modify || {}) ) {
            modifyIds.set(rs, new Set(ids));
        }
    } catch {
    }
    if ( pending.length !== 0 ) {
        const list = pending;
        pending = [];
        for ( const info of list ) { onMatched(info); }
    }
}

async function load() {
    if ( loaded ) { return; }
    loaded = true;
    const saved = await localRead(KEY_STATS);
    if ( saved && typeof saved === 'object' ) {
        stats = {
            total: Number(saved.total) || 0,
            daily: pruneDaily(Object.assign({}, saved.daily || {})),
            since: saved.since || '',
        };
    }
    const tabs = await sessionRead(KEY_TABS);
    if ( tabs && typeof tabs === 'object' ) {
        tabCounts = new Map(Object.entries(tabs).map(([ k, v ]) => [ Number(k), Number(v) || 0 ]));
    }
    loadIds();
}

function scheduleFlush() {
    dirty = true;
    if ( flushTimer !== undefined ) { return; }
    flushTimer = setTimeout(( ) => {
        flushTimer = undefined;
        flush();
    }, 2000);
}

function scheduleTabFlush() {
    tabDirty = true;
    if ( tabFlushTimer !== undefined ) { return; }
    tabFlushTimer = setTimeout(( ) => {
        tabFlushTimer = undefined;
        flushTabs();
    }, 2000);
}

async function flush() {
    if ( dirty === false ) { return; }
    dirty = false;
    await localWrite(KEY_STATS, stats);
}

async function flushTabs() {
    if ( tabDirty === false ) { return; }
    tabDirty = false;
    const obj = {};
    for ( const [ k, v ] of tabCounts ) { obj[k] = v; }
    await sessionWrite(KEY_TABS, obj);
}

/******************************************************************************/

function bump(tabId) {
    if ( stats.since === '' ) {
        stats.since = new Date().toISOString();
    }
    stats.total += 1;
    const k = dayKey();
    stats.daily[k] = (stats.daily[k] || 0) + 1;
    scheduleFlush();
    if ( typeof tabId === 'number' && tabId >= 0 ) {
        tabCounts.set(tabId, (tabCounts.get(tabId) || 0) + 1);
        scheduleTabFlush();
    }
}

function isBlockingMatch(rule) {
    const rs = rule?.rulesetId;
    if ( typeof rs !== 'string' || rs === '' ) { return false; }
    if ( rs.startsWith('_') ) { return false; }     // dynamic/session rules
    const ruleId = rule.ruleId;
    const allow = allowIds.get(rs);
    if ( allow && allow.has(ruleId) ) { return false; }
    const modify = modifyIds.get(rs);
    if ( modify && modify.has(ruleId) ) { return false; }
    return true;
}

function onMatched(info) {
    if ( allowIds === null ) {
        pending.push(info);
        return;
    }
    const rule = info?.rule;
    if ( isBlockingMatch(rule) === false ) { return; }
    const tabId = info?.request?.tabId;
    bump(tabId);
}

function resetTab(tabId) {
    if ( tabCounts.has(tabId) === false ) { return; }
    tabCounts.delete(tabId);
    scheduleTabFlush();
}

/******************************************************************************/

export async function initStats() {
    if ( typeof dnr?.onRuleMatchedDebug?.addListener === 'function' ) {
        dnr.onRuleMatchedDebug.addListener(onMatched);
    }
    await load();
    browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
        if ( changeInfo.status === 'loading' || typeof changeInfo.url === 'string' ) {
            resetTab(tabId);
        }
    });
    browser.tabs.onRemoved.addListener(tabId => {
        resetTab(tabId);
    });
}

/******************************************************************************/

export async function getPageCount(tabId) {
    await load();
    return tabCounts.get(tabId) || 0;
}

export async function getStats(tabId) {
    await load();
    await flush();
    const today = dayKey();
    const days = [];
    const now = new Date();
    for ( let i = 13; i >= 0; i-- ) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const k = dayKey(d);
        days.push({ date: k, count: stats.daily[k] || 0 });
    }
    let week = 0;
    for ( let i = 0; i < 7; i++ ) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        week += stats.daily[dayKey(d)] || 0;
    }
    return {
        page: typeof tabId === 'number' ? (tabCounts.get(tabId) || 0) : 0,
        total: stats.total,
        today: stats.daily[today] || 0,
        week,
        days,
        since: stats.since,
    };
}

export async function resetAllStats() {
    await load();
    stats = { total: 0, daily: {}, since: '' };
    dirty = true;
    await flush();
}
