
namespace LabTrack.Application.Common.Exceptions;

public class DuplicateBlockchainSampleIdException(string blockchainSampleId)
    : Exception(
        $"A sample with blockchain ID '{blockchainSampleId}' already exists.")
{
    public string BlockchainSampleId { get; } = blockchainSampleId;
}
