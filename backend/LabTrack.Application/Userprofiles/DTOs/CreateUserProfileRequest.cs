
using System.ComponentModel.DataAnnotations;

namespace LabTrack.Application.UserProfiles.DTOs;

public class CreateUserProfileRequest
{
    [Required]
    [StringLength(42, MinimumLength = 42)]
    public string WalletAddress { get; set; } = string.Empty;

    [Required]
    [StringLength(200, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;
}
