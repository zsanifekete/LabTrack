
namespace LabTrack.Domain.Entities;

public class Sample
{
    public Guid Id { get; private set; }

    // A smart contract által kiosztott egyedi azonosító.
    public string BlockchainSampleId { get; private set; } = null!;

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
        string name,
        string sampleType,
        string? description = null)
    {
        if (string.IsNullOrWhiteSpace(blockchainSampleId))
            throw new ArgumentException("Blockchain sample ID is required.");

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Sample name is required.");

        if (string.IsNullOrWhiteSpace(sampleType))
            throw new ArgumentException("Sample type is required.");

        Id = Guid.NewGuid();
        BlockchainSampleId = blockchainSampleId;
        Name = name;
        SampleType = sampleType;
        Description = description;
        CreatedAtUtc = DateTime.UtcNow;
    }
}
