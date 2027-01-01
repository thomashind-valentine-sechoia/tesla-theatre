After changing or adding anything under `games/`, remake the copies for older TV browsers and commit them with your change, or TVs keep running the old version:

```
npm install --prefix /tmp/tv esbuild@0.28.2
NODE_PATH=/tmp/tv/node_modules node games/tools/tv.mjs
```

A new game's page must end with `<script src="../run.js" data-main="host.js"></script>`. See "TVs and other older browsers" in README.md.
