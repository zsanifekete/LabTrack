using System.ComponentModel.DataAnnotations;

namespace LabTrack.Application.Authentication.DTOs;

public class WalletChallengeRequest
{
    [Required]
    [StringLength(42, MinimumLength = 42)]
    public string WalletAddress { get; set; } = string.Empty;
}