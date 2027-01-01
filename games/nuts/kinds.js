// What each kind of squirrel looks like, and the bones they share.
export const KINDS = {
  grey: { back: '#8d8982', belly: '#f3ece0', face: '#a8937a', paw: '#a08c74', mid: '#837f78', tip: '#dcd8cf' },
  red: { back: '#cf5a26', belly: '#fff0d8', face: '#dd6e35', paw: '#a8431a', mid: '#b9481b', tip: '#f0924a', tuft: 1, ear: 1.1, chub: .94 },
  black: { back: '#3d3735', belly: '#6a5d57', face: '#4a423f', paw: '#2b2625', mid: '#332e2d', tip: '#5d5350', ring: .7 },
  fox: { back: '#8b725a', belly: '#e88f3e', face: '#b27f4e', paw: '#d27f38', mid: '#7a6350', tip: '#ee9c4c', chub: 1.14, brush: 1.1, ring: .8 },
  chipmunk: { back: '#c67c42', belly: '#fff0da', face: '#d48c50', paw: '#d99a62', mid: '#8a5430', tip: '#d99c62', stripes: 1, brush: .62, chub: 1.05, ear: .85 },
  flying: { back: '#a39280', belly: '#fffaf0', face: '#b5a593', paw: '#d3b9a2', mid: '#97866f', tip: '#c9b9a5', flat: 1, chub: .93, ear: .95 },
  giant: { back: '#6b2a3c', belly: '#f6cb92', face: '#8d4038', paw: '#3a2233', mid: '#3c2746', tip: '#f0a055', brush: 1.18, chub: 1.05, ear: .9 },
  white: { back: '#f7f1e8', belly: '#ffffff', face: '#fbf3ea', paw: '#f6cfc4', mid: '#ece4d8', tip: '#ffffff', ring: 0 },
};
// Where each bone pivots, and which one it hangs from.
export const BONES = [[0, .4, -.2, -1], [0, .42, .08, 0], [0, .58, .28, 1], [.13, .34, .15, 1], [.14, .18, .14, 3], [-.13, .34, .15, 1], [-.14, .18, .14, 5], [.16, .34, -.2, 0], [.19, .16, -.1, 7], [-.16, .34, -.2, 0], [-.19, .16, -.1, 9], [0, .45, -.4, 0], [0, .45, -.62, 11], [0, .45, -.82, 12], [0, .45, -1.02, 13], [0, .45, -1.22, 14], [.12, .585, .44, 2], [-.12, .585, .44, 2], [.13, .78, .33, 2], [-.13, .78, .33, 2]];
