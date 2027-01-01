/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

/**
 * Checks the public launcher stylesheet as it ships in
 * `css/chat-launcher-layout.css`. The chat draws no launcher, so this file is
 * what puts a host's own launcher in the corner. It compiles
 * `src/globals/scss/_chat-launcher-layout.scss` the way
 * `tasks/rollup.aichat.js` compiles the public stylesheets, with the same load
 * paths. `@carbon/ai-chat-components/scss` resolves to that package's built
 * `scss/` folder, so a local run needs a fresh components build.
 */

import { resolve } from 'path';
import postcss, { type Rule } from 'postcss';
import * as sass from 'sass';

const PACKAGE_ROOT = resolve(import.meta.dirname, '../..');
const ENTRY = resolve(
  PACKAGE_ROOT,
  'src/globals/scss/_chat-launcher-layout.scss'
);

/** The stylesheet's top-level rules, by selector. */
function rulesBySelector(): Map<string, Record<string, string>> {
  const { css } = sass.compile(ENTRY, {
    loadPaths: [
      resolve(PACKAGE_ROOT, 'node_modules'),
      resolve(PACKAGE_ROOT, '../../node_modules'),
    ],
    style: 'expanded',
    quietDeps: true,
  });
  const rules = new Map<string, Record<string, string>>();
  postcss.parse(css).each((node) => {
    if (node.type !== 'rule') {
      return;
    }
    const rule = node as Rule;
    const found = rules.get(rule.selector) ?? {};
    rule.each((child) => {
      if (child.type === 'decl') {
        found[child.prop] = child.value;
      }
    });
    rules.set(rule.selector, found);
  });
  return rules;
}

describe('chat-launcher-layout stylesheet', () => {
  const rules = rulesBySelector();

  it('fixes the launcher in the corner, and lets the page move it with the two position properties', () => {
    expect(rules.get('.cds-aichat-launcher')).toMatchObject({
      position: 'fixed',
      'inset-block-end': 'var(--cds-aichat-launcher-position-bottom, 3rem)',
      'inset-inline-end': 'var(--cds-aichat-launcher-position-right, 2rem)',
      'z-index': 'var(--cds-aichat-z-index, 99999)',
    });
  });

  it('moves it to the other corner in a right-to-left page', () => {
    expect(rules.get('.cds-aichat-launcher:dir(rtl)')).toEqual({
      right: 'unset',
      left: 'var(--cds-aichat-launcher-position-right, 2rem)',
    });
  });

  it('hides the launcher from sight and from the tab order while the chat is open', () => {
    expect(rules.get('.cds-aichat-launcher--hidden')).toEqual({
      visibility: 'hidden',
    });
  });
});
