using System.Security.Claims;

namespace CoreApi.Shared;

public static class Roles
{
    public const string Student = "student";
    public const string Admin = "admin";
}

public sealed record AuthUser(int UserId, string Username, string Role);

public static class ClaimsPrincipalExtensions
{
    public static AuthUser ToAuthUser(this ClaimsPrincipal principal)
    {
        var uidRaw = principal.FindFirst("uid")?.Value;
        var username = principal.FindFirst("sub")?.Value;
        var role = principal.FindFirst("role")?.Value;

        if (!int.TryParse(uidRaw, out var userId) || userId <= 0
            || string.IsNullOrWhiteSpace(username)
            || string.IsNullOrWhiteSpace(role))
        {
            throw new ApiException(StatusCodes.Status401Unauthorized, "Token không hợp lệ hoặc đã hết hạn.");
        }

        return new AuthUser(userId, username, role);
    }
}
