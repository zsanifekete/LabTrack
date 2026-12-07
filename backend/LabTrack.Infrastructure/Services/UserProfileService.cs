
using System.Text.RegularExpressions;
using LabTrack.Application.Common.Exceptions;
using LabTrack.Application.UserProfiles;
using LabTrack.Application.UserProfiles.DTOs;
using LabTrack.Domain.Entities;
using LabTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LabTrack.Infrastructure.Services;

public class UserProfileService(LabTrackDbContext context)
    : IUserProfileService
{
    private static string NormalizeWalletAddress(string walletAddress)
    {
        if (string.IsNullOrWhiteSpace(walletAddress) ||
            !Regex.IsMatch(walletAddress, @"^0x[a-fA-F0-9]{40}$"))
        {
            throw new ArgumentException(
                "Invalid Ethereum wallet address.",
                nameof(walletAddress));
        }

        return walletAddress.ToLowerInvariant();
    }

    public async Task<IReadOnlyList<UserProfileDto>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        return await context.UserProfiles
            .AsNoTracking()
            .OrderBy(user => user.FullName)
            .Select(user => new UserProfileDto
            {
                Id = user.Id,
                WalletAddress = user.WalletAddress,
                FullName = user.FullName,
                CreatedAtUtc = user.CreatedAtUtc
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<UserProfileDto?> GetByWalletAddressAsync(
        string walletAddress,
        CancellationToken cancellationToken = default)
    {
        var normalizedAddress = NormalizeWalletAddress(walletAddress);

        return await context.UserProfiles
            .AsNoTracking()
            .Where(user => user.WalletAddress == normalizedAddress)
            .Select(user => new UserProfileDto
            {
                Id = user.Id,
                WalletAddress = user.WalletAddress,
                FullName = user.FullName,
                CreatedAtUtc = user.CreatedAtUtc
            })
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<UserProfileDto> CreateAsync(
        CreateUserProfileRequest request,
        CancellationToken cancellationToken = default)
    {
        var normalizedAddress =
            NormalizeWalletAddress(request.WalletAddress);

        var existingProfile = await context.UserProfiles
            .AnyAsync(
                user => user.WalletAddress == normalizedAddress,
                cancellationToken);

        if (existingProfile)
        {
            throw new DuplicateWalletAddressException(
                normalizedAddress);
        }

        var userProfile = new UserProfile
        {
            Id = Guid.NewGuid(),
            WalletAddress = normalizedAddress,
            FullName = request.FullName.Trim(),
            CreatedAtUtc = DateTime.UtcNow
        };

        context.UserProfiles.Add(userProfile);

        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            var duplicateExists = await context.UserProfiles
                .AsNoTracking()
                .AnyAsync(
                    user => user.WalletAddress == normalizedAddress,
                    cancellationToken);

            if (duplicateExists)
            {
                throw new DuplicateWalletAddressException(
                    normalizedAddress);
            }

            throw;
        }

        return new UserProfileDto
        {
            Id = userProfile.Id,
            WalletAddress = userProfile.WalletAddress,
            FullName = userProfile.FullName,
            CreatedAtUtc = userProfile.CreatedAtUtc
        };
    }

    public async Task<bool> UpdateAsync(
        string walletAddress,
        UpdateUserProfileRequest request,
        CancellationToken cancellationToken = default)
    {
        var normalizedAddress = NormalizeWalletAddress(walletAddress);

        var userProfile = await context.UserProfiles
            .FirstOrDefaultAsync(
                user => user.WalletAddress == normalizedAddress,
                cancellationToken);

        if (userProfile is null)
        {
            return false;
        }

        userProfile.FullName = request.FullName.Trim();

        await context.SaveChangesAsync(cancellationToken);

        return true;
    }
}
