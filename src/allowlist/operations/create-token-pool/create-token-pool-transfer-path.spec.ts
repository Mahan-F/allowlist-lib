import { TransfersService } from '../../../services/transfers.service';
import { CreateTokenPoolOperation } from './create-token-pool-operation';

// The library always builds snapshots of this shared contract from transfers.
const SHARED_CONTRACT = '0x3b3ee1931dc30c1957379fac9aba94d1c48a5405';
const OTHER_CONTRACT = '0x33fd426905f149f8376e227d0c9d3340aad17af1';
const MINTED = [1, 2, 12, 34, 123, 234, 567, 1234, 1235, 1236, 5678];
const SNAPSHOT_BLOCK = 100_000;

const logger = {
  create: () => ({
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    debug: () => undefined,
  }),
} as any;

const ownerOf = (id: number) => `0x${id.toString(16).padStart(40, '0')}`;

const mints = (contract: string) =>
  MINTED.map((id) => ({
    contract,
    tokenID: `${id}`,
    blockNumber: id,
    timeStamp: id,
    logIndex: 0,
    from: ownerOf(0),
    to: ownerOf(id),
    amount: 1,
    transactionHash: `0x${id}`,
    transactionIndex: 0,
    transferType: 'single',
  }));

async function snapshot(p: {
  contract: string;
  tokenIds: string | null;
  transfersSaved: boolean;
}): Promise<number[]> {
  const storage = {
    getLatestTransferBlockNo: async () =>
      p.transfersSaved ? SNAPSHOT_BLOCK : 0,
    getContractTransfersOrdered: async (
      _contract: string,
      _blockNo: number,
      tokenIds: string[],
    ) =>
      p.transfersSaved
        ? mints(p.contract).filter(
            (it) => !tokenIds.length || tokenIds.includes(it.tokenID),
          )
        : [],
    saveContractTransfers: async () => undefined,
  } as any;
  const etherscan = {
    getContractSchema: async () => 'ERC721',
    getContractTransfers: async () => mints(p.contract),
  } as any;
  const archiveNode = {
    getCollectionOwnersInBlock: async () =>
      MINTED.map((id) => ({
        ownerAddress: ownerOf(id),
        tokens: [{ tokenId: `${id}`, balance: 1 }],
      })),
  } as any;
  const state = { tokenPools: {} } as any;
  await new CreateTokenPoolOperation(
    logger,
    archiveNode,
    new TransfersService(storage, etherscan, logger),
    { getTokenPoolTokens: async () => null } as any,
    etherscan,
    {} as any,
    {} as any,
    false,
  ).execute({
    params: {
      id: 'pool',
      name: 'pool',
      description: 'pool',
      contract: p.contract,
      blockNo: SNAPSHOT_BLOCK,
      consolidateBlockNo: null,
      tokenIds: p.tokenIds,
    },
    state,
  });
  return state.tokenPools.pool.tokens
    .map((it: { id: string }) => Number(it.id))
    .sort((a: number, b: number) => a - b);
}

describe.each([
  ['archive node', OTHER_CONTRACT, false],
  ['newly downloaded transfers', SHARED_CONTRACT, false],
  ['saved transfers', SHARED_CONTRACT, true],
])('token pool built from %s', (_, contract, transfersSaved) => {
  it.each([
    ['a list', '1234,5678', [1234, 5678]],
    ['a range', '1234-1236', [1234, 1235, 1236]],
    ['a range and a single id', '1-2, 1235', [1, 2, 1235]],
    ['no token ids', null, MINTED],
  ])('holds exactly the tokens of %s', async (_name, tokenIds, expected) => {
    await expect(
      snapshot({ contract, tokenIds, transfersSaved }),
    ).resolves.toEqual(expected);
  });
});
