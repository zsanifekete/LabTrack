
namespace LabTrack.Application.Authentication.DTOs;

public class WalletChallengeDto
{
    public string WalletAddress { get; set; } = string.Empty;

    public string Message { get; set; } = string.Empty;

    public DateTime ExpiresAtUtc { get; set; }
}
