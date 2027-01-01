#!/usr/bin/env node
/*
 * Cut a new release of Final Adblocker.
 *
 *   node tools/release.mjs            bump the version to now (UTC), rebuild update.json
 *   node tools/release.mjs --no-bump  keep the version, rebuild update.json
 *   node tools/release.mjs --version 2027.0115.0930   set a specific version
 *
 * The version is written into manifest.json and into update.json. update.json
 * is what the installed extension reads to find out a new version exists, and
 * it lists a SHA-256 hash of every file the extension uses, so the extension
 * only downloads the files that actually changed.
 *
 * The GitHub workflow (.github/workflows/release.yml) runs this on every push
 * to main, then commits the result back with the message "Release v<version>".
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

// Files that are part of the project but not needed by the running extension.
const SKIP_DIRS = new Set(['.git', '.github', 'docs', 'tools', 'node_modules', '_metadata']);
const SKIP_FILES = new Set([
    'update.json', 'README.md', 'CREDITS.md', 'log.txt', '.gitignore', '.DS_Store',
]);

function walk(dir, out = []) {
    for ( const name of readdirSync(dir) ) {
        if ( name === '.DS_Store' ) { continue; }
        const full = join(dir, name);
        const st = statSync(full);
        if ( st.isDirectory() ) {
            if ( SKIP_DIRS.has(name) ) { continue; }
            walk(full, out);
        } else if ( st.isFile() ) {
            const rel = relative(ROOT, full).split(sep).join('/');
            if ( SKIP_FILES.has(rel) ) { continue; }
            if ( rel.endsWith('.pyc') || rel.endsWith('.map') ) { continue; }
            out.push(rel);
        }
    }
    return out;
}

function sha256(path) {
    return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function nowStamp() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}.${p(d.getUTCHours())}${p(d.getUTCMinutes())}`;
}

const args = process.argv.slice(2);
const noBump = args.includes('--no-bump');
const vi = args.indexOf('--version');
const forced = vi !== -1 ? args[vi + 1] : '';

const manifestPath = join(ROOT, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

let version = manifest.version;
if ( forced ) {
    version = forced;
} else if ( noBump !== true ) {
    const stamp = nowStamp();
    // Never go backwards: if this minute is not newer, step one minute past the old one.
    if ( stamp > version ) {
        version = stamp;
    } else {
        const [y, md, hm] = version.split('.');
        let total = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(2, 4)) + 1;
        const day = new Date(Date.UTC(Number(y), Number(md.slice(0, 2)) - 1, Number(md.slice(2, 4))));
        day.setUTCDate(day.getUTCDate() + Math.floor(total / 1440));
        total %= 1440;
        const p = n => String(n).padStart(2, '0');
        version = `${day.getUTCFullYear()}.${p(day.getUTCMonth() + 1)}${p(day.getUTCDate())}.${p(Math.floor(total / 60))}${p(total % 60)}`;
    }
}

if ( manifest.version !== version ) {
    manifest.version = version;
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
}

const files = {};
for ( const rel of walk(ROOT).sort() ) {
    files[rel] = sha256(join(ROOT, rel));
}

const update = {
    version,
    published: new Date().toISOString(),
    donate: 'https://ko-fi.com/zackfairsldrfrst',
    files,
};
writeFileSync(join(ROOT, 'update.json'), JSON.stringify(update, null, 2) + '\n');

console.log(`Release v${version}: ${Object.keys(files).length} files hashed into update.json`);
