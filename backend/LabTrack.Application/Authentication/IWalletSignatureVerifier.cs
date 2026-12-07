
namespace LabTrack.Application.Authentication;

public interface IWalletSignatureVerifier
{
    bool Verify(
        string message,
        string signature,
        string walletAddress);
}
