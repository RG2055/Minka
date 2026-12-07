// Name clashes a browser never reports: the same name declared twice in one function (var/var,
// var/function, var/param), where the later one silently replaces the earlier (Konfektes 2.0 had
// c2Wave's cache "wave" overwritten by a level's wave number: drawImage(2) on every ring).
// Also lists inner names that hide an outer one which the inner function then cannot reach.
//   node tools/js-scope-check.mjs file.js [...]          exit 1 on any clash
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { babelParse, traverse } = createRequire(import.meta.url)('../tests/e2e/node_modules/playwright/lib/transform/babelBundle.js');

let bad = 0;
for (const file of process.argv.slice(2)) {
  const ast = babelParse(readFileSync(file, 'utf8'), file, false);
  const seen = new Map(), clash = [], shadow = [];
  const add = (scope, name, line, kind) => {
    const k = scope.uid + ':' + name, l = seen.get(k) || []; l.push(kind + '@' + line); seen.set(k, l);
    if (l.length === 2) clash.push([name, l]);
  };
  traverse(ast, {
    Function(p) { p.node.params.forEach((q) => { if (q.type === 'Identifier') add(p.scope, q.name, q.loc.start.line, 'param'); }); },
    VariableDeclarator(p) {
      if (p.parent.kind !== 'var' || p.node.id.type !== 'Identifier') return;
      const fs = p.scope.getFunctionParent() || p.scope.getProgramParent();
      add(fs, p.node.id.name, p.node.loc.start.line, 'var');
      if (fs.parent && fs.parent.hasBinding(p.node.id.name)) shadow.push(p.node.id.name + '@' + p.node.loc.start.line);
    },
    FunctionDeclaration(p) { if (p.node.id) add(p.parentPath.scope.getFunctionParent() || p.parentPath.scope.getProgramParent(), p.node.id.name, p.node.loc.start.line, 'function'); },
  });
  console.log(file + ': ' + clash.length + ' clash(es), ' + shadow.length + ' shadowing name(s)');
  clash.forEach(([n, l]) => console.log('  CLASH ' + n + '  ' + l.join(', ')));   // l is the live list: every declaration
  if (process.env.SHADOW) console.log('  shadow: ' + shadow.join(' '));
  bad += clash.length;
}
process.exit(bad ? 1 : 0);
