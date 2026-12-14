// Browser bundle (dist/bundle.js, docs/bundle.js): an IIFE that sets window.EmblemVaultSDK.
// esbuild instead of browserify since 2.14.0: @toruslabs/torus.js 19 pulls in ES-module-only
// dependencies (@noble/curves 2) that browserify can't parse.
const path = require('path');
const fs = require('fs');
require('esbuild').build({
    entryPoints: [path.join(__dirname, '../dist/index.js')],
    outfile: path.join(__dirname, '../dist/bundle.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    minify: false,
    inject: [path.join(__dirname, 'bundle-shims.js')],
    define: { global: 'globalThis' },
    alias: { stream: 'stream-browserify' },
    logLevel: 'error',
}).then(() => {
    fs.copyFileSync(path.join(__dirname, '../dist/bundle.js'), path.join(__dirname, '../docs/bundle.js'));
    console.log('bundle ok');
}).catch(() => process.exit(1));
