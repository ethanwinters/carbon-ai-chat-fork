/*
 *  Copyright IBM Corp. 2026, 2027
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

/**
 * The published sidebar stylesheet gives the docked chat its height. Only a
 * real browser resolves `calc()` with a custom property and lays the panel out.
 */

import ChatCustomElement from '../cds-aichat-custom-element';
import sidebarCss from '../../globals/scss/_chat-sidebar-layout.scss';
import {
  createBaseConfig,
  setupAfterEach,
  setupBeforeEach,
} from '../../chat/__tests__/helpers/chat';
import { untilCalled } from '../../chat/__tests__/helpers/waits';

const OFFSET = '--cds-aichat-sidebar-inset-block-start';

let style: HTMLStyleElement;

beforeEach(() => {
  setupBeforeEach();
  style = document.createElement('style');
  style.textContent = sidebarCss;
  document.head.append(style);
});

afterEach(() => {
  setupAfterEach();
  style.remove();
  document.documentElement.style.removeProperty(OFFSET);
});

/** Mounts an open chat with the sidebar class, and returns where it sits. */
async function sidebarBox(): Promise<DOMRect> {
  const after = vi.fn();
  const element = new ChatCustomElement();
  element.className = 'cds-aichat-sidebar';
  element.config = { ...createBaseConfig(), openChatByDefault: true };
  element.onAfterRender = after;
  document.body.append(element);
  await untilCalled(after);
  return element.getBoundingClientRect();
}

describe('the sidebar layout', () => {
  it('fills the window when the host sets no offset', async () => {
    const box = await sidebarBox();
    expect(box.top).toBe(0);
    expect(box.height).toBe(window.innerHeight);
  });

  it('fills the window below the offset a host sets', async () => {
    document.documentElement.style.setProperty(OFFSET, '48px');
    const box = await sidebarBox();
    expect(box.top).toBe(48);
    expect(box.height).toBe(window.innerHeight - 48);
  });
});
