# Arcade plays

Counts how many times each Arcade game is started, and shows the counts on a private dashboard at https://plays.sechoia.com/dashboard.

- **What counts as a play:** starting a game or a rematch on the car screen. Opening the page, or reloading it mid-game, doesn't count.
- **What is stored:** the game's folder name and the time. Nothing about who is playing.
- **Who can see it:** Cloudflare Access covers `plays.sechoia.com/dashboard`, and the Worker also checks the email against its `OWNER` secret. Never commit that email, because this repository is public.
- **Adding a game:** add its card to `games/index.html`, then `import { played } from '../plays.js'` and call `played('folder')` where a new game begins.

It runs as a Cloudflare Worker (`arcade-plays`) with a D1 database of the same name. `schema.sql` creates the table.
