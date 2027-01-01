#!/usr/bin/env python3
"""Final Adblocker update helper (native messaging host).

Chrome starts this small script when the extension asks it to install an
update. It downloads the latest version of the repository from GitHub and
copies the files into the extension folder that Chrome has loaded, then the
extension reloads itself.

It is optional. Without it, updates are written into the Downloads folder
instead (which only works when the extension lives in Downloads/FinalAdblocker).

Install it with:  bash tools/install-updater.sh <extension-id>
"""

import json
import os
import shutil
import struct
import sys
import tarfile
import tempfile
import urllib.request

HOST_VERSION = '1.0'

# Files in the repository that the running extension does not need.
SKIP_TOP = {'.github', 'docs', 'tools', '.git'}
SKIP_FILES = {'README.md', 'CREDITS.md', '.gitignore', '.DS_Store', 'log.txt'}


def config_dir():
    if sys.platform == 'darwin':
        base = os.path.expanduser('~/Library/Application Support')
    elif os.name == 'nt':
        base = os.environ.get('APPDATA') or os.path.expanduser('~')
    else:
        base = os.environ.get('XDG_CONFIG_HOME') or os.path.expanduser('~/.config')
    return os.path.join(base, 'FinalAdblocker')


def read_message():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    (size,) = struct.unpack('@I', raw)
    data = sys.stdin.buffer.read(size)
    if len(data) < size:
        return None
    return json.loads(data.decode('utf-8'))


def send_message(obj):
    data = json.dumps(obj).encode('utf-8')
    sys.stdout.buffer.write(struct.pack('@I', len(data)))
    sys.stdout.buffer.write(data)
    sys.stdout.buffer.flush()


def download_tarball(repo, branch, dest):
    url = f'https://codeload.github.com/{repo}/tar.gz/refs/heads/{branch}'
    request = urllib.request.Request(url, headers={'User-Agent': 'FinalAdblocker-Updater'})
    with urllib.request.urlopen(request, timeout=180) as response, open(dest, 'wb') as out:
        shutil.copyfileobj(response, out)


def copy_tree(source, target):
    changed = 0
    for root, dirs, files in os.walk(source):
        rel_root = os.path.relpath(root, source)
        rel_root = '' if rel_root == '.' else rel_root
        top = rel_root.split(os.sep)[0]
        if rel_root and top in SKIP_TOP:
            dirs[:] = []
            continue
        for name in files:
            rel = os.path.join(rel_root, name) if rel_root else name
            if rel in SKIP_FILES or name.endswith('.pyc'):
                continue
            src = os.path.join(root, name)
            dst = os.path.join(target, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            if os.path.exists(dst):
                with open(src, 'rb') as a, open(dst, 'rb') as b:
                    if a.read() == b.read():
                        continue
            shutil.copyfile(src, dst)
            changed += 1
    return changed


def do_update(repo, branch):
    conf_path = os.path.join(config_dir(), 'config.json')
    try:
        with open(conf_path, 'r', encoding='utf-8') as f:
            extension_dir = json.load(f).get('extensionDir', '')
    except Exception as e:
        return {'ok': False, 'error': f'No helper settings found ({e}). Run tools/install-updater.sh again.'}
    if not extension_dir or not os.path.isdir(extension_dir):
        return {'ok': False, 'error': f'Extension folder not found: {extension_dir}'}

    work = tempfile.mkdtemp(prefix='fa-update-')
    try:
        archive = os.path.join(work, 'repo.tar.gz')
        download_tarball(repo, branch, archive)
        with tarfile.open(archive, 'r:gz') as tar:
            tar.extractall(work)
        roots = [os.path.join(work, n) for n in os.listdir(work)
                 if os.path.isdir(os.path.join(work, n))]
        if not roots:
            return {'ok': False, 'error': 'The download had no files.'}
        source = roots[0]
        changed = copy_tree(source, extension_dir)
        version = ''
        try:
            with open(os.path.join(extension_dir, 'manifest.json'), 'r', encoding='utf-8') as f:
                version = json.load(f).get('version', '')
        except Exception:
            pass
        return {'ok': True, 'changed': changed, 'version': version}
    finally:
        shutil.rmtree(work, ignore_errors=True)


def main():
    message = read_message()
    if message is None:
        return
    cmd = message.get('cmd', '')
    if cmd == 'ping':
        send_message({'ok': True, 'version': HOST_VERSION})
    elif cmd == 'update':
        repo = message.get('repo') or 'ZackFairSldrFrst/final-adblocker'
        branch = message.get('branch') or 'main'
        try:
            send_message(do_update(repo, branch))
        except Exception as e:
            send_message({'ok': False, 'error': str(e)})
    else:
        send_message({'ok': False, 'error': f'Unknown command: {cmd}'})


if __name__ == '__main__':
    main()
