
using LabTrack.Application.Common.Exceptions;
using LabTrack.Application.UserProfiles;
using LabTrack.Application.UserProfiles.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LabTrack.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UserProfilesController(
    IUserProfileService userProfileService)
    : ControllerBase
{
    // A profilok lekérdezése minden felhasználó számára elérhető.
    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(IReadOnlyList<UserProfileDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserProfileDto>>> GetAll(
        CancellationToken cancellationToken)
    {
        var profiles = await userProfileService.GetAllAsync(
            cancellationToken);

        return Ok(profiles);
    }

    [HttpGet("{walletAddress}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(UserProfileDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserProfileDto>> GetByWalletAddress(
        string walletAddress,
        CancellationToken cancellationToken)
    {
        try
        {
            var profile = await userProfileService.GetByWalletAddressAsync(
                walletAddress,
                cancellationToken);

            if (profile is null)
                return NotFound();

            return Ok(profile);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    // Új profil létrehozása kizárólag Admin számára.
    [HttpPost]
    [Authorize(Roles = "1")]
    [ProducesResponseType(typeof(UserProfileDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserProfileDto>> Create(
        [FromBody] CreateUserProfileRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var profile = await userProfileService.CreateAsync(
                request,
                cancellationToken);

            return CreatedAtAction(
                nameof(GetByWalletAddress),
                new { walletAddress = profile.WalletAddress },
                profile);
        }
        catch (DuplicateWalletAddressException exception)
        {
            return Conflict(new { message = exception.Message });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    // Profil módosítása kizárólag Admin számára.
    [HttpPut("{walletAddress}")]
    [Authorize(Roles = "1")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        string walletAddress,
        [FromBody] UpdateUserProfileRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var updated = await userProfileService.UpdateAsync(
                walletAddress,
                request,
                cancellationToken);

            if (!updated)
                return NotFound();

            return NoContent();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }
}
