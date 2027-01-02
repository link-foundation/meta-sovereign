import { useSyncExternalStore } from 'react';
import {
  arrangeBlocks,
  readLayout,
  subscribeLayout,
} from './workspace-layout-model.js';

export const useLayoutBlocks = () =>
  useSyncExternalStore(subscribeLayout, readLayout, readLayout);

export const useBlockOrder = (id) => {
  const group = useLayoutBlocks()[id];
  return (items) => arrangeBlocks(group, items);
};

export const usePanelSide = (id) =>
  useLayoutBlocks()[id].order[0] === (id === 'chat' ? 'side' : 'navigation')
    ? 'right'
    : 'left';
