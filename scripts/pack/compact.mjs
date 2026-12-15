// Only versioned first-party assets in the three entry points, including
// the radio script list. Never modify source modules or the worker.
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';

export async function compact(dist) {
  const require = createRequire(import.meta.url);
  if (!existsSync(new URL('./node_modules/esbuild/package.json', import.meta.url))) {
    console.warn('Unminified preview. For the release build run npm ci --ignore-scripts --prefix scripts/pack');
    return false;
  }
  const {transform} = require('esbuild');
  const files = new Set();
  for (const page of ['index.html','mobile.html','kalendars/index.html']) {
    const file = path.join(dist, page);
    const html = await readFile(file, 'utf8');
    for (const [, ref] of html.matchAll(/loadAny\(\['(js\/radio[\w-]*\.js)\?v=[\w.-]+'/g)) {
      files.add(path.join(dist, ref));
    }
    for (const [, ref] of html.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)=["']([^"'?#]+\.(?:js|css))\?v=[\w.-]*["']/g)) {
      const target = path.resolve(path.dirname(file), ref);
      if (!target.startsWith(dist + path.sep) || !/^(?:kalendars\/)?(?:js|css)\//.test(path.relative(dist,target).split(path.sep).join('/'))) continue;
      files.add(target);
    }
  }
  for (const file of files) {
    const loader = file.endsWith('.js') ? 'js' : 'css';
    const src = await readFile(file, 'utf8');
    // No bundling, syntax rewrites, global name mangling, or tree shaking.
    // These are classic scripts sharing globals between script tags.
    const result = await transform(src, {
      loader, charset:'utf8', target:'esnext', legalComments:'inline',
      minifyWhitespace:true, minifyIdentifiers:loader === 'js', minifySyntax:false,
      treeShaking:false, sourcefile:path.relative(dist,file)
    });
    // CSS with recovery warnings must use the browser's own error recovery.
    if (result.warnings.length && loader === 'css') continue;
    if (loader === 'js' && result.warnings.some(w=>w.id !== 'duplicate-object-key')) {
      console.warn('Keeping original', path.relative(dist,file), result.warnings.map(w=>w.text));
      continue;
    }
    if (Buffer.byteLength(result.code) < Buffer.byteLength(src)) await writeFile(file, result.code);
  }
  return true;
}
