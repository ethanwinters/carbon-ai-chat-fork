/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import Add16 from '@carbon/icons/es/add/16.js';
import { waitFor } from '@testing-library/react';
import type { PublicConfig } from '../../../aiChatEntry';
import {
  allByRole,
  byRole,
  click,
  contractChat,
  contractSetup,
} from '../helpers/contract';

const MENU_LABEL = 'Contract input actions';

function configWith(expanded: boolean): Partial<PublicConfig> {
  return {
    openChatByDefault: true,
    messaging: { skipWelcome: true },
    strings: { input_actionsMenuLabel: MENU_LABEL },
    input: {
      expanded,
      actions: [{ text: 'Contract action', icon: Add16, onClick: () => {} }],
    },
  };
}

// @covers config.input.actions config.input.expanded
describe('input actions menu across layouts', () => {
  contractSetup();

  it('closes the open menu when expanded changes', async () => {
    const { rerender } = await contractChat(configWith(false));
    await click(await waitFor(() => byRole('button', MENU_LABEL)));
    await waitFor(() => byRole('menuitem', 'Contract action'));
    await rerender(configWith(true));
    await rerender(configWith(false));
    await waitFor(() => byRole('button', MENU_LABEL));
    expect(allByRole('menuitem', 'Contract action')).toHaveLength(0);
  });
});
