# Credits

Final Adblocker is free and open source. This file lists the work it builds on.

## Filter lists

The blocking rules in `rulesets/` are compiled from community-maintained filter lists:

- **EasyList** and **EasyPrivacy**, by the EasyList authors: https://easylist.to
- **Peter Lowe's Ad and tracking server list**: https://pgl.yoyo.org/adservers
- **URLhaus malicious URL blocklist**, by the malware-filter project: https://gitlab.com/malware-filter/urlhaus-filter
- The core ad, tracker and badware rulesets, compiled from the community filter-list project that shares its rules under GPLv3
- Optional lists (annoyances, regional lists and more) come from the same open filter-list ecosystem

Each list keeps its own licence from its authors.

## Libraries

- **s14e-serializer** and **lz4-wasm** (serialisation helpers, MIT): https://github.com/gorhill/s14e-serializer
- **CodeMirror** (text editor used in the developer tools pages, MIT): https://codemirror.net
- **Icon set** by Font Awesome (CC BY 4.0): https://fontawesome.com

## Fonts

- **Instrument Sans** and **Instrument Serif**, by Instrument, under the SIL Open Font License 1.1 (bundled in `fonts/`)

## Interface and updates

The interface in this repository (the one-switch popup, the stats dashboard, the updater, the icons and this README) was written for Final Adblocker. The blocking engine underneath is a fork of an earlier GPLv3 content-blocker codebase, with the names, pages and design replaced.

## Supporting the project

Final Adblocker is free to use. Donations are welcome at https://ko-fi.com/zackfairsldrfrst

## Licence

Final Adblocker is released under the **GNU General Public License v3.0**. See
[LICENSE.txt](LICENSE.txt).

Not affiliated with Google or Chrome.
