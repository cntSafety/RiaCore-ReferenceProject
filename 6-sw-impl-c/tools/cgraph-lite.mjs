#!/usr/bin/env node
/*
 * cgraph-lite.mjs - lightweight tutorial extractor that writes a CGraph scan
 * directory (manifest.json, nodes/*.jsonl, edges/*.jsonl, diagnostics.jsonl)
 * for the C sources of this folder.
 *
 * THIS IS NOT THE CLANG-BASED CGRAPH GENERATOR. It does not preprocess or
 * compile anything. It scans the text of the sources with a small hand-written
 * tokenizer and recognises only what this tutorial code base needs:
 *
 *   - project includes (#include "...") resolved against the including
 *     folder and against src/ (the -Isrc of the Makefile); system includes
 *     (#include <...>) are not modelled and are reported as diagnostics;
 *   - file-scope function definitions, prototypes, variable definitions and
 *     extern declarations;
 *   - direct calls by name inside function bodies;
 *   - reads, writes and read-writes of file-scope variables inside function
 *     bodies (whole objects; no member or parameter targets);
 *   - address-of uses of functions inside function bodies (takes_address_of);
 *   - function addresses and object names in file-scope initialisers
 *     (registers, references).
 *
 * Macros are not expanded, so a call or access hidden in a macro is missed.
 * Calls through function pointers are counted per function
 * (indirect_call_site_count) and reported as diagnostics, never resolved.
 * The named-type, parameter, member and value-analysis layers of the schema
 * are not produced. The output conforms to the CGraph schema version the
 * RiaCore importer carries (SCHEMA_VERSION below) for the parts it produces.
 *
 * Stable paths are POSIX paths relative to the ref-project root, i.e. the
 * parent folder of this code base: "6-sw-impl-c/src/app/main.c",
 * "6-sw-impl-c/src/app/main.c::main", "component::6-sw-impl-c/src/app".
 * That is the same root RiaD resolves its paths against, so RiaD MAP globs
 * and embedded "." mappings match these artifact identities.
 *
 * The output is deterministic: no time stamps, no absolute paths, sorted
 * records, LF line endings.
 *
 * Usage (Node.js 18 or later, no dependencies):
 *   node tools/cgraph-lite.mjs            write ./cgraph-out
 *   node tools/cgraph-lite.mjs --check    exit 1 if ./cgraph-out is stale
 *   node tools/cgraph-lite.mjs --out DIR  write to DIR instead
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GENERATOR = 'cgraph-lite 1.0.0';
const SCHEMA = 'CGraph';
const SCHEMA_VERSION = '2.6.0';

const TOOL_DIR = dirname(fileURLToPath(import.meta.url));
const IMPL_DIR = resolve(TOOL_DIR, '..');
const PROJECT_ROOT = resolve(IMPL_DIR, '..');
const SOURCE_DIR = join(IMPL_DIR, 'src');
const INCLUDE_DIRS = [join(IMPL_DIR, 'src')];
const DEFAULT_OUT = join(IMPL_DIR, 'cgraph-out');

const NODE_COLLECTIONS = ['c_component', 'c_external_symbol', 'c_file', 'c_function', 'c_variable'];
const EDGE_COLLECTIONS = [
  'calls', 'calls_external', 'contains_component', 'declares', 'declares_external', 'defines',
  'includes', 'owns_file', 'read_writes', 'reads', 'references', 'registers', 'takes_address_of', 'writes',
];

const KEYWORDS = new Set([
  'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
  'extern', 'float', 'for', 'goto', 'if', 'inline', 'int', 'long', 'register', 'restrict', 'return',
  'short', 'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
  'volatile', 'while', '_Alignas', '_Alignof', '_Atomic', '_Bool', '_Complex', '_Generic',
  '_Imaginary', '_Noreturn', '_Static_assert', '_Thread_local',
]);
const TYPE_KEYWORDS = new Set(['char', 'double', 'float', 'int', 'long', 'short', 'signed', 'unsigned', 'void', '_Bool']);
const QUALIFIERS = new Set(['const', 'volatile', 'static', 'register', 'restrict', '_Atomic', 'struct', 'union', 'enum']);
const COMPOUND_ASSIGN = new Set(['+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
const PUNCTUATORS = [
  '<<=', '>>=', '...', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=',
];

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

/** POSIX path relative to the ref-project root: the artifact identity. */
function identity(absPath) {
  return relative(PROJECT_ROOT, absPath).split(sep).join('/');
}

function posixDirname(p) {
  const i = p.lastIndexOf('/');
  return i < 0 ? '' : p.slice(0, i);
}

function posixBasename(p) {
  return p.slice(p.lastIndexOf('/') + 1);
}

/** Deterministic, locale-independent string order. */
function byString(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function listSources(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSources(abs));
    else if (/\.[ch]$/.test(entry.name)) out.push(abs);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Lexing
// ---------------------------------------------------------------------------

/** Replaces comments by spaces, keeping line breaks and string literals. */
function stripComments(text) {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const d = text[i + 1];
    if (c === '/' && d === '/') {
      while (i < text.length && text[i] !== '\n') { out += ' '; i++; }
    } else if (c === '/' && d === '*') {
      out += '  ';
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        out += text[i] === '\n' ? '\n' : ' ';
        i++;
      }
      out += '  ';
      i += 2;
    } else if (c === '"' || c === '\'') {
      out += c;
      i++;
      while (i < text.length && text[i] !== c && text[i] !== '\n') {
        if (text[i] === '\\') { out += text[i]; i++; }
        out += text[i];
        i++;
      }
      if (i < text.length) { out += text[i]; i++; }
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** Collects preprocessor directives and blanks them (with continuation lines). */
function takeDirectives(text) {
  const lines = text.split('\n');
  const directives = [];
  for (let n = 0; n < lines.length; n++) {
    if (!/^\s*#/.test(lines[n])) continue;
    let directive = lines[n];
    const first = n;
    lines[n] = '';
    while (/\\\s*$/.test(directive) && n + 1 < lines.length) {
      n++;
      directive = directive.replace(/\\\s*$/, ' ') + lines[n];
      lines[n] = '';
    }
    directives.push({ text: directive.trim(), line: first + 1 });
  }
  return { directives, code: lines.join('\n') };
}

/** Blanks the contents of string and character literals. */
function blankLiterals(text) {
  return text.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, (m) => m[0] + ' '.repeat(m.length - 2) + m[0]);
}

function tokenize(code) {
  const tokens = [];
  let line = 1;
  let i = 0;
  while (i < code.length) {
    const c = code[i];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    const ident = /^[A-Za-z_][A-Za-z0-9_]*/.exec(code.slice(i, i + 256));
    if (ident) {
      tokens.push({ t: ident[0], line, ident: true });
      i += ident[0].length;
      continue;
    }
    const number = /^[0-9][A-Za-z0-9_.]*/.exec(code.slice(i, i + 64));
    if (number) {
      tokens.push({ t: number[0], line, ident: false });
      i += number[0].length;
      continue;
    }
    if (c === '"' || c === '\'') {
      let j = i + 1;
      while (j < code.length && code[j] !== c && code[j] !== '\n') j++;
      tokens.push({ t: 'LITERAL', line, ident: false });
      i = j + 1;
      continue;
    }
    const punct = PUNCTUATORS.find((p) => code.startsWith(p, i));
    tokens.push({ t: punct ?? c, line, ident: false });
    i += punct ? punct.length : 1;
  }
  return tokens;
}

function matching(tokens, open) {
  const o = tokens[open].t;
  const c = o === '{' ? '}' : o === '(' ? ')' : ']';
  let depth = 0;
  for (let i = open; i < tokens.length; i++) {
    if (tokens[i].t === o) depth++;
    else if (tokens[i].t === c) {
      depth--;
      if (depth === 0) return i;
    }
  }
  throw new Error(`unbalanced '${o}' at line ${tokens[open].line}`);
}

// ---------------------------------------------------------------------------
// File-scope declarations
// ---------------------------------------------------------------------------

/** Splits a token list at depth-0 commas. */
function splitTopLevel(tokens) {
  const parts = [[]];
  let depth = 0;
  for (const tok of tokens) {
    if (tok.t === '(' || tok.t === '[' || tok.t === '{') depth++;
    else if (tok.t === ')' || tok.t === ']' || tok.t === '}') depth--;
    if (tok.t === ',' && depth === 0) parts.push([]);
    else parts[parts.length - 1].push(tok);
  }
  return parts;
}

function firstTopLevel(tokens, value) {
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].t;
    if (t === value && depth === 0) return i;
    if (t === '(' || t === '[' || t === '{') depth++;
    else if (t === ')' || t === ']' || t === '}') depth--;
  }
  return -1;
}

function storageOf(tokens) {
  if (tokens.some((t) => t.t === 'static')) return 'static';
  if (tokens.some((t) => t.t === 'extern')) return 'extern';
  return 'none';
}

/** Parses one file into its file-scope declarations and function bodies. */
function parseFile(tokens) {
  const decls = [];
  let i = 0;
  while (i < tokens.length) {
    const start = i;
    let paren = 0;
    let bracket = 0;
    let sawAssign = false;
    let end = -1;
    let body = null;
    while (i < tokens.length) {
      const t = tokens[i].t;
      if (t === '(') paren++;
      else if (t === ')') paren--;
      else if (t === '[') bracket++;
      else if (t === ']') bracket--;
      else if (t === '=' && paren === 0 && bracket === 0) sawAssign = true;
      else if (t === '{' && paren === 0 && bracket === 0) {
        const close = matching(tokens, i);
        if (!sawAssign && tokens[i - 1]?.t === ')') {
          body = { open: i, close };
          end = close;
          i = close + 1;
          break;
        }
        i = close + 1;
        continue;
      } else if (t === ';' && paren === 0 && bracket === 0) {
        end = i;
        i++;
        break;
      }
      i++;
    }
    if (end < 0) break;
    const head = tokens.slice(start, body ? body.open : end);
    const decl = classify(head, body);
    if (decl) decls.push(decl);
  }
  return decls;
}

function classify(head, body) {
  if (head.length === 0 || head[0].t === 'typedef') return null;
  const assign = firstTopLevel(head, '=');
  const declPart = assign < 0 ? head : head.slice(0, assign);
  const paren = firstTopLevel(declPart, '(');
  if (paren > 0 && declPart[paren - 1].ident && !KEYWORDS.has(declPart[paren - 1].t)) {
    const nameTok = declPart[paren - 1];
    const close = matching(declPart, paren);
    const params = splitTopLevel(declPart.slice(paren + 1, close))
      .map((p) => p.filter((t) => t.ident && !KEYWORDS.has(t.t)))
      .filter((p) => p.length > 1)
      .map((p) => p[p.length - 1].t);
    return {
      kind: body ? 'function' : 'prototype',
      name: nameTok.t,
      line: nameTok.line,
      endLine: body ? body.closeLine : nameTok.line,
      storage: storageOf(declPart.slice(0, paren - 1)),
      params,
      body,
    };
  }
  if (declPart[declPart.length - 1]?.t === '}') return null; // struct/enum definition without declarator
  const bracketAt = firstTopLevel(declPart, '[');
  const nameIndex = bracketAt > 0 ? bracketAt - 1 : declPart.length - 1;
  const nameTok = declPart[nameIndex];
  if (!nameTok || !nameTok.ident || KEYWORDS.has(nameTok.t)) return null;
  const typeTokens = declPart.slice(0, nameIndex).filter((t) => !['static', 'extern'].includes(t.t));
  const pointer = typeTokens.some((t) => t.t === '*');
  return {
    kind: storageOf(declPart) === 'extern' ? 'extern' : 'variable',
    name: nameTok.t,
    line: nameTok.line,
    storage: storageOf(declPart) === 'static' ? 'static' : 'none',
    typeSpelling: typeTokens.map((t) => t.t).join(' ') + (bracketAt > 0 ? ' []' : ''),
    isConst: !pointer && typeTokens.some((t) => t.t === 'const'),
    isVolatile: !pointer && typeTokens.some((t) => t.t === 'volatile'),
    hasInitializer: assign >= 0,
    initializer: assign >= 0 ? head.slice(assign + 1) : [],
  };
}

// ---------------------------------------------------------------------------
// Extraction
// ---------------------------------------------------------------------------

function extract() {
  const files = listSources(SOURCE_DIR).map((abs) => ({ abs, path: identity(abs) }));
  files.sort((a, b) => byString(a.path, b.path));
  const filePaths = new Set(files.map((f) => f.path));
  const diagnostics = [];

  for (const file of files) {
    const raw = readFileSync(file.abs, 'utf-8').replace(/\r\n?/g, '\n');
    const { directives, code } = takeDirectives(stripComments(raw));
    file.includes = [];
    for (const d of directives) {
      const local = /^#\s*include\s*"([^"]+)"/.exec(d.text);
      const system = /^#\s*include\s*<([^>]+)>/.exec(d.text);
      if (local) {
        const candidates = [join(dirname(file.abs), local[1]), ...INCLUDE_DIRS.map((dir) => join(dir, local[1]))];
        const target = candidates.map(identity).find((p) => filePaths.has(p));
        if (target) file.includes.push({ target, line: d.line });
        else diagnostics.push({ severity: 'warning', rule: 'include_not_resolved', detail: `#include "${local[1]}"`, file: file.path, line: d.line });
      } else if (system) {
        diagnostics.push({ severity: 'info', rule: 'system_include_not_modelled', detail: `#include <${system[1]}>`, file: file.path, line: d.line });
      }
    }
    file.tokens = tokenize(blankLiterals(code));
    file.decls = parseFile(file.tokens);
    for (const decl of file.decls) {
      if (decl.body) decl.endLine = file.tokens[decl.body.close].line;
    }
  }

  // Symbol table: definitions per name.
  const defs = new Map();
  for (const file of files) {
    for (const decl of file.decls) {
      if (decl.kind !== 'function' && decl.kind !== 'variable') continue;
      decl.file = file.path;
      decl.stablePath = `${file.path}::${decl.name}`;
      if (!defs.has(decl.name)) defs.set(decl.name, []);
      defs.get(decl.name).push(decl);
    }
  }
  const declaredOnly = new Map(); // name -> { kind, files[] } for declarations without a definition
  const external = new Map(); // name -> { declaredIn: Set<file> }

  const resolveSymbol = (name, filePath) => {
    const candidates = defs.get(name) ?? [];
    const own = candidates.find((d) => d.file === filePath && d.storage === 'static');
    if (own) return own;
    const global = candidates.filter((d) => d.storage !== 'static');
    if (global.length === 1) return global[0];
    if (global.length > 1) {
      diagnostics.push({ severity: 'warning', rule: 'ambiguous_symbol', detail: name, file: filePath });
    }
    return null;
  };

  const nodes = Object.fromEntries(NODE_COLLECTIONS.map((c) => [c, []]));
  const edges = Object.fromEntries(EDGE_COLLECTIONS.map((s) => [s, new Map()]));
  const addEdge = (slot, source, target, attributes = {}) => {
    const key = `${source}\u0000${target}`;
    if (!edges[slot].has(key)) edges[slot].set(key, { source, target, attributes });
    return edges[slot].get(key);
  };
  const countSite = (slot, source, target, line, extra = {}) => {
    const edge = addEdge(slot, source, target, { ...(slot === 'calls' || slot === 'calls_external' ? { call_site_count: 0 } : { site_count: 0 }), first_line: line, ...extra });
    const key = 'call_site_count' in edge.attributes ? 'call_site_count' : 'site_count';
    edge.attributes[key] += 1;
    edge.attributes.first_line = Math.min(edge.attributes.first_line, line);
  };
  const externalSymbol = (name) => {
    if (!external.has(name)) external.set(name, { declaredIn: new Set() });
    return `ext::${name}`;
  };

  // Structure: one component per folder from the code base root downwards.
  const componentPaths = new Set();
  for (const file of files) {
    let dir = posixDirname(file.path);
    while (dir && !componentPaths.has(dir)) {
      componentPaths.add(dir);
      dir = posixDirname(dir);
    }
  }
  for (const dir of componentPaths) {
    nodes.c_component.push({ stable_path: `component::${dir}`, attributes: { name: posixBasename(dir), path: dir, in_corpus: true } });
    const parent = posixDirname(dir);
    if (componentPaths.has(parent)) addEdge('contains_component', `component::${parent}`, `component::${dir}`);
  }

  for (const file of files) {
    const isHeader = file.path.endsWith('.h');
    nodes.c_file.push({
      stable_path: file.path,
      attributes: {
        name: posixBasename(file.path),
        file_name: posixBasename(file.path),
        directory: posixDirname(file.path),
        is_header: isHeader,
        is_translation_unit: !isHeader,
        in_corpus: true,
        parse_status: 'ok',
        diagnostic_count: 0,
      },
    });
    addEdge('owns_file', `component::${posixDirname(file.path)}`, file.path);
    for (const inc of file.includes) {
      const edge = addEdge('includes', file.path, inc.target, { is_system: false, first_line: inc.line });
      edge.attributes.first_line = Math.min(edge.attributes.first_line, inc.line);
    }
  }

  for (const file of files) {
    for (const decl of file.decls) {
      if (decl.kind === 'function') {
        nodes.c_function.push({
          stable_path: decl.stablePath,
          attributes: { name: decl.name, source_file: file.path, line: decl.line, end_line: decl.endLine, storage: decl.storage, indirect_call_site_count: 0 },
        });
        addEdge('defines', file.path, decl.stablePath);
      } else if (decl.kind === 'variable') {
        nodes.c_variable.push({
          stable_path: decl.stablePath,
          attributes: {
            name: decl.name, source_file: file.path, line: decl.line, end_line: decl.line, storage: decl.storage,
            type_spelling: decl.typeSpelling, is_const: decl.isConst, is_volatile: decl.isVolatile,
            is_tentative: !decl.hasInitializer, has_initializer: decl.hasInitializer,
          },
        });
        addEdge('defines', file.path, decl.stablePath);
      } else {
        // prototype or extern declaration
        const target = resolveSymbol(decl.name, file.path);
        if (target) {
          if (target.file !== file.path) addEdge('declares', file.path, target.stablePath);
        } else {
          const ext = externalSymbol(decl.name);
          external.get(decl.name).declaredIn.add(file.path);
          addEdge('declares', file.path, ext);
          if (!declaredOnly.has(decl.name)) declaredOnly.set(decl.name, decl.kind);
        }
      }
    }
  }

  const functionNodes = new Map(nodes.c_function.map((n) => [n.stable_path, n]));

  for (const file of files) {
    for (const decl of file.decls) {
      if (decl.kind === 'variable' && decl.hasInitializer) {
        scanInitializer(decl, file);
      }
      if (decl.kind === 'function') scanBody(decl, file);
    }
  }

  function isUnaryContext(tok) {
    if (!tok) return true;
    if (tok.ident) return KEYWORDS.has(tok.t) && !TYPE_KEYWORDS.has(tok.t);
    return ![')', ']', 'LITERAL'].includes(tok.t) && !/^[0-9]/.test(tok.t);
  }

  function scanInitializer(decl, file) {
    const toks = decl.initializer;
    for (let k = 0; k < toks.length; k++) {
      const tok = toks[k];
      if (!tok.ident || KEYWORDS.has(tok.t)) continue;
      const prev = toks[k - 1]?.t;
      if (prev === '.' || prev === '->') continue;
      const target = resolveSymbol(tok.t, file.path);
      if (!target) continue;
      countSite(target.kind === 'function' ? 'registers' : 'references', decl.stablePath, target.stablePath, tok.line);
    }
  }

  function localNames(decl, toks) {
    const locals = new Set(decl.params);
    for (let k = decl.body.open + 1; k < decl.body.close; k++) {
      const prev = toks[k - 1].t;
      const forInit = prev === '(' && toks[k - 2]?.t === 'for';
      if (!['{', ';', '}'].includes(prev) && !forInit) continue;
      let j = k;
      while (QUALIFIERS.has(toks[j].t)) j++;
      const type = toks[j];
      if (!type.ident || (KEYWORDS.has(type.t) && !TYPE_KEYWORDS.has(type.t))) continue;
      j++;
      while (toks[j].ident && TYPE_KEYWORDS.has(toks[j].t)) j++; // e.g. "unsigned int"
      for (;;) {
        while (toks[j].t === '*' || toks[j].t === 'const' || toks[j].t === 'volatile') j++;
        const name = toks[j];
        if (!name.ident || KEYWORDS.has(name.t) || !['=', ';', ',', '['].includes(toks[j + 1].t)) break;
        locals.add(name.t);
        // skip to the next declarator of the same statement, if any
        let depth = 0;
        j++;
        while (j < decl.body.close) {
          const t = toks[j].t;
          if (t === '(' || t === '[' || t === '{') depth++;
          else if (t === ')' || t === ']' || t === '}') depth--;
          else if (depth === 0 && (t === ',' || t === ';')) break;
          j++;
        }
        if (toks[j].t !== ',') break;
        j++;
      }
    }
    return locals;
  }

  function scanBody(decl, file) {
    const toks = file.tokens;
    const locals = localNames(decl, toks);
    const node = functionNodes.get(decl.stablePath);
    const access = new Map(); // variable stable path -> { r, w, rw, first }
    for (let k = decl.body.open + 1; k < decl.body.close; k++) {
      const tok = toks[k];
      if (!tok.ident || KEYWORDS.has(tok.t)) continue;
      const prev = toks[k - 1];
      const next = toks[k + 1];
      const member = prev.t === '.' || prev.t === '->';
      if (member || locals.has(tok.t)) {
        if (next.t === '(') {
          node.attributes.indirect_call_site_count += 1;
          diagnostics.push({ severity: 'info', rule: 'indirect_call_not_resolved', detail: `call through ${member ? 'member' : 'local or parameter'} '${tok.t}' in ${decl.name}`, file: file.path, line: tok.line });
        }
        continue;
      }
      const target = resolveSymbol(tok.t, file.path);
      if (next.t === '(') {
        if (target?.kind === 'function') {
          countSite('calls', decl.stablePath, target.stablePath, tok.line);
        } else if (target?.kind === 'variable') {
          node.attributes.indirect_call_site_count += 1;
          diagnostics.push({ severity: 'info', rule: 'indirect_call_not_resolved', detail: `call through variable '${tok.t}' in ${decl.name}`, file: file.path, line: tok.line });
          recordAccess(access, target.stablePath, 'r', tok.line);
        } else {
          countSite('calls_external', decl.stablePath, externalSymbol(tok.t), tok.line);
        }
        continue;
      }
      if (!target) continue;
      if (target.kind === 'function') {
        countSite('takes_address_of', decl.stablePath, target.stablePath, tok.line);
        continue;
      }
      // variable access: skip the postfix chain ([...], .m, ->m), then look at the operator
      let j = k + 1;
      for (;;) {
        if (toks[j].t === '[') j = matching(toks, j) + 1;
        else if ((toks[j].t === '.' || toks[j].t === '->') && toks[j + 1].ident) j += 2;
        else break;
      }
      const after = toks[j].t;
      if (prev.t === '&' && isUnaryContext(toks[k - 2]) && j === k + 1) {
        countSite('takes_address_of', decl.stablePath, target.stablePath, tok.line);
      } else if (prev.t === '++' || prev.t === '--' || after === '++' || after === '--' || COMPOUND_ASSIGN.has(after)) {
        recordAccess(access, target.stablePath, 'rw', tok.line);
      } else if (after === '=') {
        recordAccess(access, target.stablePath, 'w', tok.line);
      } else {
        recordAccess(access, target.stablePath, 'r', tok.line);
      }
    }
    for (const [target, a] of access) {
      const reads = a.r + a.rw;
      const writes = a.w + a.rw;
      if (writes === 0) addEdge('reads', decl.stablePath, target, { site_count: a.r, first_line: a.first });
      else if (reads === 0) addEdge('writes', decl.stablePath, target, { site_count: a.w, first_line: a.first });
      else addEdge('read_writes', decl.stablePath, target, { site_count: a.r + a.w + a.rw, read_site_count: reads, write_site_count: writes, first_line: a.first });
    }
  }

  function recordAccess(access, target, kind, line) {
    if (!access.has(target)) access.set(target, { r: 0, w: 0, rw: 0, first: line });
    const a = access.get(target);
    a[kind] += 1;
    a.first = Math.min(a.first, line);
  }

  // Symbols outside the corpus: contained by the first declaring file, if any.
  for (const [name, info] of external) {
    nodes.c_external_symbol.push({ stable_path: `ext::${name}`, attributes: { name } });
    const declaring = [...info.declaredIn].sort(byString);
    if (declaring.length > 0) addEdge('declares_external', declaring[0], `ext::${name}`);
    else diagnostics.push({ severity: 'warning', rule: 'external_symbol_without_declaration', detail: name });
  }

  return { files, nodes, edges, diagnostics };
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

function render({ files, nodes, edges, diagnostics }) {
  const out = new Map();
  const counts = { nodes: {}, edges: {} };
  for (const concept of NODE_COLLECTIONS) {
    const records = [...nodes[concept]].sort((a, b) => byString(a.stable_path, b.stable_path));
    counts.nodes[concept] = records.length;
    out.set(`nodes/${concept}.jsonl`, records.map((r) => JSON.stringify(r) + '\n').join(''));
  }
  for (const slot of EDGE_COLLECTIONS) {
    const records = [...edges[slot].values()].sort((a, b) => byString(a.source, b.source) || byString(a.target, b.target));
    counts.edges[slot] = records.length;
    out.set(`edges/${slot}.jsonl`, records.map((r) => JSON.stringify(r) + '\n').join(''));
  }
  const sortedDiagnostics = [...diagnostics].sort((a, b) =>
    byString(a.rule, b.rule) || byString(a.file ?? '', b.file ?? '') || (a.line ?? 0) - (b.line ?? 0) || byString(a.detail ?? '', b.detail ?? ''));
  out.set('diagnostics.jsonl', sortedDiagnostics.map((d) => JSON.stringify(d) + '\n').join(''));
  const diagnosticCounts = {};
  for (const d of sortedDiagnostics) diagnosticCounts[d.rule] = (diagnosticCounts[d.rule] ?? 0) + 1;
  const units = files.filter((f) => f.path.endsWith('.c'));
  const manifest = {
    schema: SCHEMA,
    schema_version: SCHEMA_VERSION,
    generator_version: GENERATOR,
    build_id: 'ref-project 6-sw-impl-c (tutorial extractor, not the clang-based CGraph generator)',
    counts,
    diagnostics: diagnosticCounts,
    translation_units: units.map((f) => ({ path: f.path, status: 'ok', diagnostic_count: 0 })),
    totals: { tu_count: units.length, file_count: files.length },
  };
  out.set('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
  return out;
}

function main(argv) {
  const check = argv.includes('--check');
  const outIndex = argv.indexOf('--out');
  const outDir = outIndex >= 0 ? resolve(argv[outIndex + 1]) : DEFAULT_OUT;
  const rendered = render(extract());

  if (check) {
    const problems = [];
    for (const [name, content] of rendered) {
      const file = join(outDir, ...name.split('/'));
      if (!existsSync(file)) problems.push(`missing ${name}`);
      else if (readFileSync(file, 'utf-8') !== content) problems.push(`differs ${name}`);
    }
    for (const sub of ['nodes', 'edges']) {
      const dir = join(outDir, sub);
      if (!existsSync(dir)) continue;
      for (const entry of readdirSync(dir)) {
        if (!rendered.has(`${sub}/${entry}`)) problems.push(`unexpected ${sub}/${entry}`);
      }
    }
    if (problems.length > 0) {
      process.stderr.write(`cgraph-out is stale (run: node tools/cgraph-lite.mjs):\n  ${problems.join('\n  ')}\n`);
      process.exit(1);
    }
    process.stdout.write(`cgraph-out is up to date (${rendered.size} files)\n`);
    return;
  }

  for (const sub of ['nodes', 'edges']) {
    const dir = join(outDir, sub);
    mkdirSync(dir, { recursive: true });
    for (const entry of readdirSync(dir)) {
      if (!rendered.has(`${sub}/${entry}`)) rmSync(join(dir, entry));
    }
  }
  for (const [name, content] of rendered) writeFileSync(join(outDir, ...name.split('/')), content, 'utf-8');
  process.stdout.write(`wrote ${rendered.size} files to ${relative(process.cwd(), outDir) || '.'}\n`);
}

main(process.argv.slice(2));
