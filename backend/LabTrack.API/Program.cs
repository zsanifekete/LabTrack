
using System.Reflection;
using LabTrack.API.Middleware;
using LabTrack.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

// MVC controllerek regisztrálása.
builder.Services.AddControllers();

//CORS szabályok regisztrálása a frontend alkalmazás számára.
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

// Swagger szolgáltatások regisztrálása.
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);

    options.IncludeXmlComments(xmlPath);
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

app.UseHttpsRedirection();

app.UseCors("FrontendPolicy");

app.MapControllers();

app.MapControllers();

app.Run();
