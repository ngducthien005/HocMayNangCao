namespace CoreApi.Shared;

public sealed class AppSettings
{
    public string DatabaseUrl { get; init; } =
        "postgresql+psycopg://postgres:postgres@localhost:5432/student_portal_ai";
    public string JwtSecretKey { get; init; } = "change-this-secret-in-production-da-hmnc";
    public int AccessTokenExpireMinutes { get; init; } = 120;
    public string CorsOrigins { get; init; } = "http://localhost:3000";
    public string AiServiceUrl { get; init; } = "http://localhost:8001";

    public static AppSettings FromConfiguration(IConfiguration config)
    {
        var dbUrl = Environment.GetEnvironmentVariable("DATABASE_URL")
            ?? config["Database:Url"]
            ?? "postgresql+psycopg://postgres:postgres@localhost:5432/student_portal_ai";
        var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET_KEY")
            ?? config["Jwt:SecretKey"]
            ?? "change-this-secret-in-production-da-hmnc";
        var expireRaw = Environment.GetEnvironmentVariable("ACCESS_TOKEN_EXPIRE_MINUTES")
            ?? config["Jwt:AccessTokenExpireMinutes"];
        var expireMinutes = int.TryParse(expireRaw, out var parsed) && parsed > 0 ? parsed : 120;
        var cors = Environment.GetEnvironmentVariable("CORS_ORIGINS")
            ?? config["Cors:Origins"]
            ?? "http://localhost:3000";
        var aiUrl = Environment.GetEnvironmentVariable("AI_SERVICE_URL")
            ?? config["AiService:Url"]
            ?? "http://localhost:8001";

        return new AppSettings
        {
            DatabaseUrl = dbUrl,
            JwtSecretKey = jwtSecret,
            AccessTokenExpireMinutes = expireMinutes,
            CorsOrigins = cors,
            AiServiceUrl = aiUrl.TrimEnd('/'),
        };
    }

    public string[] GetCorsOriginArray() =>
        CorsOrigins
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
}

public static class DatabaseUrlParser
{
    /// <summary>
    /// Chuyển đổi URI postgresql+psycopg:// hoặc postgresql:// sang connection string Npgsql.
    /// </summary>
    public static string ToNpgsqlConnectionString(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new ArgumentException("DATABASE_URL không được rỗng.", nameof(value));

        var trimmed = value.Trim();
        if (!trimmed.Contains("://", StringComparison.Ordinal))
            return trimmed;

        var normalized = trimmed
            .Replace("postgresql+psycopg://", "postgresql://", StringComparison.OrdinalIgnoreCase)
            .Replace("postgresql+asyncpg://", "postgresql://", StringComparison.OrdinalIgnoreCase)
            .Replace("postgres://", "postgresql://", StringComparison.OrdinalIgnoreCase);

        var uri = new Uri(normalized);
        var host = uri.Host;
        var port = uri.Port > 0 ? uri.Port : 5432;
        var database = uri.AbsolutePath.TrimStart('/');
        if (string.IsNullOrWhiteSpace(database))
            database = "student_portal_ai";

        var userInfo = uri.UserInfo.Split(':', 2);
        var username = Uri.UnescapeDataString(userInfo[0]);
        var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty;

        var parts = new List<string>
        {
            $"Host={host}",
            $"Port={port}",
            $"Database={database}",
            $"Username={username}",
        };
        if (!string.IsNullOrEmpty(password))
            parts.Add($"Password={password}");

        if (!string.IsNullOrEmpty(uri.Query))
        {
            var query = uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries);
            foreach (var item in query)
            {
                var kv = item.Split('=', 2);
                if (kv.Length == 2 && kv[0].Equals("sslmode", StringComparison.OrdinalIgnoreCase))
                {
                    parts.Add($"SSL Mode={Uri.UnescapeDataString(kv[1])}");
                }
            }
        }

        return string.Join(';', parts);
    }
}
