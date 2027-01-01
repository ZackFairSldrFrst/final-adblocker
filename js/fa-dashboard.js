/*******************************************************************************
    Final Adblocker — stats page
    What has been blocked, day by day, and whether a newer version is out.
******************************************************************************/

import { browser, runtime, sendMessage } from './ext.js';
import punycode from './punycode.js';

const $ = id => document.getElementById(id);
const numberFormat = new Intl.NumberFormat('en-US');
const fmt = n => numberFormat.format(Math.max(0, Math.round(Number(n) || 0)));

const dayShort = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const dateLong = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

const README_UPDATES = 'https://github.com/ZackFairSldrFrst/final-adblocker#automatic-updates';

const ui = {
    version: $('version'),
    since: $('since'),
    total: $('total'),
    totalSub: $('totalSub'),
    today: $('today'),
    todayNote: $('todayNote'),
    week: $('week'),
    weekNote: $('weekNote'),
    best: $('best'),
    bestNote: $('bestNote'),
    chart: $('chart'),
    chartTotal: $('chartTotal'),
    chartStart: $('chartStart'),
    currentVersion: $('currentVersion'),
    upDot: $('upDot'),
    upHeadline: $('upHeadline'),
    upDetail: $('upDetail'),
    install: $('install'),
    check: $('check'),
    upNote: $('upNote'),
    pausedEmpty: $('pausedEmpty'),
    pausedList: $('pausedList'),
    donate: $('donate'),
    reset: $('reset'),
};

const state = {
    stats: null,
    update: null,
    helper: { installed: false, version: '' },
    busy: false,
    checking: false,
    resetArmed: false,
    resetTimer: undefined,
};

/******************************************************************************/

function parseDayKey(key) {
    const [ y, m, d ] = key.split('-').map(n => parseInt(n, 10));
    return new Date(y, m - 1, d);
}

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
        return punycode.toUnicode(hostname);
    } catch {
        return hostname;
    }
}

/******************************************************************************/

function paintStats() {
    const stats = state.stats;
    if ( stats instanceof Object === false ) { return; }

    const days = Array.isArray(stats.days) ? stats.days : [];
    const todayKey = days.length !== 0 ? days[days.length - 1].date : '';
    let best = { date: '', count: 0 };
    let sum = 0;
    for ( const day of days ) {
        sum += day.count;
        if ( day.count > best.count ) { best = day; }
    }

    ui.total.textContent = fmt(stats.total);
    if ( stats.since ) {
        const when = new Date(stats.since);
        ui.since.textContent = isNaN(when.getTime())
            ? 'Since you installed it'
            : `Since ${dateLong.format(when)}`;
    } else {
        ui.since.textContent = 'Nothing blocked yet';
    }
    ui.totalSub.textContent = stats.total === 0
        ? 'Open a website and the count starts here.'
        : 'ads and trackers blocked';

    ui.today.textContent = fmt(stats.today);
    ui.todayNote.textContent = stats.today === 0 ? 'none yet' : 'so far';

    ui.week.textContent = fmt(stats.week);
    ui.weekNote.textContent = stats.week > 0
        ? `about ${fmt(Math.round(stats.week / 7))} a day`
        : '';

    ui.best.textContent = fmt(best.count);
    ui.bestNote.textContent = best.date
        ? dayShort.format(parseDayKey(best.date))
        : '';

    ui.chartTotal.textContent = sum > 0 ? `${fmt(sum)} blocked` : '';

    // Chart: one column per day, height against the best day.
    const max = Math.max(1, best.count);
    const fragment = document.createDocumentFragment();
    for ( const day of days ) {
        const date = parseDayKey(day.date);
        const col = document.createElement('div');
        col.className = 'fa-bar-col';
        if ( day.date === todayKey ) { col.dataset.today = 'true'; }

        const bar = document.createElement('div');
        bar.className = 'fa-bar';
        const pct = day.count === 0 ? 2 : Math.max(4, Math.round(day.count / max * 100));
        bar.style.height = `${pct}%`;
        col.title = `${dayShort.format(date)} \u00b7 ${fmt(day.count)} blocked`;

        const label = document.createElement('span');
        label.className = 'fa-bar-day';
        label.textContent = day.date === todayKey
            ? 'Now'
            : date.toLocaleDateString('en-US', { weekday: 'narrow' });
        label.setAttribute('aria-hidden', 'true');

        col.append(bar, label);
        fragment.append(col);
    }
    ui.chart.replaceChildren(fragment);
    ui.chartStart.textContent = days.length !== 0
        ? dayShort.format(parseDayKey(days[0].date))
        : '';
}

function paintUpdate() {
    const update = state.update;
    if ( update instanceof Object === false ) { return; }

    const current = update.current || '';
    const latest = update.latest || '';
    const savedForLater = update.applied && update.applied !== current;
    if ( ui.donate && typeof update.donate === 'string' && /^https:\/\//.test(update.donate) ) {
        ui.donate.href = update.donate;
    }

    ui.version.textContent = current ? `v${current}` : '';
    ui.currentVersion.textContent = current ? `on v${current}` : '';

    let tone = 'ok';
    let headline = 'Up to date';
    let detail = '';
    let note = '';
    let noteTone = '';
    let showInstall = false;

    if ( update.busy ) {
        tone = 'accent';
        headline = 'Updating…';
        detail = 'Installing the new version now.';
    } else if ( savedForLater ) {
        tone = 'warn';
        headline = 'Update saved';
        detail = `Version ${latest} was written to your Downloads/FinalAdblocker folder. ` +
            'Press Reload for Final Adblocker on chrome://extensions to finish.';
        noteTone = 'warn';
        note = 'This page only happens when Final Adblocker is loaded from another folder. ' +
            'See "Automatic updates" in the README to make it hands-free.';
    } else if ( update.available ) {
        tone = 'accent';
        headline = `Version ${latest} is ready`;
        detail = `You are on version ${current}. Installing takes a second and reloads Final Adblocker for you.`;
        showInstall = true;
    } else if ( update.error && update.latest === '' ) {
        tone = 'warn';
        headline = 'Could not reach GitHub';
        detail = 'Final Adblocker could not check for a new version just now.';
        noteTone = 'warn';
        note = 'Check your internet connection, then press Check for updates.';
    } else {
        detail = `You are on version ${current}, the newest one` +
            (update.checkedAt ? `, checked ${timeAgo(update.checkedAt)}.` : '.');
        if ( state.helper.installed || update.autoDownloads ) {
            note = 'Automatic installs are on. New versions arrive on their own, usually within a few hours of being published.';
        } else {
            note = 'New versions install themselves when Final Adblocker lives in your Downloads/FinalAdblocker folder, ' +
                'which is how the setup guide installs it. Somewhere else? Press Install update, or run ' +
                '<code>tools/install-updater.sh</code> once and it stays current from any folder. ' +
                `<a href="${README_UPDATES}" target="_blank" rel="noopener">How updates work</a>`;
        }
    }

    ui.upDot.dataset.tone = tone;
    ui.upHeadline.textContent = headline;
    ui.upDetail.textContent = detail;
    ui.upNote.dataset.tone = noteTone;
    ui.upNote.innerHTML = note;
    ui.install.hidden = showInstall === false;
    ui.install.disabled = state.busy;
    ui.install.textContent = 'Install update';
}

function paintPaused(hostnames) {
    const list = Array.isArray(hostnames) ? hostnames : [];
    ui.pausedEmpty.hidden = list.length !== 0;
    ui.pausedList.hidden = list.length === 0;
    const fragment = document.createDocumentFragment();
    for ( const hostname of list ) {
        const li = document.createElement('li');
        const name = document.createElement('span');
        name.className = 'fa-site-name';
        name.textContent = prettyHost(hostname);
        name.title = hostname;
        const button = document.createElement('button');
        button.className = 'fa-resume';
        button.type = 'button';
        button.textContent = 'Resume blocking';
        button.addEventListener('click', ( ) => resumeSite(hostname, button));
        li.append(name, button);
        fragment.append(li);
    }
    ui.pausedList.replaceChildren(fragment);
}

/******************************************************************************/

async function refreshStats() {
    try {
        const data = await sendMessage({ what: 'faStats' });
        if ( data instanceof Object === false ) { return; }
        state.stats = data.stats;
        state.update = data.update;
        paintStats();
        paintUpdate();
    } catch {
    }
}

async function refreshPaused() {
    try {
        const paused = await sendMessage({ what: 'faPaused' });
        paintPaused(paused);
    } catch {
    }
}

async function resumeSite(hostname, button) {
    button.disabled = true;
    button.textContent = 'Resuming…';
    try {
        await sendMessage({ what: 'faResume', hostname });
    } catch {
    }
    await refreshPaused();
}

async function checkForUpdates() {
    if ( state.checking ) { return; }
    state.checking = true;
    ui.check.disabled = true;
    ui.check.textContent = 'Checking…';
    try {
        const update = await sendMessage({ what: 'faCheckUpdate', force: true });
        if ( update instanceof Object ) {
            state.update = update;
            paintUpdate();
        }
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
    ui.check.disabled = true;
    ui.upDot.dataset.tone = 'accent';
    ui.upHeadline.textContent = 'Updating…';
    ui.upDetail.textContent = 'Installing the new version now.';
    let result = null;
    try {
        result = await sendMessage({ what: 'faApplyUpdate' });
    } catch {
    }
    state.busy = false;
    ui.check.disabled = false;
    if ( result && result.ok === true ) {
        ui.upHeadline.textContent = 'Updated';
        ui.upDetail.textContent = 'Reloading Final Adblocker with the new version…';
        if ( result.reload ) {
            self.setTimeout(( ) => self.location.reload(), 1600);
        } else {
            await refreshStats();
        }
        return;
    }
    ui.upHeadline.textContent = 'Update did not finish';
    ui.upDetail.textContent = (result && result.error) || 'Something got in the way. Try again.';
    ui.install.disabled = false;
    ui.upDot.dataset.tone = 'warn';
}

async function resetStats() {
    if ( state.resetArmed === false ) {
        state.resetArmed = true;
        ui.reset.textContent = 'Tap again to reset';
        state.resetTimer = self.setTimeout(( ) => {
            state.resetArmed = false;
            ui.reset.textContent = 'Reset stats';
        }, 4000);
        return;
    }
    self.clearTimeout(state.resetTimer);
    state.resetArmed = false;
    ui.reset.textContent = 'Reset stats';
    ui.reset.disabled = true;
    try {
        await sendMessage({ what: 'faResetStats' });
    } catch {
    }
    ui.reset.disabled = false;
    await refreshStats();
}

async function init() {
    try {
        const helper = await sendMessage({ what: 'faHelperStatus' });
        if ( helper instanceof Object ) { state.helper = helper; }
    } catch {
    }
    await refreshStats();
    await refreshPaused();

    // Keep the numbers live while the page is open.
    self.setInterval(( ) => {
        if ( document.visibilityState === 'visible' ) { refreshStats(); }
    }, 4000);
    document.addEventListener('visibilitychange', ( ) => {
        if ( document.visibilityState === 'visible' ) {
            refreshStats();
            refreshPaused();
        }
    });
    browser.storage.onChanged?.addListener(( ) => refreshPaused());
}

ui.check.addEventListener('click', checkForUpdates);
ui.install.addEventListener('click', installUpdate);
ui.reset.addEventListener('click', resetStats);

init().catch(( ) => {
    ui.upHeadline.textContent = 'Something went wrong loading stats';
});
