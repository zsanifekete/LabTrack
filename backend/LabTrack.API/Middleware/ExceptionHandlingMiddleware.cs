
using System.Text.Json;
using LabTrack.Application.Common.Exceptions;
using Microsoft.AspNetCore.Mvc;

namespace LabTrack.API.Middleware;

public class ExceptionHandlingMiddleware(
    RequestDelegate next,
    ILogger<ExceptionHandlingMiddleware> logger)
{
    private static readonly JsonSerializerOptions JsonOptions =
        new(JsonSerializerDefaults.Web);

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (DuplicateBlockchainSampleIdException exception)
        {
            logger.LogWarning(
                exception,
                "Duplicate blockchain sample ID: {BlockchainSampleId}",
                exception.BlockchainSampleId);

            var problemDetails = new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Duplicate blockchain sample ID",
                Detail = exception.Message,
                Instance = context.Request.Path
            };

            await WriteProblemDetailsAsync(
                context,
                problemDetails,
                StatusCodes.Status409Conflict);
        }
        catch (Exception exception)
        {
            logger.LogError(
                exception,
                "An unexpected error occurred.");

            var problemDetails = new ProblemDetails
            {
                Status = StatusCodes.Status500InternalServerError,
                Title = "An unexpected error occurred.",
                Detail = "An unexpected server error occurred.",
                Instance = context.Request.Path
            };

            await WriteProblemDetailsAsync(
                context,
                problemDetails,
                StatusCodes.Status500InternalServerError);
        }
    }

    private static async Task WriteProblemDetailsAsync(
        HttpContext context,
        ProblemDetails problemDetails,
        int statusCode)
    {
        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/problem+json";

        var json = JsonSerializer.Serialize(
            problemDetails,
            JsonOptions);

        await context.Response.WriteAsync(json);
    }
}
