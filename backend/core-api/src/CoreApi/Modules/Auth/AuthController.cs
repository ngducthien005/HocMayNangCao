using CoreApi.Shared;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CoreApi.Modules.Auth;

[ApiController]
[Route("api/v1/auth")]
public sealed class AuthController : ControllerBase
{
    private readonly AuthService _service;

    public AuthController(AuthService service)
    {
        _service = service;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("auth-login")]
    public async Task<ActionResult<TokenResponse>> Login([FromBody] LoginRequest payload, CancellationToken ct)
    {
        var result = await _service.LoginAsync(payload, ct);
        return Ok(result);
    }

    [HttpGet("me")]
    [Authorize]
    public ActionResult<CurrentUserResponse> Me()
    {
        var user = User.ToAuthUser();
        return Ok(new CurrentUserResponse(user.UserId, user.Username, user.Role));
    }

    [HttpPost("users")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CreatedUserResponse>> CreateUser([FromBody] RegisterUserRequest payload, CancellationToken ct)
    {
        var result = await _service.CreateUserAsync(payload, ct);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpPost("change-password")]
    [Authorize]
    public async Task<ActionResult<MessageResponse>> ChangePassword([FromBody] ChangePasswordRequest payload, CancellationToken ct)
    {
        var user = User.ToAuthUser();
        var result = await _service.ChangePasswordAsync(user.UserId, payload, ct);
        return Ok(result);
    }
}
