
using LabTrack.Application.UserProfiles.DTOs;

namespace LabTrack.Application.UserProfiles;

public interface IUserProfileService
{
    Task<IReadOnlyList<UserProfileDto>> GetAllAsync(
        CancellationToken cancellationToken = default);

    Task<UserProfileDto?> GetByWalletAddressAsync(
        string walletAddress,
        CancellationToken cancellationToken = default);

    Task<UserProfileDto> CreateAsync(
        CreateUserProfileRequest request,
        CancellationToken cancellationToken = default);

    Task<bool> UpdateAsync(
        string walletAddress,
        UpdateUserProfileRequest request,
        CancellationToken cancellationToken = default);
}
