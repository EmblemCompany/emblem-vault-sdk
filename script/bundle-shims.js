// Globals browserify used to provide automatically; esbuild needs them injected (script/bundle.js).
import { Buffer } from 'buffer';
import process from 'process/browser';
export { Buffer, process };
