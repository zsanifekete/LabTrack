
using System.Reflection;
using System.Security.Claims;
using System.Text;
using LabTrack.API.Middleware;
using LabTrack.Application.Authentication;
using LabTrack.Infrastructure;
using LabTrack.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

// MVC controllerek regisztrálása.
builder.Services.AddControllers();

// CORS szabályok regisztrálása a frontend számára.
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy
            .WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

// Infrastructure és adatbázis-szolgáltatások regisztrálása.
builder.Services.AddInfrastructure(builder.Configuration);

// Wallet authentication szolgáltatás.
builder.Services.AddScoped<
    IWalletAuthenticationService,
    WalletAuthenticationService>();

// Ideiglenes DI-ellenőrzés.
if (!builder.Services.Any(
        service => service.ServiceType == typeof(IWalletAuthenticationService)))
{
    throw new InvalidOperationException(
        "IWalletAuthenticationService is not registered.");
}

// JWT Bearer hitelesítés konfigurálása.
var jwtSection = builder.Configuration.GetSection("Jwt");

var secretKey = jwtSection["SecretKey"]
    ?? throw new InvalidOperationException(
        "JWT SecretKey is not configured.");

var issuer = jwtSection["Issuer"]
    ?? throw new InvalidOperationException(
        "JWT Issuer is not configured.");

var audience = jwtSection["Audience"]
    ?? throw new InvalidOperationException(
        "JWT Audience is not configured.");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = issuer,

            ValidateAudience = true,
            ValidAudience = audience,

            ValidateLifetime = true,

            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(secretKey)),

            RoleClaimType = ClaimTypes.Role,
            NameClaimType = ClaimTypes.NameIdentifier,

            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

// Jogosultságkezelés regisztrálása.
builder.Services.AddAuthorization();

// Swagger szolgáltatások regisztrálása.
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);

    options.IncludeXmlComments(xmlPath);

    // JWT Bearer hitelesítés megjelenítése Swaggerben.
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Add meg a JWT tokent. A Bearer előtagot a Swagger automatikusan hozzáadja."
    });

    options.AddSecurityRequirement(document =>
    new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] =
            new List<string>()
    });
});

// Alkalmazás létrehozása.
var app = builder.Build();

// Globális kivételkezelő middleware.
app.UseMiddleware<ExceptionHandlingMiddleware>();

// Swagger csak fejlesztői környezetben.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseCors("FrontendPolicy");

// Hitelesítés és jogosultságellenőrzés.
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
