
using System.ComponentModel.DataAnnotations;

namespace LabTrack.Application.UserProfiles.DTOs;

public class UpdateUserProfileRequest
{
    [Required]
    [StringLength(200, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;
}
