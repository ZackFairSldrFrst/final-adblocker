Steps to build `cm6.bundle.fa.min.js` -- command line from repo root:

- `git submodule init platform/mv3/extension/lib/codemirror/codemirror-fa`
- `cd platform/mv3/extension/lib/codemirror/codemirror-fa/`
    - We are now in a customized repo forked from <https://github.com/RPGillespie6/codemirror-quickstart>
- `npm install`
- `npm run build`
- `cm6.bundle.fa.min.js` should be in `dist` directory
- This is the origin of the `cm6.bundle.fa.min.js` in the current directory
