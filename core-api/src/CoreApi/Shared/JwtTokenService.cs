using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace CoreApi.Shared;

public sealed class JwtTokenService
{
    private readonly AppSettings _settings;
    private readonly JsonWebTokenHandler _handler = new();

    public JwtTokenService(AppSettings settings)
    {
        _settings = settings;
    }

    public string CreateAccessToken(string username, string role, int userId)
    {
        var keyBytes = Encoding.UTF8.GetBytes(_settings.JwtSecretKey);
        if (keyBytes.Length < 32)
        {
            // HS256 yêu cầu tối thiểu 256-bit; đệm an toàn nếu môi trường dev dùng secret ngắn
            Array.Resize(ref keyBytes, 32);
        }

        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(keyBytes),
            SecurityAlgorithms.HmacSha256);

        var descriptor = new SecurityTokenDescriptor
        {
            Claims = new Dictionary<string, object>
            {
                ["sub"] = username,
                ["role"] = role,
                ["uid"] = userId,
            },
            Expires = DateTime.UtcNow.AddMinutes(_settings.AccessTokenExpireMinutes),
            SigningCredentials = credentials,
        };

        return _handler.CreateToken(descriptor);
    }

    public static SymmetricSecurityKey BuildValidationKey(string secret)
    {
        var keyBytes = Encoding.UTF8.GetBytes(secret);
        if (keyBytes.Length < 32)
        {
            Array.Resize(ref keyBytes, 32);
        }
        return new SymmetricSecurityKey(keyBytes);
    }
}
