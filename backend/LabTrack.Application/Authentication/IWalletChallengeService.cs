
using LabTrack.Application.Authentication.DTOs;

namespace LabTrack.Application.Authentication;

public interface IWalletChallengeService
{
    WalletChallengeDto CreateChallenge(string walletAddress);

    bool TryConsumeChallenge(
        string walletAddress,
        string message);
}
