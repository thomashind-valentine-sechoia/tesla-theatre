// Counts one play of a game, for the private dashboard in ../stats. It sends the game's folder name and nothing else.
const local = ['localhost', '127.0.0.1'].includes(location.hostname), test = local && new URLSearchParams(location.search).get('plays');
const url = local ? test : 'https://plays.sechoia.com/play';
export const played = game => { if (url) try { fetch(url, { method: 'POST', body: game, keepalive: true, credentials: 'omit' }).catch(() => {}); } catch {} };      // a game never waits for this, or notices if it fails
