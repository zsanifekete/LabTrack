
using LabTrack.Domain.Entities;

namespace LabTrack.Tests.Domain.Entities;

public class SampleTests
{
    [Fact]
    public void Constructor_WithValidData_CreatesSample()
    {
        // Arrange
        var sample = new Sample(
            "1",
            "Test sample",
            "Blood",
            "Test description");

        // Assert
        Assert.NotEqual(Guid.Empty, sample.Id);
        Assert.Equal("1", sample.BlockchainSampleId);
        Assert.Equal("Test sample", sample.Name);
        Assert.Equal("Blood", sample.SampleType);
        Assert.Equal("Test description", sample.Description);
        Assert.True(sample.CreatedAtUtc > DateTime.MinValue);
    }

    [Theory]
    [InlineData("", "Test sample", "Blood")]
    [InlineData("1", "", "Blood")]
    [InlineData("1", "Test sample", "")]
    public void Constructor_WithMissingRequiredData_ThrowsArgumentException(
        string blockchainSampleId,
        string name,
        string sampleType)
    {
        Assert.Throws<ArgumentException>(() =>
            new Sample(blockchainSampleId, name, sampleType));
    }

    [Fact]
    public void UpdateDetails_WithValidData_UpdatesEditableProperties()
    {
        // Arrange
        var sample = new Sample(
            "1",
            "Old name",
            "Blood",
            "Old description");

        // Act
        sample.UpdateDetails(
            "New name",
            "Urine",
            "New description");

        // Assert
        Assert.Equal("New name", sample.Name);
        Assert.Equal("Urine", sample.SampleType);
        Assert.Equal("New description", sample.Description);

        // A blockchain azonosító nem módosulhat.
        Assert.Equal("1", sample.BlockchainSampleId);
    }

    [Theory]
    [InlineData("", "Blood")]
    [InlineData("Valid name", "")]
    public void UpdateDetails_WithMissingRequiredData_ThrowsArgumentException(
        string name,
        string sampleType)
    {
        // Arrange
        var sample = new Sample("1", "Original name", "Blood");

        // Act & Assert
        Assert.Throws<ArgumentException>(() =>
            sample.UpdateDetails(name, sampleType, null));
    }
}
