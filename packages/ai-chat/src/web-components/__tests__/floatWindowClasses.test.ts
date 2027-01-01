/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

/**
 * The deprecated float pair still draws the floating window: inside
 * `cds-aichat-container` the chat puts the public float layout classes on its
 * own window, which `chat-float-layout` positions. Inside `cds-aichat` it puts
 * none, since the page places that element. The classes sit in the shadow
 * root, so a contract test can't read them; without them the window is
 * unpositioned, and every other test still passes.
 */

import { act, waitFor } from '@testing-library/react';

import '../cds-aichat-container/index.js';
import '../cds-aichat/index.js';
import type { ChatInstance } from '../../types/instance/ChatInstance.js';
import type { PublicConfig } from '../../types/config/PublicConfig.js';
import {
  createBaseConfig,
  getChatHost,
  setupAfterEach,
  setupBeforeEach,
} from '../../chat/__tests__/helpers/chat.js';
import { untilCalled } from '../../chat/__tests__/helpers/waits.js';

/** Boots an open chat on `tag`. */
async function boot(tag: string): Promise<ChatInstance> {
  let instance: ChatInstance;
  const ready = vi.fn();
  const element = document.createElement(tag) as HTMLElement & {
    config: PublicConfig;
    onBeforeRender: (chat: ChatInstance) => void;
    onAfterRender: () => void;
  };
  element.config = { ...createBaseConfig(), openChatByDefault: true };
  element.onBeforeRender = (chat) => {
    instance = chat;
  };
  element.onAfterRender = ready;
  document.body.appendChild(element);
  await untilCalled(ready);
  return instance;
}

/** The float classes that say whether the window shows, not its animations. */
function floatClasses(): string[] {
  const shell = getChatHost().shadowRoot.querySelector('cds-aichat-shell');
  return ['cds-aichat-float--open', 'cds-aichat-float--close'].filter((name) =>
    shell.classList.contains(name)
  );
}

describe('the float window classes', () => {
  beforeEach(setupBeforeEach);
  afterEach(setupAfterEach);

  it('are on the window of cds-aichat-container, open then closed', async () => {
    const instance = await boot('cds-aichat-container');
    await waitFor(() =>
      expect(floatClasses()).toEqual(['cds-aichat-float--open'])
    );
    await act(() => instance.changeView({ mainWindow: false }));
    await waitFor(() =>
      expect(floatClasses()).toEqual(['cds-aichat-float--close'])
    );
  });

  it('are not on the window of cds-aichat, which the page places', async () => {
    await boot('cds-aichat');
    await waitFor(() =>
      expect(
        getChatHost().shadowRoot.querySelector('cds-aichat-shell')
      ).not.toBeNull()
    );
    expect(floatClasses()).toEqual([]);
  });
});
