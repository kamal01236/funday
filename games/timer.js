/** Shared setting for games with a turn timer. A game lists in meta.timed which phases it times, and how many times the setting each one gets. */
export const TIMER = {
  key: 'timer', label: 'Time for each turn',
  values: [['0', 'No timer'], ['45', '45 seconds'], ['60', '1 minute'], ['90', '1½ minutes'], ['120', '2 minutes']], def: '0',
};
