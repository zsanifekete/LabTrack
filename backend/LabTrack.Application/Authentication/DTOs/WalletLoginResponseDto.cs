
namespace LabTrack.Application.Authentication.DTOs;

public class WalletLoginResponseDto
{
    public string AccessToken { get; set; } = string.Empty;

    public DateTime ExpiresAtUtc { get; set; }

    public string WalletAddress { get; set; } = string.Empty;

    public int Role { get; set; }
}
