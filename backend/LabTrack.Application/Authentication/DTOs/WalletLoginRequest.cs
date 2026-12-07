
using System.ComponentModel.DataAnnotations;

namespace LabTrack.Application.Authentication.DTOs;

public class WalletLoginRequest
{
    [Required]
    [StringLength(42, MinimumLength = 42)]
    public string WalletAddress { get; set; } = string.Empty;

    [Required]
    [StringLength(2000, MinimumLength = 1)]
    public string Message { get; set; } = string.Empty;

    [Required]
    public string Signature { get; set; } = string.Empty;
}
