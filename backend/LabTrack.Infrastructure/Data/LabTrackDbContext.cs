
using LabTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace LabTrack.Infrastructure.Data;

public class LabTrackDbContext(
    DbContextOptions<LabTrackDbContext> options)
    : DbContext(options)
{
    public DbSet<Sample> Samples => Set<Sample>();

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

            entity.HasIndex(sample => sample.BlockchainSampleId)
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
    }
}
