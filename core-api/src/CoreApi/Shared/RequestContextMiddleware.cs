using System.Diagnostics;
using System.Text.Json;

namespace CoreApi.Shared;

public sealed class RequestContextMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<RequestContextMiddleware> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
    };

    public RequestContextMiddleware(RequestDelegate next, ILogger<RequestContextMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var requestId = context.Request.Headers["X-Request-ID"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(requestId))
            requestId = Guid.NewGuid().ToString("N")[..12];

        context.Items["RequestId"] = requestId;
        context.Response.OnStarting(() =>
        {
            context.Response.Headers["X-Request-ID"] = requestId;
            return Task.CompletedTask;
        });

        var sw = Stopwatch.StartNew();
        try
        {
            context.Response.OnStarting(() =>
            {
                var elapsedMs = Math.Round(sw.Elapsed.TotalMilliseconds, 2);
                context.Response.Headers["X-Process-Time-Ms"] = elapsedMs.ToString(System.Globalization.CultureInfo.InvariantCulture);
                return Task.CompletedTask;
            });

            await _next(context);
            sw.Stop();
            _logger.LogInformation(
                "method={Method} path={Path} status={Status} duration_ms={DurationMs} request_id={RequestId}",
                context.Request.Method,
                context.Request.Path.Value,
                context.Response.StatusCode,
                Math.Round(sw.Elapsed.TotalMilliseconds, 2),
                requestId);
        }
        catch (ApiException ex)
        {
            sw.Stop();
            _logger.LogWarning(
                "method={Method} path={Path} status={Status} detail={Detail} request_id={RequestId}",
                context.Request.Method,
                context.Request.Path.Value,
                ex.StatusCode,
                ex.Message,
                requestId);

            if (context.Response.HasStarted) throw;
            context.Response.StatusCode = ex.StatusCode;
            context.Response.ContentType = "application/json; charset=utf-8";
            await context.Response.WriteAsync(
                JsonSerializer.Serialize(new
                {
                    detail = ex.Message,
                    status_code = ex.StatusCode,
                    request_id = requestId,
                }, JsonOptions));
        }
        catch (Exception ex)
        {
            sw.Stop();
            _logger.LogError(
                ex,
                "Unhandled error path={Path} request_id={RequestId}",
                context.Request.Path.Value,
                requestId);

            if (context.Response.HasStarted) throw;
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            context.Response.ContentType = "application/json; charset=utf-8";
            await context.Response.WriteAsync(
                JsonSerializer.Serialize(new
                {
                    detail = "Lỗi hệ thống nội bộ.",
                    status_code = 500,
                    request_id = requestId,
                }, JsonOptions));
        }
    }
}
