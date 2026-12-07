
namespace LabTrack.Infrastructure.Options;

public class BlockchainOptions
{
    public const string SectionName = "Blockchain";

    public string RpcUrl { get; set; } = string.Empty;

    public long ChainId { get; set; }

    public string ContractAddress { get; set; } = string.Empty;
}
