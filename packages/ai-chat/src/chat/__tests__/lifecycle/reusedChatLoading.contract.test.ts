/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { act } from '@testing-library/react';
import {
  contractChat,
  contractSetup,
  deferred,
  pause,
} from '../helpers/contract';

// @covers config.lifecycle state.isHydratingCounter
describe('loading state of a reused chat', () => {
  contractSetup();

  it('drops the loading cover when the first load ends while no view is attached', async () => {
    const load = deferred<never[]>();
    const config = {
      openChatByDefault: true,
      namespace: 'reuse-loading',
      lifecycle: { reuseInstance: true, releaseGraceMs: 5000 },
      messaging: { skipWelcome: true, customLoadHistory: () => load.promise },
    };
    const first = await contractChat(config);
    expect(first.instance.getState().isHydratingCounter).toBe(1);
    await act(async () => first.unmount());
    await act(async () => {
      load.resolve([]);
      await pause();
    });
    const second = await contractChat(config);
    await pause();
    expect(second.instance).toBe(first.instance);
    expect(second.instance.getState().isHydratingCounter).toBe(0);
  });
});
