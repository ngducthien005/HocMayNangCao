using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace CoreApi.Shared;

public sealed class JwtTokenService
{
    public const int MinSecretBytes = 32;

    private readonly AppSettings _settings;
    private readonly JsonWebTokenHandler _handler = new();

    public JwtTokenService(AppSettings settings)
    {
        _settings = settings;
    }

    public string CreateAccessToken(string username, string role, int userId)
    {
        var credentials = new SigningCredentials(
            BuildValidationKey(_settings.JwtSecretKey),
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
        var keyBytes = Encoding.UTF8.GetBytes(secret ?? string.Empty);
        if (keyBytes.Length < MinSecretBytes)
        {
            throw new ArgumentException(
                $"JWT_SECRET_KEY phải dài tối thiểu {MinSecretBytes} byte cho HS256.",
                nameof(secret));
        }
        return new SymmetricSecurityKey(keyBytes);
    }
}
