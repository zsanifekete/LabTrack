
namespace LabTrack.Application.UserProfiles;

public interface IBlockchainRoleService
{
    Task<int> GetUserRoleAsync(
        string walletAddress,
        CancellationToken cancellationToken = default);
}
