using CoreApi.Shared;
using Microsoft.EntityFrameworkCore;

namespace CoreApi.Modules.Auth;

public sealed class AuthService
{
    private readonly AppDbContext _db;
    private readonly JwtTokenService _jwt;

    public AuthService(AppDbContext db, JwtTokenService jwt)
    {
        _db = db;
        _jwt = jwt;
    }

    public async Task<TokenResponse> LoginAsync(LoginRequest payload, CancellationToken ct = default)
    {
        var username = payload.Username.Trim();
        var user = await _db.Users.FirstOrDefaultAsync(x => x.Username == username, ct);
        if (user is null || !user.IsActive || !PasswordHasher.Verify(payload.Password, user.PasswordHash))
        {
            throw new ApiException(StatusCodes.Status401Unauthorized, "Sai mã sinh viên hoặc mật khẩu.");
        }

        var token = _jwt.CreateAccessToken(user.Username, user.Role, user.Id);
        return new TokenResponse(token, "bearer", user.Username, user.Role);
    }

    public async Task<CreatedUserResponse> CreateUserAsync(RegisterUserRequest payload, CancellationToken ct = default)
    {
        var username = payload.Username.Trim();
        var exists = await _db.Users.AnyAsync(x => x.Username == username, ct);
        if (exists)
        {
            throw new ApiException(StatusCodes.Status409Conflict, "Tài khoản đã tồn tại.");
        }

        var user = new User
        {
            Username = username,
            PasswordHash = PasswordHasher.Hash(payload.Password),
            Role = payload.Role,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync(ct);

        return new CreatedUserResponse(user.Id, user.Username, user.Role);
    }

    public async Task<MessageResponse> ChangePasswordAsync(
        int userId, ChangePasswordRequest payload, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(x => x.Id == userId, ct);
        if (user is null || !user.IsActive)
        {
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy tài khoản người dùng.");
        }

        if (!PasswordHasher.Verify(payload.OldPassword, user.PasswordHash))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "Mật khẩu hiện tại không chính xác.");
        }

        if (payload.OldPassword == payload.NewPassword)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }

        user.PasswordHash = PasswordHasher.Hash(payload.NewPassword);
        await _db.SaveChangesAsync(ct);

        return new MessageResponse("Đổi mật khẩu thành công.");
    }

    public async Task DeleteUserAsync(int userId, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(x => x.Id == userId, ct);
        if (user is not null)
        {
            _db.Users.Remove(user);
            await _db.SaveChangesAsync(ct);
        }
    }
}
