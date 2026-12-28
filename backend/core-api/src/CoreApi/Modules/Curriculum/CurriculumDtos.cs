using System.ComponentModel.DataAnnotations;

namespace CoreApi.Modules.Curriculum;

public sealed record CourseDto(
    int Id,
    string Code,
    string Name,
    int Credits,
    int RecommendedSemester,
    bool IsRequired,
    string Category,
    List<string> PrerequisiteCodes);

public sealed record ProgramSummaryDto(
    int Id,
    string Code,
    string Name,
    int TotalRequiredCredits,
    int MaxCreditsPerTerm,
    int MinCreditsPerTerm,
    int CourseCount,
    int StudentCount);

public sealed class CreateProgramRequest
{
    [Required, MinLength(2), MaxLength(30)]
    public string Code { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [Range(30, 300)]
    public int TotalRequiredCredits { get; set; } = 150;

    [Range(6, 40)]
    public int MaxCreditsPerTerm { get; set; } = 22;

    [Range(1, 30)]
    public int MinCreditsPerTerm { get; set; } = 14;
}

public sealed class UpdateProgramRequest
{
    [MinLength(2), MaxLength(30)]
    public string? Code { get; set; }

    [MinLength(2), MaxLength(200)]
    public string? Name { get; set; }

    [Range(30, 300)]
    public int? TotalRequiredCredits { get; set; }

    [Range(6, 40)]
    public int? MaxCreditsPerTerm { get; set; }

    [Range(1, 30)]
    public int? MinCreditsPerTerm { get; set; }
}

public sealed record ProgramCurriculumDto(
    int Id,
    string Code,
    string Name,
    int TotalRequiredCredits,
    int MaxCreditsPerTerm,
    int MinCreditsPerTerm,
    List<CourseDto> Courses);

public sealed class CreateCourseRequest
{
    public string ProgramCode { get; set; } = "CNTT-K66";

    [Required, MinLength(2), MaxLength(30)]
    public string Code { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [Range(1, 20)]
    public int Credits { get; set; }

    [Range(1, 12)]
    public int RecommendedSemester { get; set; }

    public bool IsRequired { get; set; } = true;

    public string Category { get; set; } = "Chuyên ngành";
}

public sealed class UpdateCourseRequest
{
    [MinLength(2), MaxLength(200)]
    public string? Name { get; set; }

    [Range(1, 20)]
    public int? Credits { get; set; }

    [Range(1, 12)]
    public int? RecommendedSemester { get; set; }

    public bool? IsRequired { get; set; }

    [MinLength(2), MaxLength(60)]
    public string? Category { get; set; }
}

public sealed class PrerequisiteRequest
{
    public string? ProgramCode { get; set; }

    [Required, MinLength(2), MaxLength(30)]
    public string CourseCode { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(30)]
    public string PrerequisiteCode { get; set; } = string.Empty;
}

public sealed record PrerequisiteResponse(
    int CourseId,
    string CourseCode,
    int PrerequisiteCourseId,
    string PrerequisiteCode);
