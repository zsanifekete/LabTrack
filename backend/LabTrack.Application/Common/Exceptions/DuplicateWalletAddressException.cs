
namespace LabTrack.Application.Common.Exceptions;

public class DuplicateWalletAddressException(string walletAddress)
    : Exception(
        $"A user profile with wallet address '{walletAddress}' already exists.")
{
    public string WalletAddress { get; } = walletAddress;
}
