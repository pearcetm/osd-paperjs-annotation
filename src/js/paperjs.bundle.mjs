/**
 * Webpack / dist entry for Paper.js — imports paper-core from npm.
 * Aliased over paperjs.mjs in webpack.config.js for bundled builds.
 * Must not contain import.meta.
 */

import paperCore from 'paper/dist/paper-core.js';

const paper = paperCore;

export { paper };
