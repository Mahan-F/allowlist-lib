import { MemesTokenSorter } from './memes-token-sorter';

const HOLDERS = 300;

// Holders of one card each, with TDH 1 to 300, in a fixed shuffled order.
let seed = 11;
const nextRandom = () => (seed = (seed * 16807) % 2147483647);
const holders = Array.from({ length: HOLDERS }, (_, i) => ({
  wallet: `wallet-${i + 1}`,
  boosted_memes_tdh: i + 1,
  order: nextRandom(),
})).sort((a, b) => a.order - b.order);

const byTdh = Array.from(
  { length: HOLDERS },
  (_, i) => `wallet-${HOLDERS - i}`,
);

const request = {
  contract: null as any,
  blockNo: 1,
  consolidateBlockNo: null as any,
  tokens: holders.map((it) => ({ id: '1', owner: it.wallet })) as any,
};

function sorterWithoutTdhFor(wallet: string | null) {
  return new MemesTokenSorter({
    getUploadsForBlock: async () =>
      holders.filter((it) => it.wallet !== wallet),
  } as any);
}

describe('MemesTokenSorter with equal card counts', () => {
  it.each(['sortByTotalTokensCount', 'sortByUniqueTokensCount'] as const)(
    '%s ranks by TDH when every wallet has a TDH row',
    async (method) => {
      const sorted = await sorterWithoutTdhFor(null)[method](request);
      expect(sorted.map((it) => it.owner)).toEqual(byTdh);
    },
  );

  it.each([
    'sortByTotalTokensCount',
    'sortByUniqueTokensCount',
    'sortByTdh',
  ] as const)('%s treats a wallet without a TDH row as 0', async (method) => {
    const sorted = await sorterWithoutTdhFor('wallet-1')[method](request);
    expect(sorted.map((it) => it.owner)).toEqual(byTdh);
  });
});
