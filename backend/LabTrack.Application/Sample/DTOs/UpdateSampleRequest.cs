
using System.ComponentModel.DataAnnotations;

namespace LabTrack.Application.Samples.DTOs;

public class UpdateSampleRequest
{
    [Required(ErrorMessage = "Sample name is required.")]
    [StringLength(200, MinimumLength = 2,
        ErrorMessage = "Sample name must be between 2 and 200 characters.")]
    public string Name { get; set; } = string.Empty;

    [StringLength(2000,
        ErrorMessage = "Description cannot exceed 2000 characters.")]
    public string? Description { get; set; }

    [Required(ErrorMessage = "Sample type is required.")]
    [StringLength(100, MinimumLength = 2,
        ErrorMessage = "Sample type must be between 2 and 100 characters.")]
    public string SampleType { get; set; } = string.Empty;
}
