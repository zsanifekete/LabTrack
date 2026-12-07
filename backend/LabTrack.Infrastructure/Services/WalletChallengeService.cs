
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using LabTrack.Application.Authentication;
using LabTrack.Application.Authentication.DTOs;

namespace LabTrack.Infrastructure.Services;

public class WalletChallengeService : IWalletChallengeService
{
    private static readonly TimeSpan ChallengeLifetime =
        TimeSpan.FromMinutes(5);

    private readonly Dictionary<string, ChallengeEntry> challenges = new();
    private readonly object syncLock = new();

    public WalletChallengeDto CreateChallenge(string walletAddress)
    {
        if (string.IsNullOrWhiteSpace(walletAddress) ||
            !Regex.IsMatch(walletAddress, @"^0x[a-fA-F0-9]{40}$"))
        {
            throw new ArgumentException(
                "Invalid Ethereum wallet address.",
                nameof(walletAddress));
        }

        var normalizedAddress = walletAddress.ToLowerInvariant();
        var now = DateTime.UtcNow;
        var expiresAt = now.Add(ChallengeLifetime);

        var nonce = Convert.ToHexString(
            RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();

        var message = $"""
            LabTrack authentication request

            Wallet: {normalizedAddress}
            Nonce: {nonce}
            Issued At: {now:O}
            Expires At: {expiresAt:O}
            """;

        lock (syncLock)
        {
            RemoveExpiredChallenges(now);

            challenges[normalizedAddress] = new ChallengeEntry(
                message,
                expiresAt);
        }

        return new WalletChallengeDto
        {
            WalletAddress = normalizedAddress,
            Message = message,
            ExpiresAtUtc = expiresAt
        };
    }

    public bool TryConsumeChallenge(
        string walletAddress,
        string message)
    {
        if (string.IsNullOrWhiteSpace(walletAddress) ||
            !Regex.IsMatch(walletAddress, @"^0x[a-fA-F0-9]{40}$") ||
            string.IsNullOrWhiteSpace(message))
        {
            return false;
        }

        var normalizedAddress = walletAddress.ToLowerInvariant();
        var now = DateTime.UtcNow;

        lock (syncLock)
        {
            if (!challenges.TryGetValue(
                    normalizedAddress,
                    out var challenge))
            {
                return false;
            }

            if (challenge.ExpiresAtUtc <= now)
            {
                challenges.Remove(normalizedAddress);
                return false;
            }

            if (!string.Equals(
                    challenge.Message,
                    message,
                    StringComparison.Ordinal))
            {
                return false;
            }

            challenges.Remove(normalizedAddress);
            return true;
        }
    }

    private void RemoveExpiredChallenges(DateTime now)
    {
        var expiredAddresses = challenges
            .Where(entry => entry.Value.ExpiresAtUtc <= now)
            .Select(entry => entry.Key)
            .ToList();

        foreach (var address in expiredAddresses)
        {
            challenges.Remove(address);
        }
    }

    private sealed record ChallengeEntry(
        string Message,
        DateTime ExpiresAtUtc);
}
