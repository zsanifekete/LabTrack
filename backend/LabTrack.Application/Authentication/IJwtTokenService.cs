
using LabTrack.Application.Authentication.DTOs;

namespace LabTrack.Application.Authentication;

public interface IJwtTokenService
{
    WalletLoginResponseDto GenerateToken(
        string walletAddress,
        int role);
}
