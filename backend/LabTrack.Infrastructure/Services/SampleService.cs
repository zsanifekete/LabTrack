
using System.Globalization;
using System.Numerics;

using LabTrack.Application.Samples;
using LabTrack.Application.Samples.DTOs;
using LabTrack.Application.Common.Exceptions;
using LabTrack.Domain.Entities;
using LabTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace LabTrack.Infrastructure.Services;

public class SampleService(LabTrackDbContext context) : ISampleService
{
    private const string DeploymentIdentityIndexName =
        "IX_Samples_BlockchainDeploymentIdentity";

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
                BlockchainDeploymentId = sample.BlockchainDeploymentId,
                BlockchainChainId = sample.BlockchainChainId,
                BlockchainContractAddress = sample.BlockchainContractAddress,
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
                BlockchainDeploymentId = sample.BlockchainDeploymentId,
                BlockchainChainId = sample.BlockchainChainId,
                BlockchainContractAddress = sample.BlockchainContractAddress,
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
        if (!BigInteger.TryParse(
                request.BlockchainChainId,
                NumberStyles.None,
                CultureInfo.InvariantCulture,
                out var parsedChainId))
        {
            throw new ArgumentException("Blockchain chain ID must contain only digits.");
        }

        var blockchainChainId =
            parsedChainId.ToString(CultureInfo.InvariantCulture);
        var blockchainDeploymentId =
            request.BlockchainDeploymentId.ToLowerInvariant();
        var blockchainContractAddress =
            request.BlockchainContractAddress.ToLowerInvariant();

        var existingSample = await context.Samples
            .FirstOrDefaultAsync(
                sample =>
                    sample.BlockchainDeploymentId == blockchainDeploymentId &&
                    sample.BlockchainSampleId == request.BlockchainSampleId,
                cancellationToken);

        if (existingSample is not null)
        {
            if (
                existingSample.Name == request.Name &&
                existingSample.Description == request.Description &&
                existingSample.SampleType == request.SampleType)
            {
                return new SampleDto
                {
                    Id = existingSample.Id,
                    BlockchainSampleId = existingSample.BlockchainSampleId,
                    BlockchainDeploymentId =
                        existingSample.BlockchainDeploymentId,
                    BlockchainChainId = existingSample.BlockchainChainId,
                    BlockchainContractAddress =
                        existingSample.BlockchainContractAddress,
                    Name = existingSample.Name,
                    Description = existingSample.Description,
                    SampleType = existingSample.SampleType,
                    CreatedAtUtc = existingSample.CreatedAtUtc
                };
            }

            throw new DuplicateBlockchainSampleIdException(
                request.BlockchainSampleId);
        }

        var sample = new Sample(
            request.BlockchainSampleId,
            blockchainDeploymentId,
            blockchainChainId,
            blockchainContractAddress,
            request.Name,
            request.SampleType,
            request.Description);

        context.Samples.Add(sample);

        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (
            exception.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation,
                ConstraintName: DeploymentIdentityIndexName
            })
        {
            throw new DuplicateBlockchainSampleIdException(
                request.BlockchainSampleId);
        }

        return new SampleDto
        {
            Id = sample.Id,
            BlockchainSampleId = sample.BlockchainSampleId,
            BlockchainDeploymentId = sample.BlockchainDeploymentId,
            BlockchainChainId = sample.BlockchainChainId,
            BlockchainContractAddress = sample.BlockchainContractAddress,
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
