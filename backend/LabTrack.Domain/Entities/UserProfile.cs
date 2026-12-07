
namespace LabTrack.Domain.Entities;

public class UserProfile
{
    public Guid Id { get; set; }

    public string WalletAddress { get; set; } = string.Empty;

    public string FullName { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; }
}
