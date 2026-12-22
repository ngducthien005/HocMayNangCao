namespace CoreApi.Shared;

public sealed class ApiException : Exception
{
    public int StatusCode { get; }

    public ApiException(int statusCode, string detail) : base(detail)
    {
        StatusCode = statusCode;
    }
}
