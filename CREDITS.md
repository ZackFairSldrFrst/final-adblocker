# Credits

Final Adblocker would not exist without the work of other people. This file
says who did what.

## The blocking engine

The network filtering, cosmetic filtering, scriptlet engine, ruleset compiler
and default blocking rules come from **uBlock Origin Lite**, written by
**Raymond Hill** (gorhill) and contributors, and released under the GPLv3:

- https://github.com/gorhill/uBlock
- https://github.com/uBlockOrigin/uBOL-home

The interface in this repository (the one-switch popup, the stats dashboard,
the updater and the icons) is new. The engine underneath is theirs, and the
licence of this project is GPLv3 to match.

## Filter lists

The blocking rules bundled in `rulesets/` are compiled from community filter
lists:

- **uBlock filters** (ads, trackers, badware) by the uBlock Origin community, GPLv3
- **EasyList** and **EasyPrivacy** by the EasyList authors, https://easylist.to
- **Peter Lowe's Ad and tracking server list**, https://pgl.yoyo.org/adservers
- **URLhaus malicious URL blocklist** by the malware-filter project, https://gitlab.com/malware-filter/urlhaus-filter
- Other optional lists come from the same upstream ruleset set (AdGuard, Annoyances, regional lists, and more)

Each list keeps its own licence from its authors.

## Fonts

- **Instrument Sans** and **Instrument Serif** by Instrument, under the SIL Open Font License 1.1 (bundled in `fonts/`)

## Supporting the project

Final Adblocker is free to use. Donations are welcome at https://ko-fi.com/zackfairsldrfrst

## Licence

Final Adblocker is released under the **GNU General Public License v3.0**. See
[LICENSE.txt](LICENSE.txt).

Not affiliated with Google, Chrome, or uBlock Origin.
