using System.Security.Cryptography;
using System.Text;

namespace CoreApi.Shared;

public static class PasswordHasher
{
    public static string Hash(string rawPassword) =>
        BCrypt.Net.BCrypt.HashPassword(rawPassword, workFactor: 12);

    /// <summary>
    /// Xác thực mật khẩu bằng bcrypt (tương thích $2b$12$... trong init.sql)
    /// và hỗ trợ sha256$ chỉ cho dữ liệu kiểm thử.
    /// </summary>
    public static bool Verify(string rawPassword, string storedHash)
    {
        if (string.IsNullOrEmpty(rawPassword) || string.IsNullOrEmpty(storedHash))
            return false;

        if (storedHash.StartsWith("sha256$", StringComparison.Ordinal))
        {
            var expected = storedHash["sha256$".Length..];
            var digestBytes = SHA256.HashData(Encoding.UTF8.GetBytes(rawPassword));
            var digestHex = Convert.ToHexStringLower(digestBytes);
            return CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(digestHex),
                Encoding.UTF8.GetBytes(expected));
        }

        try
        {
            return BCrypt.Net.BCrypt.Verify(rawPassword, storedHash);
        }
        catch
        {
            return false;
        }
    }
}
