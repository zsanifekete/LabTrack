
using System.Text.Json;
using LabTrack.API.Middleware;
using LabTrack.Application.Common.Exceptions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;

namespace LabTrack.Tests.API.Middleware;

public class ExceptionHandlingMiddlewareTests
{
    [Fact]
    public async Task InvokeAsync_WithDuplicateSampleId_Returns409Conflict()
    {
        // Arrange
        RequestDelegate next = _ =>
            throw new DuplicateBlockchainSampleIdException("100");

        var middleware = new ExceptionHandlingMiddleware(
            next,
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        var context = new DefaultHttpContext();
        context.Request.Path = "/api/Samples";
        context.Response.Body = new MemoryStream();

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal(
            StatusCodes.Status409Conflict,
            context.Response.StatusCode);

        Assert.Equal(
            "application/problem+json",
            context.Response.ContentType);

        context.Response.Body.Position = 0;

        using var reader = new StreamReader(context.Response.Body);
        var responseBody = await reader.ReadToEndAsync();

        using var document = JsonDocument.Parse(responseBody);
        Assert.Equal(
            "A sample with blockchain ID '100' already exists.",
            document.RootElement.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task InvokeAsync_WithUnexpectedException_Returns500()
    {
        // Arrange
        RequestDelegate next = _ =>
            throw new InvalidOperationException("Internal test error");

        var middleware = new ExceptionHandlingMiddleware(
            next,
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        var context = new DefaultHttpContext();
        context.Request.Path = "/api/Samples";
        context.Response.Body = new MemoryStream();

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal(
            StatusCodes.Status500InternalServerError,
            context.Response.StatusCode);

        context.Response.Body.Position = 0;

        using var reader = new StreamReader(context.Response.Body);
        var responseBody = await reader.ReadToEndAsync();

        Assert.Contains(
            "An unexpected server error occurred.",
            responseBody);

        Assert.DoesNotContain("Internal test error", responseBody);
    }
}
