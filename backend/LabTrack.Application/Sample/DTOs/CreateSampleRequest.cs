
using System.ComponentModel.DataAnnotations;

namespace LabTrack.Application.Samples.DTOs;

public class CreateSampleRequest
{
    [Required(ErrorMessage = "Blockchain sample ID is required.")]
    [StringLength(78, ErrorMessage = "Blockchain sample ID cannot exceed 78 characters.")]
    [RegularExpression(@"^[0-9]+$", ErrorMessage = "Blockchain sample ID must contain only digits.")]
    public string BlockchainSampleId { get; set; } = string.Empty;

    [Required(ErrorMessage = "Blockchain deployment ID is required.")]
    [StringLength(66, MinimumLength = 66, ErrorMessage = "Blockchain deployment ID must be 32 bytes.")]
    [RegularExpression(@"^0x[a-fA-F0-9]{64}$", ErrorMessage = "Blockchain deployment ID must be a 32-byte hex value.")]
    public string BlockchainDeploymentId { get; set; } = string.Empty;

    [Required(ErrorMessage = "Blockchain chain ID is required.")]
    [StringLength(78, ErrorMessage = "Blockchain chain ID cannot exceed 78 characters.")]
    [RegularExpression(@"^[0-9]+$", ErrorMessage = "Blockchain chain ID must contain only digits.")]
    public string BlockchainChainId { get; set; } = string.Empty;

    [Required(ErrorMessage = "Blockchain contract address is required.")]
    [RegularExpression(@"^0x[a-fA-F0-9]{40}$", ErrorMessage = "Blockchain contract address must be a valid Ethereum address.")]
    public string BlockchainContractAddress { get; set; } = string.Empty;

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
