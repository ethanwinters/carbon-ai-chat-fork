/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import type { Extension } from '@tiptap/core';
import type { TriggerSuggestionConfig } from '@carbon/ai-chat-components/es/components/prompt-line/src/tiptap/types.js';
import {
  getBuildCarbonExtensionsIfLoaded,
  loadBuildCarbonExtensions,
} from '../components/input/buildExtensionsLoader';

type Builder = NonNullable<ReturnType<typeof getBuildCarbonExtensionsIfLoaded>>;
type NormalizedConfig = Parameters<Builder>[0];
const EMPTY_EXTENSIONS: Extension[] = [];

/** Calls a host callback. A throw reaches the page as an uncaught error. */
function reportThrow<Args extends unknown[]>(
  callback: ((...args: Args) => void) | undefined
) {
  return (
    callback &&
    ((...args: Args) => {
      try {
        callback(...args);
      } catch (error) {
        queueMicrotask(() => {
          throw error;
        });
      }
    })
  );
}

/**
 * Keeps a throw from the host's `onSelect` or `onRemove` out of the editor. The
 * editor calls both while it applies an edit, so a throw there would fail the
 * view that made the edit and take the chat down.
 */
export function reportCallbackErrors(
  config: TriggerSuggestionConfig | undefined
): TriggerSuggestionConfig | undefined {
  return (
    config && {
      ...config,
      onSelect: reportThrow(config.onSelect),
      onRemove: reportThrow(config.onRemove),
    }
  );
}

export function buildInputExtensions(
  config: NormalizedConfig,
  hostExtensions: Extension[] | undefined,
  builder: Builder | null
): Extension[] {
  const carbon = builder ? builder(config) : EMPTY_EXTENSIONS;
  const host = hostExtensions ?? EMPTY_EXTENSIONS;
  if (carbon.length) {
    return [...carbon, ...host];
  }
  return host.length ? host : EMPTY_EXTENSIONS;
}

export class InputExtensions {
  private generation = 0;

  connect(enabled: boolean, onLoaded: () => void) {
    this.disconnect();
    const generation = this.generation;
    if (enabled && !getBuildCarbonExtensionsIfLoaded()) {
      void loadBuildCarbonExtensions().then(() => {
        if (generation === this.generation) {
          onLoaded();
        }
      });
    }
  }

  disconnect = () => {
    this.generation += 1;
  };

  getBuilder(enabled: boolean): Builder | null {
    return enabled ? getBuildCarbonExtensionsIfLoaded() : null;
  }
}
