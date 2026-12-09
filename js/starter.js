/* Starter code for the in-browser code editor.
 * Turns a problem's reference solution into a skeleton: the same includes, classes and public
 * function signatures, with every function body replaced by a TODO. Private members, helper data,
 * comments and macros are dropped so the skeleton doesn't give the approach away.
 * Pure functions only: used by the app (window.PFStarter) and testable from Node.
 */
(function (global) {
  'use strict';

  // Remove comments; keep string/char literals intact. Newlines inside block comments are kept.
  function stripComments(src) {
    let out = '', i = 0;
    const n = src.length;
    while (i < n) {
      const c = src[i], d = src[i + 1];
      if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && d === '*') {
        i += 2;
        while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; }
        i += 2; continue;
      }
      if (c === '"' || c === "'") {
        const q = c; out += c; i++;
        while (i < n && src[i] !== q) { if (src[i] === '\\') { out += src[i++]; } out += src[i++]; }
        out += src[i++] || ''; continue;
      }
      out += c; i++;
    }
    return out;
  }

  // Index of the bracket matching the one at `open` (code has no comments). Skips string literals.
  function matchClose(s, open) {
    const o = s[open], cl = { '{': '}', '(': ')', '[': ']' }[o];
    let depth = 0;
    for (let i = open; i < s.length; i++) {
      const c = s[i];
      if (c === '"' || c === "'") { const q = c; i++; while (i < s.length && s[i] !== q) { if (s[i] === '\\') i++; i++; } continue; }
      if (c === o) depth++;
      else if (c === cl && --depth === 0) return i;
    }
    return s.length - 1;
  }

  // Split a brace-delimited body into top-level "items": statements ending in ';', blocks ending in '}'
  // (plus an optional trailing ';'), preprocessor lines and access labels.
  function items(s) {
    const out = [];
    let i = 0, start = 0;
    const push = (end, kind) => { const t = s.slice(start, end).trim(); if (t) out.push({ text: t, kind }); start = end; };
    while (i < s.length) {
      const c = s[i];
      if (c === '#' && /(^|\n)\s*$/.test(s.slice(start, i))) {           // preprocessor line (with continuations)
        push(i, 'stmt');
        while (i < s.length && s[i] !== '\n') { if (s[i] === '\\') i++; i++; }
        push(i, 'pp'); continue;
      }
      if (c === '"' || c === "'") { const q = c; i++; while (i < s.length && s[i] !== q) { if (s[i] === '\\') i++; i++; } i++; continue; }
      if (c === '(' || c === '[') { i = matchClose(s, i) + 1; continue; }
      if (c === '{') {
        const close = matchClose(s, i);
        let end = close + 1;
        const m = s.slice(end).match(/^\s*;/);
        if (m) end += m[0].length;
        else {                                   // "struct X {...} name;" style declarators
          const m2 = s.slice(end).match(/^\s*[\w\s,*&\[\]]*;/);
          if (m2 && !/[{}]/.test(m2[0]) && /\b(struct|class|union|enum)\b/.test(s.slice(start, i))) end += m2[0].length;
        }
        out.push({ text: s.slice(start, i).trim(), body: s.slice(i + 1, close), tail: s.slice(close + 1, end).trim(), kind: 'block' });
        i = start = end; continue;
      }
      if (c === ';') { push(i + 1, 'stmt'); i++; continue; }
      if (c === ':' && s[i + 1] !== ':' && s[i - 1] !== ':' && /^\s*(public|private|protected)\s*$/.test(s.slice(start, i))) {
        push(i + 1, 'access'); i++; continue;
      }
      i++;
    }
    push(s.length, 'stmt');
    return out;
  }

  const oneLine = t => t.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();

  // "ret name(params) const" from a function header, dropping any constructor initialiser list.
  function signature(header) {
    const h = oneLine(header);
    const open = h.indexOf('(');
    const close = matchClose(h, open);
    const quals = (h.slice(close + 1).match(/^\s*((?:const|noexcept|override|final|volatile|&|&&|->\s*[\w:<>,\s*&]+)\s*)*/) || [''])[0];
    return h.slice(0, close + 1) + (quals.trim() ? ' ' + quals.trim() : '');
  }

  function needsReturn(sig, className) {
    const head = sig.slice(0, sig.indexOf('(')).trim();
    const name = head.split(/\s+|(?<=[*&])/).pop().replace(/^[*&]+/, '');
    if (className && (name === className || name === '~' + className)) return false;   // ctor / dtor
    if (/~/.test(name)) return false;
    const ret = head.slice(0, head.length - name.length).replace(/\b(static|inline|virtual|explicit|constexpr|friend|extern)\b/g, '').trim();
    if (!ret) return false;
    if (/->/.test(sig)) return !/->\s*void\b/.test(sig);
    return !/^void$/.test(ret);
  }

  const isFunctionHeader = h => {
    const t = oneLine(h);
    if (!t.includes('(') || /\b(class|struct|union|enum|namespace)\b\s*[\w:]*\s*(final\s*)?(:[^()]*)?$/.test(t)) return false;
    if (/=\s*$/.test(t) || /^(if|for|while|switch|do|else)\b/.test(t)) return false;
    if (/^\[/.test(t)) return false;
    return /\)\s*((const|noexcept|override|final|volatile|&|&&)\s*)*(->\s*[\w:<>,\s*&]+)?\s*(:\s*[\s\S]*)?$/.test(t);
  };

  function stubBody(sig, className, ind, lang) {
    const ret = needsReturn(sig, className);
    const zero = lang === 'c' ? returnForC(sig) : 'return {};';
    return sig + ' {\n' + ind + '    // TODO: your code here\n' + (ret ? ind + '    ' + zero + '\n' : '') + ind + '}';
  }
  function returnForC(sig) {
    const head = oneLine(sig.slice(0, sig.indexOf('(')));
    if (/\*\s*\w+$/.test(head)) return 'return NULL;';
    if (/\b(float|double)\b/.test(head)) return 'return 0.0;';
    if (/\bstruct\b/.test(head) && !/\*/.test(head)) return 'return (' + head.replace(/\s*\w+$/, '') + '){0};';
    return 'return 0;';
  }

  // Render the items of one scope. `cls` = { name, keepPrivate } when inside a class/struct.
  function renderScope(body, ind, cls, lang) {
    const out = [];
    let access = cls ? cls.defaultAccess : 'public';
    let lastAccessOut = null;
    for (const it of items(body)) {
      if (it.kind === 'access') { access = it.text.replace(':', '').trim(); continue; }
      if (cls && access !== 'public') continue;                  // private/protected details are the solution
      let line = null;
      if (it.kind === 'pp') {
        if (/^#\s*(include|pragma)/.test(it.text)) line = it.text;
        else if (/^#\s*define\s+\w+(\s|$)/.test(it.text)) line = it.text;     // constants (not function-like macros)
      } else if (it.kind === 'block') {
        const head = it.text;
        const tm = oneLine(head).match(/^(?:template\s*<[^>]*>\s*)?(class|struct|union)\s+(\w+)/);
        if (tm && !isFunctionHeader(head)) {
          const inner = renderScope(it.body, ind + '    ', { name: tm[2], defaultAccess: tm[1] === 'class' ? 'private' : 'public' }, lang);
          const hasAccess = tm[1] === 'class' && inner.trim();
          line = oneLine(head) + ' {\n' + (hasAccess ? ind + 'public:\n' : '') + inner + (inner ? '\n' : '') + ind + '}' + (it.tail || ';');
        } else if (/^(namespace\b|extern\s+"C")/.test(oneLine(head))) {
          line = oneLine(head) + ' {\n' + renderScope(it.body, ind, null, lang) + '\n' + ind + '}';
        } else if (isFunctionHeader(head)) {
          if (/^\s*(static\s+)?int\s+main\s*\(/.test(head)) continue;
          line = stubBody(signature(head), cls && cls.name, ind, lang);
        } else if (/^(enum|typedef|union)\b/.test(oneLine(head))) {
          line = oneLine(head) + ' {' + it.body.replace(/\s+/g, ' ').trimEnd() + ' }' + (it.tail || ';');
        } else continue;                                         // initialised data tables etc.
      } else {
        const t = oneLine(it.text);
        if (/^using\s+namespace\b/.test(t) || /^(typedef|using)\b/.test(t)) line = t;
        else if (/^(template\s*<[^>]*>\s*)?(class|struct)\s+\w+\s*;$/.test(t)) line = t;
        else if (cls && /\(/.test(t) && /\)\s*(const)?\s*(=\s*(default|delete|0))?\s*;$/.test(t) && !/=\s*[^d0]/.test(t.replace(/=\s*(default|delete|0)\s*;$/, ''))) line = t;   // declared methods
        else continue;                                            // data members, globals, static asserts
      }
      if (line != null) out.push({ text: ind + line, pp: it.kind === 'pp' });
    }
    return out.map((o, k) => (k && !(o.pp && out[k - 1].pp) ? '\n\n' : k ? '\n' : '') + o.text).join('');
  }

  // Types LeetCode provides that solutions use without defining.
  const PROVIDED = {
    ListNode: 'struct ListNode {\n    int val;\n    ListNode* next;\n    ListNode(int x = 0, ListNode* n = nullptr) : val(x), next(n) {}\n};',
    TreeNode: 'struct TreeNode {\n    int val;\n    TreeNode* left;\n    TreeNode* right;\n    TreeNode(int x = 0, TreeNode* l = nullptr, TreeNode* r = nullptr) : val(x), left(l), right(r) {}\n};',
    NodeRandom: 'struct Node {\n    int val;\n    Node* next;\n    Node* random;\n    Node(int x) : val(x), next(nullptr), random(nullptr) {}\n};',
    NodeGraph: 'struct Node {\n    int val;\n    vector<Node*> neighbors;\n    Node(int x = 0) : val(x) {}\n};',
  };

  function provided(code) {
    const need = [];
    const defines = name => new RegExp('\\b(struct|class)\\s+' + name + '\\s*[{:]').test(code);
    if (/\bListNode\b/.test(code) && !defines('ListNode')) need.push(PROVIDED.ListNode);
    if (/\bTreeNode\b/.test(code) && !defines('TreeNode')) need.push(PROVIDED.TreeNode);
    if (/\bNode\s*\*/.test(code) && !defines('Node')) need.push(/random/.test(code) ? PROVIDED.NodeRandom : PROVIDED.NodeGraph);
    return need;
  }

  // Example lines ("Input: ... Output: ...") from the prompt's ```text blocks.
  function examples(prompt) {
    const ex = [];
    for (const m of (prompt || '').matchAll(/```(?:text)?\n([\s\S]*?)```/g)) ex.push(...m[1].split('\n').map(s => s.trimEnd()).filter(Boolean));
    return ex.slice(0, 12);
  }

  const CPP_HEADER = '#include <bits/stdc++.h>\nusing namespace std;';
  const C_HEADER = '#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>';

  /** Build the starter program for a problem. `code` = reference solution, `lang` = 'cpp' | 'c'. */
  function starter(p, code, lang) {
    lang = lang === 'c' ? 'c' : 'cpp';
    const clean = stripComments(code || '').replace(/\r\n?/g, '\n');
    let skel = '';
    try { skel = renderScope(clean, '', null, lang).trim(); } catch (e) { skel = ''; }
    // Includes in the reference code are kept; add a catch-all header for convenience.
    const includes = (skel.match(/^#\s*include.*$/gm) || []);
    skel = skel.replace(/^#\s*(include|pragma).*\n*/gm, '').replace(/^using namespace std;\n*/m, '').trim();
    const head = lang === 'c'
      ? [...new Set(C_HEADER.split('\n').concat(includes))].join('\n')
      : CPP_HEADER + (includes.some(i => !/<bits\//.test(i)) ? '' : '');
    const ex = examples(p.prompt);
    const types = lang === 'cpp' ? provided(clean) : [];
    const banner = '// ' + p.title + (p.difficulty ? ' (' + p.difficulty + ')' : '') + '\n' +
      '// Write your solution below, then test it from main(). Run: Ctrl/Cmd + Enter.\n';
    const mainBody = lang === 'c'
      ? 'int main(void) {\n' + exampleComment(ex) + '    printf("hello from main\\n");\n    return 0;\n}'
      : 'int main() {\n' + exampleComment(ex) + '    cout << "hello from main" << endl;\n    return 0;\n}';
    return banner + '\n' + head + '\n\n' +
      (types.length ? '// Provided by the problem:\n' + types.join('\n\n') + '\n\n' : '') +
      (skel || (lang === 'c' ? '// TODO: write your functions here' : 'class Solution {\npublic:\n    // TODO: write your solution here\n};')) + '\n\n' + mainBody + '\n';
  }

  function exampleComment(ex) {
    if (!ex.length) return '    // Call your solution here and print the result.\n';
    return '    // Examples from the problem statement:\n' + ex.map(l => '    //   ' + l).join('\n') + '\n';
  }

  /** A blank program for the scratchpad. */
  function blank(lang) {
    return lang === 'c'
      ? C_HEADER + '\n\nint main(void) {\n    printf("Hello, C!\\n");\n    return 0;\n}\n'
      : CPP_HEADER + '\n\nint main() {\n    cout << "Hello, C++!" << endl;\n    return 0;\n}\n';
  }

  global.PFStarter = { starter, blank, stripComments, items };
})(typeof window !== 'undefined' ? window : globalThis);
