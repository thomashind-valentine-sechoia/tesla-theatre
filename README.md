# Teslatainment

Static pages for the Tesla browser, with no build step.

- `index.html` is the home screen, with Theatre and Arcade. Its pictures are 3D renders in `home/`.
- `theatre/` is the streaming launcher.
- `games/` is the Arcade.
- `stats/` counts plays of each game on a private dashboard. It runs on Cloudflare, not as part of these pages.

## Theatre

- **Open it full screen:** load the page in the car's browser, tap "Go full screen", then tap "Go to site" when YouTube asks.
- **Change the services:** edit the `MAIN`, `MORE` and `GROUPS` lists in `theatre/index.html`, or add your own in Settings on the page. Services added there are saved in that browser only.
- **Change the themes:** tap "Themes" on the page to choose one. The drawings, colours and wording are in `theatre/themes.js`, and each theme is one entry in its list.

The page only links to each service's own website. You sign in there, and video plays only while the car is in Park.
