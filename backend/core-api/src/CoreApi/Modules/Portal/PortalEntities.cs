namespace CoreApi.Modules.Portal;

public sealed class Student
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string StudentCode { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string Cohort { get; set; } = string.Empty;
    public int ProgramId { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? AdvisorName { get; set; }
    public string? BankAccountMasked { get; set; }
}

public sealed class EnrollmentGrade
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public int CourseId { get; set; }
    public string Semester { get; set; } = string.Empty;
    public decimal? ProcessScore { get; set; }
    public decimal? FinalScore { get; set; }
    public decimal? TotalScore10 { get; set; }
    public decimal? Gpa4 { get; set; }
    public string? LetterGrade { get; set; }
    public string Status { get; set; } = "in_progress";
}

public sealed class Schedule
{
    public int Id { get; set; }
    public int? ProgramId { get; set; }
    public int CourseId { get; set; }
    public string Semester { get; set; } = string.Empty;
    public string ScheduleType { get; set; } = "class";
    public string DayOfWeek { get; set; } = string.Empty;
    public string PeriodRange { get; set; } = string.Empty;
    public string Room { get; set; } = string.Empty;
    public string Lecturer { get; set; } = string.Empty;
    public DateOnly? ExamDate { get; set; }
}

public sealed class Announcement
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public bool IsPinned { get; set; }
    public DateTimeOffset PublishedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class Tuition
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public string Semester { get; set; } = string.Empty;
    public long AmountDue { get; set; }
    public long AmountPaid { get; set; }
    public string Status { get; set; } = "unpaid";
    public DateOnly? DueDate { get; set; }
}
