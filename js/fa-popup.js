/*******************************************************************************
    Final Adblocker — popup
    One switch for the site you are on, one number for this page, and a line
    about updates. Nothing else.
******************************************************************************/

import { browser, runtime, sendMessage } from './ext.js';
import punycode from './punycode.js';

const $ = id => document.getElementById(id);
const numberFormat = new Intl.NumberFormat('en-US');
const fmt = n => numberFormat.format(Math.max(0, Math.round(Number(n) || 0)));

const ui = {
    host: $('host'),
    siteDot: $('siteDot'),
    siteStatus: $('siteStatus'),
    toggle: $('toggle'),
    toggleLabel: $('toggleLabel'),
    numbers: $('numbers'),
    hero: $('hero'),
    pageCount: $('pageCount'),
    totalCount: $('totalCount'),
    todayCount: $('todayCount'),
    updateBox: $('updateBox'),
    install: $('install'),
    installTitle: $('installTitle'),
    installSub: $('installSub'),
    updateNote: $('updateNote'),
    updateDot: $('updateDot'),
    updateStatus: $('updateStatus'),
    check: $('check'),
    stats: $('stats'),
    donate: $('donate'),
    version: $('version'),
};

const state = {
    tabId: null,
    url: '',
    hostname: '',
    isWeb: false,
    level: 0,
    autoReload: true,
    stats: null,
    update: null,
    busy: false,
    checking: false,
};

/******************************************************************************/

function timeAgo(timestamp) {
    if ( !timestamp ) { return ''; }
    const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
    if ( seconds < 50 ) { return 'just now'; }
    const minutes = Math.round(seconds / 60);
    if ( minutes < 60 ) { return `${minutes} min ago`; }
    const hours = Math.round(minutes / 60);
    if ( hours < 24 ) { return `${hours} h ago`; }
    const days = Math.round(hours / 24);
    return days === 1 ? 'yesterday' : `${days} days ago`;
}

function prettyHost(hostname) {
    try {
        return punycode.toUnicode(hostname).replace(/^www\./i, '');
    } catch {
        return hostname.replace(/^www\./i, '');
    }
}

/******************************************************************************/

function paintSite() {
    if ( state.isWeb === false ) {
        ui.host.textContent = 'No website open';
        ui.siteDot.dataset.tone = 'muted';
        ui.siteStatus.textContent = 'Open a website to see Final Adblocker work';
        ui.toggle.hidden = true;
        ui.hero.hidden = true;
        return;
    }
    ui.host.textContent = prettyHost(state.hostname);
    ui.host.title = state.hostname;
    ui.toggle.hidden = false;
    ui.hero.hidden = false;

    const on = state.level !== 0;
    ui.toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
    ui.toggleLabel.textContent = on ? 'Blocking this site' : 'Paused on this site';
    ui.siteDot.dataset.tone = on ? 'ok' : 'muted';
    ui.siteStatus.textContent = on
        ? 'Ads and trackers are blocked here'
        : 'Ads are allowed on this site';
}

function paintStats() {
    const stats = state.stats;
    if ( stats instanceof Object === false ) { return; }
    ui.numbers.hidden = false;
    ui.pageCount.textContent = fmt(stats.page);
    ui.totalCount.textContent = fmt(stats.total);
    ui.todayCount.textContent = fmt(stats.today);
}

function paintUpdate() {
    const update = state.update;
    if ( update instanceof Object === false ) { return; }
    ui.version.textContent = update.current ? `v${update.current}` : '';

    const current = update.current || '';
    const latest = update.latest || '';
    const savedForLater = update.applied && update.applied !== current;

    // The status line under the numbers
    let tone = 'ok';
    let text = 'Up to date';
    if ( update.busy ) {
        tone = 'accent';
        text = 'Updating…';
    } else if ( savedForLater ) {
        tone = 'warn';
        text = 'Update saved to Downloads/FinalAdblocker';
    } else if ( update.available ) {
        tone = 'accent';
        text = `Version ${latest} is ready`;
    } else if ( update.error && update.latest === '' ) {
        tone = 'warn';
        text = 'Can\u2019t reach GitHub right now';
    } else if ( update.checkedAt ) {
        text = `Up to date \u00b7 checked ${timeAgo(update.checkedAt)}`;
    } else {
        tone = 'muted';
        text = 'Not checked yet';
    }
    ui.updateDot.dataset.tone = tone;
    ui.updateStatus.textContent = text;

    // The Donate link can be pointed somewhere else from update.json.
    if ( ui.donate && typeof update.donate === 'string' && /^https:\/\//.test(update.donate) ) {
        ui.donate.href = update.donate;
    }

    // The update button
    const showInstall = update.available === true && savedForLater === false;
    ui.updateBox.hidden = showInstall === false && savedForLater === false;
    ui.install.hidden = showInstall === false;
    if ( showInstall ) {
        ui.installTitle.textContent = `Update to ${latest}`;
        ui.installSub.textContent = 'One tap installs it and reloads.';
    }

    if ( savedForLater ) {
        ui.updateNote.hidden = false;
        ui.updateNote.textContent =
            'Final Adblocker saved the new version to your Downloads/FinalAdblocker folder. ' +
            'Press Reload for it on chrome://extensions to finish.';
    } else if ( update.error && update.latest === '' ) {
        ui.updateNote.hidden = false;
        ui.updateNote.textContent = 'Check your internet connection and try again.';
    } else {
        ui.updateNote.hidden = true;
        ui.updateNote.textContent = '';
    }
}

/******************************************************************************/

async function toggleSite() {
    if ( state.busy || state.isWeb === false ) { return; }
    state.busy = true;
    ui.toggle.disabled = true;
    const before = state.level;
    const after = before === 0 ? 2 : 0;
    // Paint the new state right away so the tap feels instant.
    state.level = after;
    paintSite();
    try {
        const actual = await sendMessage({
            what: 'setFilteringMode',
            hostname: state.hostname,
            level: after,
        });
        if ( typeof actual === 'number' && actual !== state.level ) {
            state.level = actual;
            paintSite();
        }
    } catch {
        state.level = before;
        paintSite();
    }
    state.busy = false;
    ui.toggle.disabled = false;
    if ( state.level !== before && state.autoReload && state.tabId !== null ) {
        self.setTimeout(( ) => {
            try {
                browser.tabs.reload(state.tabId);
            } catch {
            }
        }, 437);
    }
}

async function checkForUpdates() {
    if ( state.checking ) { return; }
    state.checking = true;
    ui.check.disabled = true;
    ui.check.textContent = 'Checking…';
    try {
        state.update = await sendMessage({ what: 'faCheckUpdate', force: true });
        paintUpdate();
    } catch {
    }
    state.checking = false;
    ui.check.disabled = false;
    ui.check.textContent = 'Check for updates';
}

async function installUpdate() {
    if ( state.busy ) { return; }
    state.busy = true;
    ui.install.disabled = true;
    ui.installTitle.textContent = 'Updating…';
    ui.installSub.textContent = 'Hold on a moment.';
    let result = null;
    try {
        result = await sendMessage({ what: 'faApplyUpdate' });
    } catch {
    }
    if ( result && result.ok === true ) {
        ui.installTitle.textContent = 'Updated';
        ui.installSub.textContent = 'Reloading Final Adblocker…';
        return;
    }
    ui.install.disabled = false;
    state.busy = false;
    ui.installTitle.textContent = 'Try again';
    ui.installSub.textContent = 'The update did not finish.';
    ui.updateNote.hidden = false;
    ui.updateNote.textContent = (result && result.error) || 'The update did not finish.';
}

/******************************************************************************/

async function refreshStats() {
    try {
        const data = await sendMessage({ what: 'faStats', tabId: state.tabId });
        if ( data instanceof Object === false ) { return; }
        state.stats = data.stats;
        state.update = data.update;
        paintStats();
        paintUpdate();
    } catch {
    }
}

async function init() {
    const [ tab ] = await browser.tabs.query({ active: true, currentWindow: true });
    if ( tab instanceof Object ) {
        state.tabId = typeof tab.id === 'number' ? tab.id : null;
        try {
            let url = new URL(tab.url);
            const strictBlockURL = runtime.getURL('/strictblock.');
            if ( url.href.startsWith(strictBlockURL) ) {
                url = new URL(url.hash.slice(1));
            }
            state.url = url.href;
            if ( /^https?:$/.test(url.protocol) && url.hostname !== '' ) {
                state.isWeb = true;
                state.hostname = url.hostname;
            }
        } catch {
        }
    }

    if ( state.isWeb ) {
        try {
            const panel = await sendMessage({
                what: 'popupPanelData',
                hostname: state.hostname,
            });
            if ( panel instanceof Object ) {
                state.level = Number(panel.level) || 0;
                state.autoReload = panel.autoReload !== false;
            }
        } catch {
        }
    }
    paintSite();
    await refreshStats();
    // A fresh look at GitHub, at most every 15 minutes.
    try {
        const update = await sendMessage({ what: 'faCheckUpdate', force: false });
        if ( update instanceof Object ) {
            state.update = update;
            paintUpdate();
        }
    } catch {
    }
}

ui.toggle.addEventListener('click', toggleSite);
ui.install.addEventListener('click', installUpdate);
ui.check.addEventListener('click', checkForUpdates);
ui.stats.addEventListener('click', ( ) => {
    runtime.openOptionsPage();
    self.close();
});

init().catch(( ) => {
    ui.host.textContent = 'Final Adblocker';
    ui.siteStatus.textContent = 'Something went wrong loading this panel.';
});
