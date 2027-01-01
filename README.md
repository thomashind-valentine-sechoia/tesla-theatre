# Teslatainment

Static pages for the Tesla browser, with no build step.

- `index.html` is the home screen, with Theatre and Arcade. Its pictures are 3D renders in `home/`.
- `theatre/` is the streaming launcher.
- `games/` is the Arcade.
- `stats/` counts plays of each game on a private dashboard. It runs on Cloudflare, not as part of these pages.
- `games/run.js` starts each page, and helps older browsers such as the ones in TVs.
- `games/tv/` holds copies of the games for those older browsers. They are made by a script, so don't edit them by hand.

## Theatre

- **Open it full screen:** load the page in the car's browser, tap "Go full screen", then tap "Go to site" when YouTube asks.
- **Change the services:** edit the `MAIN`, `MORE` and `GROUPS` lists in `theatre/index.html`, or add your own in Settings on the page. Services added there are saved in that browser only.
- **Change the themes:** tap "Themes" on the page to choose one. The drawings, colours and wording are in `theatre/themes.js`, and each theme is one entry in its list.

The page only links to each service's own website. You sign in there, and video plays only while the car is in Park.

## TVs and other older browsers

A 2021 LG TV has a browser from 2019 (Chromium 79), which can't read the games as written. `games/run.js` spots a browser like that, fixes the page layout, and loads the copy of the game in `games/tv/` instead. The car and current phones load the normal files.

**After adding or changing a game, make the copies again and commit them:**

```
npm install --prefix /tmp/tv esbuild@0.28.2
NODE_PATH=/tmp/tv/node_modules node games/tools/tv.mjs
```

- **Graphics are lighter on TVs.** All LG TVs get the `games/tv/` copies. They draw a steady 30 pictures a second at about 1280 × 720, with simpler shadows and shine, and go less sharp if the TV still can't keep up. `games/tools/tv.mjs` and `games/run.js` hold the settings.
- **To check the speed,** add `?fps` to a game's address, such as `/games/dodge/?fps`.
- **A new game's page** ends with `<script src="../run.js" data-main="host.js"></script>`, not a `type="module"` script, and the script above then finds it.
- **Theatre and the two menu pages** have no copies, so keep `?.`, `??` and other newer JavaScript out of them.
- **Phone pages** (`join/`) are not covered, as phones keep their browsers up to date.
