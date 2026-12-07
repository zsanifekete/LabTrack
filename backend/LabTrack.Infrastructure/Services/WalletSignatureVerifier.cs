
using System.Text.RegularExpressions;
using LabTrack.Application.Authentication;
using Nethereum.Signer;

namespace LabTrack.Infrastructure.Services;

public class WalletSignatureVerifier : IWalletSignatureVerifier
{
    private readonly EthereumMessageSigner messageSigner = new();

    public bool Verify(
        string message,
        string signature,
        string walletAddress)
    {
        if (string.IsNullOrWhiteSpace(message) ||
            string.IsNullOrWhiteSpace(signature) ||
            string.IsNullOrWhiteSpace(walletAddress))
        {
            return false;
        }

        if (!Regex.IsMatch(
                walletAddress,
                @"^0x[a-fA-F0-9]{40}$"))
        {
            return false;
        }

        try
        {
            var recoveredAddress =
                messageSigner.EncodeUTF8AndEcRecover(
                    message,
                    signature);

            return string.Equals(
                recoveredAddress,
                walletAddress,
                StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            // Hibás vagy érvénytelen aláírás esetén
            // a hitelesítés sikertelen.
            return false;
        }
    }
}
