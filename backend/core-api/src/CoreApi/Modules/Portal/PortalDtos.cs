using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace CoreApi.Modules.Portal;

public sealed record StudentProfileDto(
    int StudentId,
    string StudentCode,
    string FullName,
    string ClassName,
    string Cohort,
    int ProgramId,
    string ProgramCode,
    string ProgramName,
    string? Email,
    string? Phone,
    string? AdvisorName,
    string? BankAccountMasked);

public sealed class AdminCreateStudentRequest
{
    [Required, MinLength(3), MaxLength(30)]
    public string StudentCode { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(50)]
    public string ClassName { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(20)]
    public string Cohort { get; set; } = string.Empty;

    [MinLength(2), MaxLength(30)]
    public string ProgramCode { get; set; } = "CNTT-K66";

    [MinLength(6), MaxLength(128)]
    public string Password { get; set; } = "password123";

    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? AdvisorName { get; set; }
    public string? BankAccountMasked { get; set; }
}

public sealed record AdminStudentDto(
    int Id,
    string StudentCode,
    string FullName,
    string ClassName,
    string Cohort,
    string? ProgramCode,
    string? Email,
    string? Phone);

public sealed class AdminUpdateStudentRequest
{
    [MinLength(2), MaxLength(150)]
    public string? FullName { get; set; }

    [MinLength(2), MaxLength(50)]
    public string? ClassName { get; set; }

    [MinLength(2), MaxLength(20)]
    public string? Cohort { get; set; }

    [MinLength(2), MaxLength(30)]
    public string? ProgramCode { get; set; }

    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? AdvisorName { get; set; }
    public string? BankAccountMasked { get; set; }
}

public sealed class UpdateProfileRequest
{
    [MaxLength(150, ErrorMessage = "Email tối đa 150 ký tự.")]
    [RegularExpression(@"^$|^[^@\s]+@[^@\s]+\.[^@\s]{2,}$", ErrorMessage = "Email không đúng định dạng.")]
    public string? Email { get; set; }

    [MaxLength(30, ErrorMessage = "Số điện thoại tối đa 30 ký tự.")]
    [RegularExpression(@"^$|^[0-9+\-\s().]{6,30}$", ErrorMessage = "Số điện thoại không hợp lệ.")]
    public string? Phone { get; set; }
}

public sealed record GradeItemDto(
    int? Id,
    int CourseId,
    string CourseCode,
    string CourseName,
    int Credits,
    string Semester,
    double? ProcessScore,
    double? FinalScore,
    [property: JsonPropertyName("total_score_10")] double? TotalScore10,
    [property: JsonPropertyName("gpa_4")] double? Gpa4,
    string? LetterGrade,
    string Status);

public sealed class AdminCreateGradeRequest
{
    [Required, MinLength(3), MaxLength(30)]
    public string StudentCode { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(30)]
    public string CourseCode { get; set; } = string.Empty;

    [Required, MinLength(3), MaxLength(20)]
    public string Semester { get; set; } = string.Empty;

    [Range(0, 10)]
    public decimal? ProcessScore { get; set; }

    [Range(0, 10)]
    public decimal? FinalScore { get; set; }

    [Range(0, 10)]
    [JsonPropertyName("total_score_10")]
    public decimal? TotalScore10 { get; set; }

    [RegularExpression("^(passed|failed|in_progress)$")]
    public string? Status { get; set; }
}

public sealed class AdminUpdateGradeRequest
{
    private decimal? _processScore;
    private decimal? _finalScore;

    [Range(0, 10)]
    public decimal? ProcessScore
    {
        get => _processScore;
        set { _processScore = value; HasProcessScore = true; }
    }

    [Range(0, 10)]
    public decimal? FinalScore
    {
        get => _finalScore;
        set { _finalScore = value; HasFinalScore = true; }
    }

    [JsonIgnore] public bool HasProcessScore { get; private set; }
    [JsonIgnore] public bool HasFinalScore { get; private set; }

    [Range(0, 10)]
    [JsonPropertyName("total_score_10")]
    public decimal? TotalScore10 { get; set; }

    [RegularExpression("^(passed|failed|in_progress)$")]
    public string? Status { get; set; }
}

public sealed record GpaHistoryItemDto(
    string Semester,
    double Gpa,
    int Credits);

public sealed record StudentTranscriptDto(
    string StudentCode,
    string FullName,
    int ProgramId,
    string ProgramCode,
    double Cpa,
    int EarnedCredits,
    int TotalRequiredCredits,
    List<string> PassedCodes,
    List<string> FailedCodes,
    List<string> InProgressCodes,
    List<GradeItemDto> Grades,
    List<GpaHistoryItemDto> GpaHistory);

public sealed record ScheduleItemDto(
    int Id,
    string CourseCode,
    string CourseName,
    string Semester,
    string ScheduleType,
    string DayOfWeek,
    string PeriodRange,
    string Room,
    string Lecturer,
    DateOnly? ExamDate);

public sealed class AdminCreateScheduleRequest
{
    [MinLength(2), MaxLength(30)]
    public string ProgramCode { get; set; } = "CNTT-K66";

    [Required, MinLength(2), MaxLength(30)]
    public string CourseCode { get; set; } = string.Empty;

    [Required, MinLength(3), MaxLength(20)]
    public string Semester { get; set; } = string.Empty;

    [Required, RegularExpression("^(class|exam)$")]
    public string ScheduleType { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(20)]
    public string DayOfWeek { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(40)]
    public string PeriodRange { get; set; } = string.Empty;

    [Required, MinLength(1), MaxLength(50)]
    public string Room { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(120)]
    public string Lecturer { get; set; } = string.Empty;

    public DateOnly? ExamDate { get; set; }
}

public sealed class AdminUpdateScheduleRequest
{
    private DateOnly? _examDate;

    [MinLength(3), MaxLength(20)]
    public string? Semester { get; set; }

    [RegularExpression("^(class|exam)$")]
    public string? ScheduleType { get; set; }

    [MinLength(2), MaxLength(20)]
    public string? DayOfWeek { get; set; }

    [MinLength(2), MaxLength(40)]
    public string? PeriodRange { get; set; }

    [MinLength(1), MaxLength(50)]
    public string? Room { get; set; }

    [MinLength(2), MaxLength(120)]
    public string? Lecturer { get; set; }

    public DateOnly? ExamDate
    {
        get => _examDate;
        set { _examDate = value; HasExamDate = true; }
    }

    [JsonIgnore] public bool HasExamDate { get; private set; }
}

public sealed record AnnouncementDto(
    int Id,
    string Title,
    string Category,
    string Content,
    bool IsPinned,
    DateTimeOffset PublishedAt);

public sealed class CreateAnnouncementRequest
{
    [Required, MinLength(4), MaxLength(255)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(60)]
    public string Category { get; set; } = "Đào tạo";

    [Required, MinLength(5)]
    public string Content { get; set; } = string.Empty;

    public bool IsPinned { get; set; }
}

public sealed class UpdateAnnouncementRequest
{
    [MinLength(4), MaxLength(255)]
    public string? Title { get; set; }

    [MinLength(2), MaxLength(60)]
    public string? Category { get; set; }

    [MinLength(5)]
    public string? Content { get; set; }

    public bool? IsPinned { get; set; }
}

public sealed record TuitionDto(
    int Id,
    string Semester,
    long AmountDue,
    long AmountPaid,
    string Status,
    DateOnly? DueDate);

public sealed record AdminTuitionDto(
    int Id,
    int StudentId,
    string StudentCode,
    string StudentName,
    string Semester,
    long AmountDue,
    long AmountPaid,
    string Status,
    DateOnly? DueDate);

public sealed class AdminCreateTuitionRequest
{
    [Required, MinLength(3), MaxLength(30)]
    public string StudentCode { get; set; } = string.Empty;

    [Required, MinLength(3), MaxLength(20)]
    public string Semester { get; set; } = string.Empty;

    [Range(0, long.MaxValue)]
    public long AmountDue { get; set; }

    [Range(0, long.MaxValue)]
    public long AmountPaid { get; set; }

    public DateOnly? DueDate { get; set; }
}

public sealed class AdminUpdateTuitionRequest
{
    [Range(0, long.MaxValue)]
    public long? AmountDue { get; set; }

    [Range(0, long.MaxValue)]
    public long? AmountPaid { get; set; }

    public DateOnly? DueDate { get; set; }
}

public sealed record DashboardDto(
    StudentProfileDto Profile,
    double Cpa,
    int EarnedCredits,
    int TotalRequiredCredits,
    int InProgressCount,
    int FailedCount,
    string? AcademicWarning,
    List<AnnouncementDto> Announcements,
    List<ScheduleItemDto> UpcomingSchedules,
    List<GpaHistoryItemDto> GpaHistory);
