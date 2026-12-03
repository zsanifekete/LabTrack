
using LabTrack.Application.Samples;
using LabTrack.Application.Samples.DTOs;
using LabTrack.Domain.Entities;
using LabTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using LabTrack.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace LabTrack.Infrastructure.Services;

public class SampleService(LabTrackDbContext context) : ISampleService
{
    public async Task<IReadOnlyList<SampleDto>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        return await context.Samples
            .AsNoTracking()
            .OrderByDescending(sample => sample.CreatedAtUtc)
            .Select(sample => new SampleDto
            {
                Id = sample.Id,
                BlockchainSampleId = sample.BlockchainSampleId,
                Name = sample.Name,
                Description = sample.Description,
                SampleType = sample.SampleType,
                CreatedAtUtc = sample.CreatedAtUtc
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<SampleDto?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        return await context.Samples
            .AsNoTracking()
            .Where(sample => sample.Id == id)
            .Select(sample => new SampleDto
            {
                Id = sample.Id,
                BlockchainSampleId = sample.BlockchainSampleId,
                Name = sample.Name,
                Description = sample.Description,
                SampleType = sample.SampleType,
                CreatedAtUtc = sample.CreatedAtUtc
            })
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<SampleDto> CreateAsync(
        CreateSampleRequest request,
        CancellationToken cancellationToken = default)
    {
        var existingSample = await context.Samples
            .AnyAsync(
                sample => sample.BlockchainSampleId == request.BlockchainSampleId,
                cancellationToken);

        if (existingSample)
        {
            throw new DuplicateBlockchainSampleIdException(
                request.BlockchainSampleId);
        }

        var sample = new Sample(
            request.BlockchainSampleId,
            request.Name,
            request.SampleType,
            request.Description);

        context.Samples.Add(sample);

        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            throw new DuplicateBlockchainSampleIdException(
                request.BlockchainSampleId);
        }

        return new SampleDto
        {
            Id = sample.Id,
            BlockchainSampleId = sample.BlockchainSampleId,
            Name = sample.Name,
            Description = sample.Description,
            SampleType = sample.SampleType,
            CreatedAtUtc = sample.CreatedAtUtc
        };
    }


    public async Task<bool> UpdateAsync(
        Guid id,
        UpdateSampleRequest request,
        CancellationToken cancellationToken = default)
    {
        var sample = await context.Samples
            .FirstOrDefaultAsync(
                sample => sample.Id == id,
                cancellationToken);

        if (sample is null)
            return false;

        sample.UpdateDetails(
            request.Name,
            request.SampleType,
            request.Description);

        await context.SaveChangesAsync(cancellationToken);

        return true;
    }
}
