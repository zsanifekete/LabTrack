
namespace LabTrack.Domain.Entities;

public class Sample
{
    public Guid Id { get; private set; }

    // A smart contract által kiosztott egyedi azonosító.
    public string BlockchainSampleId { get; private set; } = null!;

    public string? BlockchainDeploymentId { get; private set; }

    public string? BlockchainChainId { get; private set; }

    public string? BlockchainContractAddress { get; private set; }

    public string Name { get; private set; } = null!;

    public string? Description { get; private set; }

    public string SampleType { get; private set; } = null!;

    public DateTime CreatedAtUtc { get; private set; }

    // Az EF Core számára szükséges konstruktor.
    private Sample()
    {
    }

    public void UpdateDetails(
        string name,
        string sampleType,
        string? description)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Sample name is required.");

        if (string.IsNullOrWhiteSpace(sampleType))
            throw new ArgumentException("Sample type is required.");

        Name = name;
        SampleType = sampleType;
        Description = description;
    }


    public Sample(
        string blockchainSampleId,
        string blockchainDeploymentId,
        string blockchainChainId,
        string blockchainContractAddress,
        string name,
        string sampleType,
        string? description = null)
    {
        if (string.IsNullOrWhiteSpace(blockchainSampleId))
            throw new ArgumentException("Blockchain sample ID is required.");

        if (string.IsNullOrWhiteSpace(blockchainDeploymentId))
            throw new ArgumentException("Blockchain deployment ID is required.");

        if (string.IsNullOrWhiteSpace(blockchainChainId))
            throw new ArgumentException("Blockchain chain ID is required.");

        if (string.IsNullOrWhiteSpace(blockchainContractAddress))
            throw new ArgumentException("Blockchain contract address is required.");

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Sample name is required.");

        if (string.IsNullOrWhiteSpace(sampleType))
            throw new ArgumentException("Sample type is required.");

        Id = Guid.NewGuid();
        BlockchainSampleId = blockchainSampleId;
        BlockchainDeploymentId = blockchainDeploymentId;
        BlockchainChainId = blockchainChainId;
        BlockchainContractAddress = blockchainContractAddress;
        Name = name;
        SampleType = sampleType;
        Description = description;
        CreatedAtUtc = DateTime.UtcNow;
    }
}
