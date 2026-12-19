// Test: what the growth is made of.
//
// Question    Which idea of the flesh is closest to the one you have in mind?
// Differs     the look only: the shape and the surface of every piece
// Held equal  everything else. The room, the barrier, the fold, the start position and the
//             lighting all come straight from the prop-scale variant of the scale test.
import { variants as scale, start as scaleStart, views as scaleViews } from './scale.js';

export const id = 'look';
export const title = 'What it is made of';
export const question = 'Which idea of the flesh is closest to the one you have in mind?';
export const room = 'granary';
export const start = scaleStart;
export const views = scaleViews;

const barrier = scale.find(v => v.key === 'B').build;

export const variants = [
  { key: 'A', name: 'Liver', look: 'liver', build: barrier,
    differs: 'Dark, wet, red-brown lobes that sag under their own weight, with pale fuzz on old skin.' },
  { key: 'B', name: 'Pale and waxy', look: 'pale', build: barrier,
    differs: 'A pale, rubbery mass like a slab of fat: heavy folds of thick skin, sweating.' },
  { key: 'C', name: 'Shelves', look: 'shelf', build: barrier,
    differs: 'Fungus first: overlapping plates with growth rings and pale rims, stacking outward.' },
];
