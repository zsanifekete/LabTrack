
using System.Numerics;
using System.Text.RegularExpressions;
using LabTrack.Application.UserProfiles;
using LabTrack.Infrastructure.Options;
using Microsoft.Extensions.Options;
using Nethereum.Web3;

namespace LabTrack.Infrastructure.Services;

public class BlockchainRoleService : IBlockchainRoleService
{
    private const string ContractAbi = """
    [
      {
        "inputs": [
          {
            "internalType": "address",
            "name": "account",
            "type": "address"
          }
        ],
        "name": "getUserRole",
        "outputs": [
          {
            "internalType": "enum SampleTracking.Role",
            "name": "",
            "type": "uint8"
          }
        ],
        "stateMutability": "view",
        "type": "function"
      }
    ]
    """;

    private readonly Web3 web3;
    private readonly Nethereum.Contracts.Function roleFunction;

    public BlockchainRoleService(
        IOptions<BlockchainOptions> blockchainOptions)
    {
        var options = blockchainOptions.Value;

        if (string.IsNullOrWhiteSpace(options.RpcUrl))
            throw new InvalidOperationException(
                "A blockchain RPC URL nincs konfigurálva.");

        if (string.IsNullOrWhiteSpace(options.ContractAddress))
            throw new InvalidOperationException(
                "A smart contract címe nincs konfigurálva.");

        web3 = new Web3(options.RpcUrl);

        var contract = web3.Eth.GetContract(
            ContractAbi,
            options.ContractAddress);

        roleFunction = contract.GetFunction("getUserRole");
    }

    public async Task<int> GetUserRoleAsync(
        string walletAddress,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(walletAddress) ||
            !Regex.IsMatch(
                walletAddress,
                @"^0x[a-fA-F0-9]{40}$"))
        {
            throw new ArgumentException(
                "Invalid Ethereum wallet address.",
                nameof(walletAddress));
        }

        cancellationToken.ThrowIfCancellationRequested();

        BigInteger role = await roleFunction.CallAsync<BigInteger>(
            walletAddress);

        cancellationToken.ThrowIfCancellationRequested();

        return checked((int)role);
    }
}
