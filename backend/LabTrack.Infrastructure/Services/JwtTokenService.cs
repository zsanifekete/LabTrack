
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using LabTrack.Application.Authentication;
using LabTrack.Application.Authentication.DTOs;
using LabTrack.Infrastructure.Options;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace LabTrack.Infrastructure.Services;

public class JwtTokenService : IJwtTokenService
{
    private readonly JwtOptions options;

    public JwtTokenService(IOptions<JwtOptions> jwtOptions)
    {
        options = jwtOptions.Value;

        if (Encoding.UTF8.GetByteCount(options.SecretKey) < 32)
        {
            throw new InvalidOperationException(
                "The JWT secret key must contain at least 32 bytes.");
        }

        if (string.IsNullOrWhiteSpace(options.Issuer) ||
            string.IsNullOrWhiteSpace(options.Audience) ||
            options.ExpirationMinutes <= 0)
        {
            throw new InvalidOperationException(
                "The JWT configuration is invalid.");
        }
    }

    public WalletLoginResponseDto GenerateToken(
        string walletAddress,
        int role)
    {
        var normalizedAddress = walletAddress.ToLowerInvariant();
        var now = DateTime.UtcNow;
        var expiresAt = now.AddMinutes(options.ExpirationMinutes);

        var claims = new[]
        {
            new Claim(
                ClaimTypes.NameIdentifier,
                normalizedAddress),

            new Claim(
                ClaimTypes.Role,
                role.ToString()),

            new Claim(
                "wallet_address",
                normalizedAddress)
        };

        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(options.SecretKey));

        var credentials = new SigningCredentials(
            key,
            SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: options.Issuer,
            audience: options.Audience,
            claims: claims,
            notBefore: now,
            expires: expiresAt,
            signingCredentials: credentials);

        var accessToken = new JwtSecurityTokenHandler()
            .WriteToken(token);

        return new WalletLoginResponseDto
        {
            AccessToken = accessToken,
            ExpiresAtUtc = expiresAt,
            WalletAddress = normalizedAddress,
            Role = role
        };
    }
}
