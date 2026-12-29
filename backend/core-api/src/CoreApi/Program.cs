using System.Globalization;
using System.Text.Json;
using System.Threading.RateLimiting;
using CoreApi.Modules.Auth;
using CoreApi.Modules.Curriculum;
using CoreApi.Modules.Portal;
using CoreApi.Shared;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Yarp.ReverseProxy.Configuration;

var builder = WebApplication.CreateBuilder(args);

var settings = AppSettings.FromConfiguration(builder.Configuration);
builder.Services.AddSingleton(settings);
builder.Services.AddSingleton<JwtTokenService>();

builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseNpgsql(DatabaseUrlParser.ToNpgsqlConnectionString(settings.DatabaseUrl));
});

builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<CurriculumService>();
builder.Services.AddScoped<PortalService>();

builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower;
        options.JsonSerializerOptions.DictionaryKeyPolicy = JsonNamingPolicy.SnakeCaseLower;
    });

builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.InvalidModelStateResponseFactory = context =>
    {
        var requestId = context.HttpContext.Items["RequestId"]?.ToString();
        var errors = context.ModelState
            .Where(kvp => kvp.Value?.Errors.Count > 0)
            .Select(kvp => new
            {
                field = kvp.Key,
                messages = kvp.Value!.Errors.Select(e => e.ErrorMessage).ToArray(),
            })
            .ToArray();

        return new ObjectResult(new
        {
            detail = "Dữ liệu đầu vào không hợp lệ.",
            errors,
            status_code = StatusCodes.Status422UnprocessableEntity,
            request_id = requestId,
        })
        {
            StatusCode = StatusCodes.Status422UnprocessableEntity,
        };
    };
});

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        var origins = settings.GetCorsOriginArray();
        if (origins.Length > 0)
        {
            policy.WithOrigins(origins)
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
        }
        else
        {
            policy.AllowAnyOrigin()
                .AllowAnyHeader()
                .AllowAnyMethod();
        }
    });
});

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = JwtTokenService.BuildValidationKey(settings.JwtSecretKey),
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
            NameClaimType = "sub",
            RoleClaimType = "role",
        };
        options.Events = new JwtBearerEvents
        {
            OnChallenge = async context =>
            {
                context.HandleResponse();
                var requestId = context.HttpContext.Items["RequestId"]?.ToString();
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.ContentType = "application/json; charset=utf-8";
                await context.Response.WriteAsync(JsonSerializer.Serialize(new
                {
                    detail = "Thiếu hoặc sai token xác thực.",
                    status_code = 401,
                    request_id = requestId,
                }));
            },
            OnForbidden = async context =>
            {
                var requestId = context.HttpContext.Items["RequestId"]?.ToString();
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json; charset=utf-8";
                await context.Response.WriteAsync(JsonSerializer.Serialize(new
                {
                    detail = "Bạn không có quyền truy cập chức năng này.",
                    status_code = 403,
                    request_id = requestId,
                }));
            },
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, token) =>
    {
        var requestId = context.HttpContext.Items["RequestId"]?.ToString();
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        context.HttpContext.Response.ContentType = "application/json; charset=utf-8";
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            context.HttpContext.Response.Headers.RetryAfter =
                ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
        }
        await context.HttpContext.Response.WriteAsync(
            JsonSerializer.Serialize(new
            {
                detail = "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi 1 phút rồi thử lại.",
                status_code = StatusCodes.Status429TooManyRequests,
                request_id = requestId,
            }),
            token);
    };

    options.AddPolicy("auth-login", httpContext =>
    {
        // shortcut: per-process in-memory IP window, switch to Redis distributed limiter if running multiple CoreApi replicas
        var clientIp = httpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: clientIp,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0,
                AutoReplenishment = true,
            });
    });
});

var proxyRoutes = new[]
{
    new RouteConfig
    {
        RouteId = "ai-rag-route",
        ClusterId = "ai-service",
        Match = new RouteMatch { Path = "/api/v1/rag/{**catch-all}" },
    },
    new RouteConfig
    {
        RouteId = "ai-knowledge-route",
        ClusterId = "ai-service",
        Match = new RouteMatch { Path = "/api/v1/knowledge/{**catch-all}" },
    },
    new RouteConfig
    {
        RouteId = "ai-roadmap-route",
        ClusterId = "ai-service",
        Match = new RouteMatch { Path = "/api/v1/roadmap/{**catch-all}" },
    },
};

var proxyClusters = new[]
{
    new ClusterConfig
    {
        ClusterId = "ai-service",
        Destinations = new Dictionary<string, DestinationConfig>
        {
            ["python-ai"] = new() { Address = settings.AiServiceUrl },
        },
        HttpRequest = new Yarp.ReverseProxy.Forwarder.ForwarderRequestConfig
        {
            ActivityTimeout = TimeSpan.FromSeconds(120),
        },
    },
};

builder.Services.AddReverseProxy().LoadFromMemory(proxyRoutes, proxyClusters);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

app.UseMiddleware<RequestContextMiddleware>();
app.UseCors();
app.UseRateLimiter();

if (app.Environment.IsDevelopment() ||
    string.Equals(Environment.GetEnvironmentVariable("ENABLE_SWAGGER"), "true", StringComparison.OrdinalIgnoreCase))
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "CoreApi (.NET 10) v1");
        options.RoutePrefix = "docs";
    });
}

app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new
{
    status = "ok",
    architecture = "hybrid-dotnet-core-python-ai",
    service = "core-api",
}));

app.MapControllers();
app.MapReverseProxy();

app.Run();

public partial class Program { }
