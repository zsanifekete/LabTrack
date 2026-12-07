
using LabTrack.Application.Samples.DTOs;
using LabTrack.Infrastructure.Data;
using LabTrack.Infrastructure.Services;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using LabTrack.Application.Common.Exceptions;

namespace LabTrack.Tests.Infrastructure.Services;

public class SampleServiceTests
{
    private static async Task<(SqliteConnection Connection, LabTrackDbContext Context)>
        CreateDatabaseAsync()
    {
        var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<LabTrackDbContext>()
            .UseSqlite(connection)
            .Options;

        var context = new LabTrackDbContext(options);

        await context.Database.EnsureCreatedAsync();

        return (connection, context);
    }

    [Fact]
    public async Task CreateAsync_WithValidData_SavesSampleToDatabase()
    {
        // Arrange
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);

            var request = new CreateSampleRequest
            {
                BlockchainSampleId = "1",
                BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                BlockchainChainId = "31337",
                BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                Name = "Test sample",
                SampleType = "Blood",
                Description = "Test description"
            };

            // Act
            var result = await service.CreateAsync(request);

            // Assert
            var savedSample = await context.Samples
                .FirstOrDefaultAsync(sample => sample.Id == result.Id);

            Assert.NotNull(savedSample);
            Assert.Equal("1", result.BlockchainSampleId);
            Assert.Equal("Test sample", result.Name);
            Assert.Equal("Blood", result.SampleType);
            Assert.Equal("Test description", result.Description);
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }

    [Fact]
    public async Task GetAllAsync_WithExistingSamples_ReturnsAllSamples()
    {
        // Arrange
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);

            await service.CreateAsync(new CreateSampleRequest
            {
                BlockchainSampleId = "1",
                BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                BlockchainChainId = "31337",
                BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                Name = "First sample",
                SampleType = "Blood"
            });

            await service.CreateAsync(new CreateSampleRequest
            {
                BlockchainSampleId = "2",
                BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                BlockchainChainId = "31337",
                BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                Name = "Second sample",
                SampleType = "Urine"
            });

            // Act
            var result = await service.GetAllAsync();

            // Assert
            Assert.Equal(2, result.Count);
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }

    [Fact]
    public async Task GetByIdAsync_WithExistingId_ReturnsSample()
    {
        // Arrange
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);

            var createdSample = await service.CreateAsync(
                new CreateSampleRequest
                {
                    BlockchainSampleId = "1",
                    BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                    BlockchainChainId = "31337",
                    BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                    Name = "Test sample",
                    SampleType = "Blood"
                });

            // Act
            var result = await service.GetByIdAsync(createdSample.Id);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(createdSample.Id, result.Id);
            Assert.Equal("Test sample", result.Name);
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }

    [Fact]
    public async Task GetByIdAsync_WithNonExistingId_ReturnsNull()
    {
        // Arrange
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);

            // Act
            var result = await service.GetByIdAsync(Guid.NewGuid());

            // Assert
            Assert.Null(result);
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }

    [Fact]
    public async Task UpdateAsync_WithExistingId_UpdatesSample()
    {
        // Arrange
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);

            var createdSample = await service.CreateAsync(
                new CreateSampleRequest
                {
                    BlockchainSampleId = "1",
                    BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                    BlockchainChainId = "31337",
                    BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                    Name = "Old name",
                    SampleType = "Blood"
                });

            var request = new UpdateSampleRequest
            {
                Name = "New name",
                SampleType = "Urine",
                Description = "Updated description"
            };

            // Act
            var result = await service.UpdateAsync(createdSample.Id, request);

            // Assert
            var updatedSample = await context.Samples
                .FirstOrDefaultAsync(sample => sample.Id == createdSample.Id);

            Assert.True(result);
            Assert.NotNull(updatedSample);
            Assert.Equal("New name", updatedSample.Name);
            Assert.Equal("Urine", updatedSample.SampleType);
            Assert.Equal("Updated description", updatedSample.Description);
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }

    [Fact]
    public async Task UpdateAsync_WithNonExistingId_ReturnsFalse()
    {
        // Arrange
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);

            var request = new UpdateSampleRequest
            {
                Name = "New name",
                SampleType = "Blood"
            };

            // Act
            var result = await service.UpdateAsync(Guid.NewGuid(), request);

            // Assert
            Assert.False(result);
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }


    [Fact]
    public async Task CreateAsync_WithDuplicateBlockchainSampleId_ThrowsException()
    {
        // Arrange
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);

            var firstRequest = new CreateSampleRequest
            {
                BlockchainSampleId = "1",
                BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                BlockchainChainId = "31337",
                BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                Name = "First sample",
                SampleType = "Blood"
            };

            var duplicateRequest = new CreateSampleRequest
            {
                BlockchainSampleId = "1",
                BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                BlockchainChainId = "31337",
                BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                Name = "Second sample",
                SampleType = "Urine"
            };

            await service.CreateAsync(firstRequest);

            // Act
            var exception = await Assert.ThrowsAsync<DuplicateBlockchainSampleIdException>(
                () => service.CreateAsync(duplicateRequest));

            // Assert
            Assert.Equal("1", exception.BlockchainSampleId);

            var samples = await context.Samples.ToListAsync();
            Assert.Single(samples);
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }

    [Fact]
    public async Task CreateAsync_WithSameDeploymentAndData_IsIdempotent()
    {
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);
            var request = new CreateSampleRequest
            {
                BlockchainSampleId = "3",
                BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                BlockchainChainId = "31337",
                BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                Name = "Registered sample",
                SampleType = "Blood",
                Description = "Details"
            };

            var first = await service.CreateAsync(request);
            var retry = await service.CreateAsync(request);

            Assert.Equal(first.Id, retry.Id);
            Assert.Single(await context.Samples.ToListAsync());
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }

    [Fact]
    public async Task CreateAsync_WithSameIdFromDifferentDeployments_SavesBothSamples()
    {
        var (connection, context) = await CreateDatabaseAsync();

        try
        {
            var service = new SampleService(context);

            var first = await service.CreateAsync(new CreateSampleRequest
            {
                BlockchainSampleId = "3",
                BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
                BlockchainChainId = "31337",
                BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                Name = "First deployment sample",
                SampleType = "Blood"
            });

            var second = await service.CreateAsync(new CreateSampleRequest
            {
                BlockchainSampleId = "3",
                BlockchainDeploymentId = "0x2222222222222222222222222222222222222222222222222222222222222222",
                BlockchainChainId = "31337",
                BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
                Name = "Second deployment sample",
                SampleType = "Urine"
            });

            Assert.NotEqual(first.Id, second.Id);
            Assert.Equal(2, await context.Samples.CountAsync());
        }
        finally
        {
            await context.DisposeAsync();
            await connection.DisposeAsync();
        }
    }

}
