// Template: copy this folder to src/games/<id>/ and fill in.
import type { GameManifest } from '../../engine/types';

export const manifest: GameManifest = {
  id: 'my-game',                 // kebab-case, matches the folder name
  name: 'My Game',
  blurb: 'One line the host sees in the game library.',
  audience: ['bar', 'family'],
  players: { teamsMin: 2, teamsMax: 12 },
  minutes: 30,
  contentTypes: ['qa', 'multipleChoice'], // item types from the content-pack schema
  settings: {
    timerSeconds: { label: 'Answer time', default: 45, min: 10, max: 180 },
    pointsPerItem: { label: 'Points per correct answer', default: 1, min: 1, max: 10 },
  },
};
