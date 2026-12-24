import { ethers } from 'ethers';
import { EthersService } from '../services/ethersService.js';

// Reverts of the ENS Universal Resolver
const universalResolver = new ethers.Interface([
  'error ResolverNotFound(bytes name)',
  'error ReverseAddressMismatch(string primary, bytes primaryAddress)',
  'error HttpError(uint16 statusCode, string statusMessage)',
  'function requireResolver(bytes name)'
]);

function serviceRevertingWith(errorName: string, args: unknown[]): EthersService {
  const provider = new ethers.JsonRpcProvider('http://localhost:8545');
  provider.resolveName = provider.lookupAddress = async () => {
    throw universalResolver.makeError(
      universalResolver.encodeErrorResult(errorName, args),
      { to: ethers.ZeroAddress, data: universalResolver.encodeFunctionData('requireResolver', ['0x00']) }
    );
  };
  return new EthersService(provider);
}

describe('ENS Methods', () => {
  it('should return null for a name without a resolver', async () => {
    const service = serviceRevertingWith('ResolverNotFound', ['0x00']);
    expect(await service.resolveName('not-registered.eth')).toBeNull();
  });

  it('should return null for an address whose primary name resolves elsewhere', async () => {
    const service = serviceRevertingWith('ReverseAddressMismatch', ['vitalik.eth', '0x']);
    expect(await service.lookupAddress(ethers.ZeroAddress)).toBeNull();
  });

  it('should still throw on other resolution errors', async () => {
    const service = serviceRevertingWith('HttpError', [500, 'gateway down']);
    await expect(service.resolveName('offchain.eth')).rejects.toThrow('resolve ENS name');
    await expect(service.lookupAddress(ethers.ZeroAddress)).rejects.toThrow('look up ENS name');
  });
});
