
using LabTrack.API.Controllers;
using LabTrack.Application.Samples;
using LabTrack.Application.Samples.DTOs;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace LabTrack.Tests.API.Controllers;

public class SamplesControllerTests
{
    private readonly Mock<ISampleService> _sampleServiceMock;
    private readonly SamplesController _controller;

    public SamplesControllerTests()
    {
        _sampleServiceMock = new Mock<ISampleService>();
        _controller = new SamplesController(_sampleServiceMock.Object);
    }

    [Fact]
    public async Task GetAll_ReturnsOkWithSamples()
    {
        // Arrange
        IReadOnlyList<SampleDto> samples = new List<SampleDto>
        {
            new()
            {
                Id = Guid.NewGuid(),
                BlockchainSampleId = "1",
                Name = "First sample",
                SampleType = "Blood"
            },
            new()
            {
                Id = Guid.NewGuid(),
                BlockchainSampleId = "2",
                Name = "Second sample",
                SampleType = "Urine"
            }
        };

        _sampleServiceMock
            .Setup(service => service.GetAllAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(samples);

        // Act
        var result = await _controller.GetAll(CancellationToken.None);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedSamples = Assert.IsAssignableFrom<IReadOnlyList<SampleDto>>(
            okResult.Value);

        Assert.Equal(2, returnedSamples.Count);
    }

    [Fact]
    public async Task GetById_WithExistingId_ReturnsOkWithSample()
    {
        // Arrange
        var id = Guid.NewGuid();

        var sample = new SampleDto
        {
            Id = id,
            BlockchainSampleId = "1",
            Name = "Test sample",
            SampleType = "Blood"
        };

        _sampleServiceMock
            .Setup(service => service.GetByIdAsync(
                id,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(sample);

        // Act
        var result = await _controller.GetById(id, CancellationToken.None);

        // Assert
        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var returnedSample = Assert.IsType<SampleDto>(okResult.Value);

        Assert.Equal(id, returnedSample.Id);
        Assert.Equal("Test sample", returnedSample.Name);
    }

    [Fact]
    public async Task GetById_WithNonExistingId_ReturnsNotFound()
    {
        // Arrange
        var id = Guid.NewGuid();

        _sampleServiceMock
            .Setup(service => service.GetByIdAsync(
                id,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((SampleDto?)null);

        // Act
        var result = await _controller.GetById(id, CancellationToken.None);

        // Assert
        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Fact]
    public async Task Create_WithValidRequest_ReturnsCreatedAtAction()
    {
        // Arrange
        var sample = new SampleDto
        {
            Id = Guid.NewGuid(),
            BlockchainSampleId = "1",
            Name = "Test sample",
            SampleType = "Blood"
        };

        var request = new CreateSampleRequest
        {
            BlockchainSampleId = "1",
            BlockchainDeploymentId = "0x1111111111111111111111111111111111111111111111111111111111111111",
            BlockchainChainId = "31337",
            BlockchainContractAddress = "0x0000000000000000000000000000000000000001",
            Name = "Test sample",
            SampleType = "Blood"
        };

        _sampleServiceMock
            .Setup(service => service.CreateAsync(
                request,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(sample);

        // Act
        var result = await _controller.Create(request, CancellationToken.None);

        // Assert
        var createdResult = Assert.IsType<CreatedAtActionResult>(result.Result);

        Assert.Equal(nameof(SamplesController.GetById), createdResult.ActionName);
        Assert.Equal(sample, createdResult.Value);
    }

    [Fact]
    public async Task Update_WithExistingId_ReturnsNoContent()
    {
        // Arrange
        var id = Guid.NewGuid();

        var request = new UpdateSampleRequest
        {
            Name = "Updated sample",
            SampleType = "Urine",
            Description = "Updated description"
        };

        _sampleServiceMock
            .Setup(service => service.UpdateAsync(
                id,
                request,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        // Act
        var result = await _controller.Update(id, request, CancellationToken.None);

        // Assert
        Assert.IsType<NoContentResult>(result);
    }

    [Fact]
    public async Task Update_WithNonExistingId_ReturnsNotFound()
    {
        // Arrange
        var id = Guid.NewGuid();

        var request = new UpdateSampleRequest
        {
            Name = "Updated sample",
            SampleType = "Urine"
        };

        _sampleServiceMock
            .Setup(service => service.UpdateAsync(
                id,
                request,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        // Act
        var result = await _controller.Update(id, request, CancellationToken.None);

        // Assert
        Assert.IsType<NotFoundResult>(result);
    }
}
