
using LabTrack.Application.Authentication;
using LabTrack.Application.Authentication.DTOs;
using Microsoft.AspNetCore.Mvc;

namespace LabTrack.API.Controllers;

[ApiController]
[Route("api/auth")]
public class WalletAuthenticationController(
    IWalletAuthenticationService authenticationService)
    : ControllerBase
{
    /// <summary>
    /// Egyszer használatos wallet-hitelesítési kihívás létrehozása.
    /// </summary>
    [HttpPost("challenge")]
    [ProducesResponseType(typeof(WalletChallengeDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public ActionResult<WalletChallengeDto> CreateChallenge(
        [FromBody] WalletChallengeRequest request)
    {
        try
        {
            var challenge = authenticationService.CreateChallenge(
                request.WalletAddress);

            return Ok(challenge);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    /// <summary>
    /// Wallet-aláírás ellenőrzése és JWT-token kiállítása.
    /// </summary>
    [HttpPost("login")]
    [ProducesResponseType(typeof(WalletLoginResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<WalletLoginResponseDto>> Login(
        [FromBody] WalletLoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await authenticationService.AuthenticateAsync(
            request,
            cancellationToken);

        if (result is null)
        {
            return Unauthorized(new
            {
                message = "A wallet-hitelesítés sikertelen. Ellenőrizd az aláírást és az Admin jogosultságot."
            });
        }

        return Ok(result);
    }
}
