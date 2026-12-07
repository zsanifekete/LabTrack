
using System.Text.RegularExpressions;
using LabTrack.Application.Authentication;
using LabTrack.Application.Authentication.DTOs;
using LabTrack.Application.UserProfiles;

namespace LabTrack.Infrastructure.Services;

public class WalletAuthenticationService(
    IWalletChallengeService challengeService,
    IWalletSignatureVerifier signatureVerifier,
    IBlockchainRoleService blockchainRoleService,
    IJwtTokenService jwtTokenService)
    : IWalletAuthenticationService
{
    public WalletChallengeDto CreateChallenge(string walletAddress)
    {
        return challengeService.CreateChallenge(walletAddress);
    }

    public async Task<WalletLoginResponseDto?> AuthenticateAsync(
        WalletLoginRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.WalletAddress) ||
            !Regex.IsMatch(
                request.WalletAddress,
                @"^0x[a-fA-F0-9]{40}$"))
        {
            return null;
        }

        // A MetaMask-aláírás kriptográfiai ellenőrzése.
        var signatureIsValid = signatureVerifier.Verify(
            request.Message,
            request.Signature,
            request.WalletAddress);

        if (!signatureIsValid)
            return null;

        // A kihívás egyszeri felhasználásának ellenőrzése.
        // Sikeres fogyasztás után ugyanaz az üzenet nem használható újra.
        var challengeIsValid = challengeService.TryConsumeChallenge(
            request.WalletAddress,
            request.Message);

        if (!challengeIsValid)
            return null;

        cancellationToken.ThrowIfCancellationRequested();

        // Az aktuális szerepkör lekérdezése közvetlenül a blockchainről.
        var role = await blockchainRoleService.GetUserRoleAsync(
            request.WalletAddress,
            cancellationToken);

        // Kizárólag Admin szerepkörű wallet kaphat tokent.
        if (role != 1)
            return null;

        // JWT kiállítása a hitelesített Admin számára.
        return jwtTokenService.GenerateToken(
            request.WalletAddress,
            role);
    }
}
