
using LabTrack.Application.Authentication.DTOs;

namespace LabTrack.Application.Authentication;

public interface IWalletAuthenticationService
{
    WalletChallengeDto CreateChallenge(string walletAddress);

    Task<WalletLoginResponseDto?> AuthenticateAsync(
        WalletLoginRequest request,
        CancellationToken cancellationToken = default);
}
