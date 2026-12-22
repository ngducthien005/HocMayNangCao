namespace CoreApi.Modules.Curriculum;

public sealed class ProgramEntity
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int TotalRequiredCredits { get; set; } = 150;
    public int MaxCreditsPerTerm { get; set; } = 22;
    public int MinCreditsPerTerm { get; set; } = 14;
}
