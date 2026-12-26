namespace CoreApi.Shared;

public static class PasswordHasher
{
    public static string Hash(string rawPassword) =>
        BCrypt.Net.BCrypt.HashPassword(rawPassword, workFactor: 12);

    /// <summary>
    /// Xác thực mật khẩu bằng bcrypt (tương thích $2b$12$... trong init.sql).
    /// </summary>
    public static bool Verify(string rawPassword, string storedHash)
    {
        if (string.IsNullOrEmpty(rawPassword) || string.IsNullOrEmpty(storedHash))
            return false;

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
