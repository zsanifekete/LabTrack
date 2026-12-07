
using LabTrack.Application.Authentication;
using LabTrack.Application.Samples;
using LabTrack.Application.UserProfiles;
using LabTrack.Infrastructure.Data;
using LabTrack.Infrastructure.Options;
using LabTrack.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LabTrack.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddDbContext<LabTrackDbContext>(options =>
            options.UseNpgsql(
                configuration.GetConnectionString("DefaultConnection")));

        services.Configure<BlockchainOptions>(
            configuration.GetSection(BlockchainOptions.SectionName));

        services.Configure<JwtOptions>(
            configuration.GetSection(JwtOptions.SectionName));

        services.AddScoped<ISampleService, SampleService>();
        services.AddScoped<IUserProfileService, UserProfileService>();
        services.AddScoped<IBlockchainRoleService, BlockchainRoleService>();
        services.AddScoped<IJwtTokenService, JwtTokenService>();

        services.AddSingleton<
            IWalletChallengeService,
            WalletChallengeService>();

        services.AddScoped<
            IWalletAuthenticationService,
            WalletAuthenticationService>();
            
        services.AddScoped<
            IWalletSignatureVerifier,
            WalletSignatureVerifier>();

        return services;
    }
}
