
namespace LabTrack.Application.Samples.DTOs;

public class SampleDto
{
    public Guid Id { get; set; }

    public string BlockchainSampleId { get; set; } = string.Empty;

    public string? BlockchainDeploymentId { get; set; }

    public string? BlockchainChainId { get; set; }

    public string? BlockchainContractAddress { get; set; }

    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public string SampleType { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; }
}
