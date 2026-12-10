#!/usr/bin/env node
// Revisa, antes de entregar el .ipa, que cada pieza de la app encuentre en los frameworks que trae todo lo que pide.
// Si un framework pide una función que el otro no tiene, iOS cierra la app al abrir («Symbol not found»); pasó con
// ExpoCamera precompilado contra otro ExpoModulesCore. Así falla el build y no la app en el iPhone.
//
// Uso: node scripts/ios-simbolos.mjs <ruta a MatchMate.app>
// En el Mac usa `xcrun nm`; en Linux, NM=llvm-nm (por ejemplo el de Swift).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const appPath = process.argv[2];
if (!appPath || !existsSync(appPath)) {
  console.error('Uso: node scripts/ios-simbolos.mjs <ruta a la .app>');
  process.exit(2);
}

const nmCommand = process.env.NM ? [process.env.NM] : ['xcrun', 'nm'];

function nm(args, file) {
  const [cmd, ...pre] = nmCommand;
  return execFileSync(cmd, [...pre, ...args, file], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
}

// Los binarios de una carpeta .app/.appex: el principal, los de Frameworks y los de PlugIns.
function bundleBinaries(bundle) {
  const list = [];
  const main = join(bundle, basename(bundle).replace(/\.(app|appex)$/, ''));
  if (existsSync(main)) list.push(main);
  const frameworks = join(bundle, 'Frameworks');
  if (existsSync(frameworks)) {
    for (const entry of readdirSync(frameworks)) {
      const full = join(frameworks, entry);
      if (entry.endsWith('.framework')) {
        const bin = join(full, entry.replace(/\.framework$/, ''));
        if (existsSync(bin)) list.push(bin);
      } else if (entry.endsWith('.dylib') && statSync(full).isFile()) {
        list.push(full);
      }
    }
  }
  const plugins = join(bundle, 'PlugIns');
  if (existsSync(plugins)) {
    for (const entry of readdirSync(plugins)) {
      if (entry.endsWith('.appex')) list.push(...bundleBinaries(join(plugins, entry)));
    }
  }
  return list;
}

const binaries = bundleBinaries(appPath);
// Nombre con que los demás lo piden («from ExpoModulesCore») → binario.
const embedded = new Map(binaries.map((bin) => [basename(bin).replace(/\.dylib$/, ''), bin]));

const exportsCache = new Map();
function exportsOf(name) {
  if (!exportsCache.has(name)) {
    const out = nm(['-g', '-U', '-j'], embedded.get(name));
    exportsCache.set(name, new Set(out.split('\n').map((line) => line.trim()).filter(Boolean)));
  }
  return exportsCache.get(name);
}

// «(undefined) external _sym (from ExpoModulesCore)»; los «weak» no cierran la app si faltan.
const UNDEFINED = /^\s*\(undefined\) external (\S+) \(from ([^)]+)\)/;

const missing = [];
let checked = 0;
for (const bin of binaries) {
  for (const line of nm(['-m', '-u'], bin).split('\n')) {
    const match = UNDEFINED.exec(line);
    if (!match) continue;
    const [, symbol, from] = match;
    if (!embedded.has(from)) continue; // del sistema (UIKit, libswiftCore…): iOS los trae
    checked += 1;
    if (!exportsOf(from).has(symbol)) missing.push({ bin: basename(bin), symbol, from });
  }
}

console.log(`${binaries.length} binarios, ${checked} símbolos pedidos a frameworks de la app.`);
if (missing.length) {
  for (const { bin, symbol, from } of missing) {
    console.log(`::error::${bin} pide ${symbol} a ${from} y no lo tiene: la app se cerraría al abrir.`);
  }
  process.exit(1);
}
console.log('Todo lo que se piden entre sí está: la app no se cierra por símbolos que faltan.');
