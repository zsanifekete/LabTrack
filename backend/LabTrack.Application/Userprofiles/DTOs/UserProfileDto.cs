
namespace LabTrack.Application.UserProfiles.DTOs;

public class UserProfileDto
{
    public Guid Id { get; set; }

    public string WalletAddress { get; set; } = string.Empty;

    public string FullName { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; }
}
