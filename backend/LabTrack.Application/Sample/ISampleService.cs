
using LabTrack.Application.Samples.DTOs;

namespace LabTrack.Application.Samples;

public interface ISampleService
{
    Task<IReadOnlyList<SampleDto>> GetAllAsync(
        CancellationToken cancellationToken = default);

    Task<SampleDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default);

    Task<SampleDto> CreateAsync(
        CreateSampleRequest request,
        CancellationToken cancellationToken = default);

    Task<bool> UpdateAsync(
        Guid id,
        UpdateSampleRequest request,
        CancellationToken cancellationToken = default);
}
