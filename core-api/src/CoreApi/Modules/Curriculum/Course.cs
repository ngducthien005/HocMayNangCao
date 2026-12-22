namespace CoreApi.Modules.Curriculum;

public sealed class Course
{
    public int Id { get; set; }
    public int ProgramId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Credits { get; set; }
    public int RecommendedSemester { get; set; }
    public bool IsRequired { get; set; } = true;
    public string Category { get; set; } = "Chuyên ngành";
}
