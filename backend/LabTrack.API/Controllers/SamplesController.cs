
using LabTrack.Application.Samples;
using LabTrack.Application.Samples.DTOs;
using Microsoft.AspNetCore.Mvc;

namespace LabTrack.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SamplesController(ISampleService sampleService) : ControllerBase
{
    /// <summary>
    /// Az összes regisztrált minta lekérdezése.
    /// </summary>
    /// <returns>A minták listája.</returns>
    /// <response code="200">A minták sikeres lekérdezése.</response>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<SampleDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<SampleDto>>> GetAll(
        CancellationToken cancellationToken)
    {
        var samples = await sampleService.GetAllAsync(cancellationToken);

        return Ok(samples);
    }

    /// <summary>
    /// Egy adott minta lekérdezése az adatbázis-azonosítója alapján.
    /// </summary>
    /// <param name="id">A minta egyedi GUID azonosítója.</param>
    /// <returns>A keresett minta adatai.</returns>
    /// <response code="200">A minta sikeres lekérdezése.</response>
    /// <response code="404">A megadott azonosítóval nem található minta.</response>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(SampleDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SampleDto>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var sample = await sampleService.GetByIdAsync(id, cancellationToken);

        if (sample is null)
            return NotFound();

        return Ok(sample);
    }

    /// <summary>
    /// Új minta létrehozása az adatbázisban.
    /// </summary>
    /// <param name="request">Az új minta adatai.</param>
    /// <returns>A létrehozott minta adatai.</returns>
    /// <response code="201">A minta sikeresen létrejött.</response>
    /// <response code="400">A megadott adatok érvénytelenek.</response>
    /// <response code="409">A blockchain-azonosító már létezik ezen a szerződéstelepítésen.</response>
    [HttpPost]
    [ProducesResponseType(typeof(SampleDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<SampleDto>> Create(
        [FromBody] CreateSampleRequest request,
        CancellationToken cancellationToken)
    {
        var sample = await sampleService.CreateAsync(request, cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = sample.Id },
            sample);
    }

    /// <summary>
    /// Egy meglévő minta leíró adatainak módosítása.
    /// A blockchain-azonosító nem módosítható.
    /// </summary>
    /// <param name="id">A módosítandó minta GUID azonosítója.</param>
    /// <param name="request">A minta új adatai.</param>
    /// <response code="204">A módosítás sikeresen megtörtént.</response>
    /// <response code="400">A megadott adatok érvénytelenek.</response>
    /// <response code="404">A megadott azonosítóval nem található minta.</response>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateSampleRequest request,
        CancellationToken cancellationToken)
    {
        var updated = await sampleService.UpdateAsync(
            id,
            request,
            cancellationToken);

        if (!updated)
            return NotFound();

        return NoContent();
    }
}
