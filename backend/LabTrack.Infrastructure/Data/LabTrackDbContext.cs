
using LabTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace LabTrack.Infrastructure.Data;

public class LabTrackDbContext(
    DbContextOptions<LabTrackDbContext> options)
    : DbContext(options)
{
    public DbSet<Sample> Samples => Set<Sample>();

    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Sample>(entity =>
        {
            entity.ToTable("Samples");

            entity.HasKey(sample => sample.Id);

            entity.Property(sample => sample.BlockchainSampleId)
                .IsRequired()
                .HasMaxLength(78);

            entity.Property(sample => sample.BlockchainDeploymentId)
                .HasMaxLength(66);

            entity.Property(sample => sample.BlockchainChainId)
                .HasMaxLength(78);

            entity.Property(sample => sample.BlockchainContractAddress)
                .HasMaxLength(42);

            entity.HasIndex(sample => new
                {
                    sample.BlockchainDeploymentId,
                    sample.BlockchainSampleId
                })
                .HasDatabaseName("IX_Samples_BlockchainDeploymentIdentity")
                .IsUnique();

            entity.Property(sample => sample.Name)
                .IsRequired()
                .HasMaxLength(200);

            entity.Property(sample => sample.Description)
                .HasMaxLength(2000);

            entity.Property(sample => sample.SampleType)
                .IsRequired()
                .HasMaxLength(100);

            entity.Property(sample => sample.CreatedAtUtc)
                .IsRequired();
        });

        modelBuilder.Entity<UserProfile>(entity =>
        {
            entity.ToTable("UserProfiles");

            entity.HasKey(user => user.Id);

            entity.Property(user => user.WalletAddress)
                .IsRequired()
                .HasMaxLength(42);

            entity.HasIndex(user => user.WalletAddress)
                .IsUnique();

            entity.Property(user => user.FullName)
                .IsRequired()
                .HasMaxLength(200);

            entity.Property(user => user.CreatedAtUtc)
                .IsRequired();
        });
    }
}
