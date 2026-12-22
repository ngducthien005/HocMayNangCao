using System.ComponentModel.DataAnnotations;

namespace CoreApi.Modules.Auth;

public sealed class LoginRequest
{
    [Required, MinLength(3), MaxLength(50)]
    public string Username { get; set; } = string.Empty;

    [Required, MinLength(4), MaxLength(128)]
    public string Password { get; set; } = string.Empty;
}

public sealed class RegisterUserRequest
{
    [Required, MinLength(3), MaxLength(50)]
    public string Username { get; set; } = string.Empty;

    [Required, MinLength(6), MaxLength(128)]
    public string Password { get; set; } = string.Empty;

    [RegularExpression("^(student|admin)$")]
    public string Role { get; set; } = "student";
}

public sealed class ChangePasswordRequest
{
    [Required, MinLength(4), MaxLength(128)]
    public string OldPassword { get; set; } = string.Empty;

    [Required, MinLength(6), MaxLength(128)]
    public string NewPassword { get; set; } = string.Empty;
}

public sealed record TokenResponse(
    string AccessToken,
    string TokenType,
    string Username,
    string Role);

public sealed record CurrentUserResponse(
    int UserId,
    string Username,
    string Role);

public sealed record CreatedUserResponse(
    int UserId,
    string Username,
    string Role);

public sealed record MessageResponse(string Message);
