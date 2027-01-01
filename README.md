<p align="center">
  <img src="img/icon_128.png" width="88" height="88" alt="Final Adblocker">
</p>

<h1 align="center">Final Adblocker</h1>

<p align="center"><strong>The internet, without the ads.</strong><br>
One switch. Nothing to set up. No store, no account, no tracking.</p>

---

Final Adblocker blocks ads, trackers, pop-ups and other junk on every website you open, including **YouTube** (video ads are skipped, not just hidden). There is nothing to configure: it is on from the moment you install it, and the only control is one switch to pause it on a site when you need to.

It runs on the same battle-tested blocking engine that powers one of the most widely used ad blockers in the world, rebuilt with a new, deliberately simple interface. Everything is open source under the GPLv3 licence.

## Install (about 1 minute)

You do not need the Chrome Web Store. You load the folder straight into Chrome, which is free and always works.

1. **Download the latest release.** Open [Releases](https://github.com/ZackFairSldrFrst/final-adblocker/releases/latest) and download `FinalAdblocker-v….zip` (every version is there, with the version number and date). If you prefer, the green **Code** button also works.
2. **Unzip it.** The release zip already contains a folder called `FinalAdblocker`.
3. **Move that `FinalAdblocker` folder into your Downloads folder.** The path should be:
   - Mac: `/Users/yourname/Downloads/FinalAdblocker`
   - Windows: `C:\Users\yourname\Downloads\FinalAdblocker`

   This one step is what makes one-click updates work later. Keep the folder there.
4. **Open Chrome and go to `chrome://extensions`.**
5. Turn on **Developer mode** (the switch in the top-right corner).
6. Click **Load unpacked** and choose the `FinalAdblocker` folder. That's it.
7. Click the puzzle-piece icon in Chrome's toolbar and pin Final Adblocker so its icon stays visible.

Open any site with ads. The badge under the icon shows how many things were blocked on that page.

> Works in Chrome and in other Chromium browsers (Edge, Brave, Arc, Chromium). The optional update helper in the "Automatic updates" section below is macOS + Chrome only; everything else works everywhere.

## How to use it

Click the icon in your toolbar. That is the whole app:

- **One switch** turns blocking on or off for the site you are on. Off is remembered for that site, so you can pause it on a site that breaks and turn it back on whenever you like.
- **Numbers**: how many ads and trackers were blocked on this page, today, and all time.
- **Stats** opens a small dashboard with your totals, a two-week chart, paused sites, and the update controls.

No filter lists to choose. No rule editor. No settings page with 80 switches. If you want the defaults, it already has the defaults.

<p align="center">
  <img src="docs/popup-light.png" width="300" alt="The Final Adblocker popup: one switch, the site name, and how many ads it blocked">
  <img src="docs/popup-dark.png" width="300" alt="The same popup in dark mode">
</p>

<p align="center">
  <img src="docs/dashboard-light.png" width="760" alt="The stats dashboard: total blocked, last 14 days chart, updates and paused sites">
</p>

## Does it really block YouTube ads?

Yes. It uses network rules to stop the ad requests before they load, plus scriptlets to skip the ads YouTube plays inside the video player. You will not see the "Ad will end in 5..." card.

YouTube changes its code from time to time. When it does, the fix is a new version of this repository, and your copy picks it up through the updater below.

## Why load it unpacked instead of publishing to the Chrome Web Store?

- **No Manifest V2 deadlines.** Chrome no longer runs older Manifest V2 extensions, and the Web Store only accepts Manifest V3. This project is built as Manifest V3, and because you load it unpacked, Chrome does not put it through the store's review, limits or removal decisions.
- **No waiting.** When the code here changes, your copy updates straight from GitHub.
- **Nothing between you and the code.** You can read every file in this folder.

Chrome may show a small notice on some versions saying the extension was loaded in developer mode, and `chrome://extensions` will say "loaded unpacked". That is normal for developer-mode extensions and the blocker still runs. If Chrome ever turns it off after a browser update, just flip it back on in `chrome://extensions`, or click **Load unpacked** again on the same folder. Your stats and paused sites are kept.

## Automatic updates

Final Adblocker updates itself from this repository. No store, no reinstall.

- Every 6 hours (and whenever you open the popup or the dashboard) it reads [`update.json`](update.json) from this repo and compares it with the version it is running.
- When a newer version exists, the toolbar icon changes to the dark one with the orange slash and the popup shows an **Update available** button.
- Press it once. Only the files that changed are downloaded from GitHub, written into your `Downloads/FinalAdblocker` folder, and the extension reloads on the new version.
- From then on it installs new versions on its own. You can always check by hand: open the dashboard and press **Check for updates**.

If you keep the folder somewhere else, or you want updates to work without the Downloads folder trick, install the optional helper (macOS, Chrome):

1. Open `chrome://extensions` with Developer mode on and copy the **ID** shown under Final Adblocker (32 letters, like `abcdefghijklmnopabcdefghijklmnop`).
2. In a terminal, from the folder you loaded into Chrome, run:

   ```bash
   bash tools/install-updater.sh <your-extension-id>
   ```

3. Open the dashboard and press **Check for updates** once. The helper now writes updates straight into the folder Chrome is using.

The helper is a tiny Python script (`tools/fa-host.py`) that downloads the latest version of this repository and copies the changed files in. Nothing else. If you do not want to use it, the Downloads-folder updater above works without it.

## Privacy

- No accounts, no sign-up, no analytics, no telemetry, no "acceptable ads" deals.
- Nothing about the pages you visit leaves your computer. Blocking happens on your machine using the rules bundled in this folder.
- The only network request the extension makes is to this repository on GitHub: once every 6 hours to read `update.json`, and to download changed files when an update is installed. The blocker itself never phones home.
- No third-party servers, no proxy, no VPN. Your traffic is not routed anywhere.

## For developers

The repository root **is** the extension: `manifest.json`, `popup.html`, `dashboard.html`, `js/`, `css/`, `rulesets/`, `img/`, `fonts/`.

| Path | What it is |
| --- | --- |
| `js/background.js` | Service worker: loads the rulesets and handles messages |
| `js/fa-popup.js`, `popup.html` | The one-switch popup |
| `js/fa-dashboard.js`, `dashboard.html` | Stats, paused sites, update controls |
| `js/fa-stats.js` | Counts blocked requests (per page, per day, all time) |
| `js/fa-updater.js` | Checks `update.json`, downloads and installs updates |
| `js/fa-rules.json` | Which rule IDs are "block" vs "allow", so the counter stays honest |
| `rulesets/` | Compiled blocking rules (ads, trackers, malware, annoyances) |
| `tools/release.mjs` | Bumps the version and rebuilds `update.json` |
| `tools/fa-host.py`, `tools/install-updater.sh` | Optional native update helper |
| `tools/make-icons.py` | Draws every icon and logo from one shape (needs Pillow) |
| `.github/workflows/release.yml` | Runs the release on every push to `main` |

**Cutting a release:** just push to `main`. The workflow bumps the version in `manifest.json` to the current UTC date and time (`YYYY.MMDD.HHMM`), rebuilds `update.json` with a SHA-256 hash for every file the extension uses, and commits both as `Release v<version>`. Installed copies see the new version on their next check. To do it locally instead: `node tools/release.mjs`.

**Editing the popup or dashboard:** change the files, then press the reload arrow on the Final Adblocker card in `chrome://extensions`.

## FAQ

**Is this safe?** Yes. Everything runs locally, it is plain readable JavaScript and JSON, and the whole project is open source under GPLv3. You can audit any file before loading it.

**Why is it called Final Adblocker?** Because for most people the ideal ad blocker is the last one they ever have to set up: install it, forget it, it just blocks.

**Does it slow down browsing?** Barely. Blocking requests means there is less to download, so pages usually load faster, not slower. The engine is highly optimised and the rules are compiled ahead of time.

**What happens if I turn off Developer mode?** Chrome disables unpacked extensions when Developer mode is off. Turn it back on and the blocker comes back with your stats intact.

**I clicked Remove by accident.** Load the same folder again with **Load unpacked**. Your stats live in the extension's own storage, so they are gone if you removed it; paused sites and settings come back with the folder.

**Can I use it in Edge, Brave or Arc?** Yes. Any Chromium browser can load unpacked extensions the same way (`edge://extensions` in Edge, for example).

**Does it block ads in apps, or outside the browser?** It blocks inside the browser, on every website, including YouTube and other video sites. For system-wide blocking on phones and desktops you would point DNS at a blocking resolver; this project is the browser half.

**Something on a site broke.** Open the popup and switch Final Adblocker off for that site. Turn it back on when you are done.

**Why is the update check every 6 hours?** It is a single tiny JSON file, so it is cheap for GitHub and for you. You can always press **Check for updates** in the dashboard to check right away.

## Support the project

Final Adblocker is free, has no ads and no paid tier. If it saves you time, you can buy the author a coffee: **[ko-fi.com/zackfairsldrfrst](https://ko-fi.com/zackfairsldrfrst)**. Donations are optional and go straight to keeping the rules and the updater running.

## Credits and licence

Final Adblocker is built on an open-source GPLv3 blocking engine and uses community filter lists. See [CREDITS.md](CREDITS.md) for the full list. Licensed under [GPLv3](LICENSE.txt).

Not affiliated with Google or Chrome.
