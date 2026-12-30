using CoreApi.Modules.Curriculum;
using CoreApi.Modules.Portal;
using CoreApi.Shared;

namespace CoreApi.Tests;

public sealed class CoreRulesTests
{
    [Fact]
    public void CurriculumGraph_SelfDependency_IsCycle()
    {
        var map = new Dictionary<int, HashSet<int>>();
        Assert.True(CurriculumGraph.CreatesPrerequisiteCycle(map, 1, 1));
    }

    [Fact]
    public void CurriculumGraph_DirectAndIndirectCycles_Detected()
    {
        var map = new Dictionary<int, HashSet<int>>
        {
            [2] = new() { 1 },
            [3] = new() { 2 },
        };
        Assert.True(CurriculumGraph.CreatesPrerequisiteCycle(map, 1, 2));
        Assert.True(CurriculumGraph.CreatesPrerequisiteCycle(map, 1, 3));
        Assert.False(CurriculumGraph.CreatesPrerequisiteCycle(map, 4, 3));
    }

    [Fact]
    public void PortalRules_CalculateGradeMetrics_Weighted30_70()
    {
        var resA = PortalRules.CalculateGradeMetrics(9.0m, 8.5m);
        Assert.Equal(8.7m, resA.TotalScore10);
        Assert.Equal(4.0m, resA.Gpa4);
        Assert.Equal("A", resA.LetterGrade);
        Assert.Equal("passed", resA.Status);

        var resF = PortalRules.CalculateGradeMetrics(5.0m, 3.0m);
        Assert.Equal(3.6m, resF.TotalScore10);
        Assert.Equal(0.0m, resF.Gpa4);
        Assert.Equal("F", resF.LetterGrade);
        Assert.Equal("failed", resF.Status);
    }

    [Fact]
    public void PortalRules_CalculateGradeMetrics_BoundariesAndValidation()
    {
        Assert.Equal("B+", PortalRules.CalculateGradeMetrics(null, null, 8.0m).LetterGrade);
        Assert.Equal("B", PortalRules.CalculateGradeMetrics(null, null, 7.0m).LetterGrade);
        Assert.Equal("C+", PortalRules.CalculateGradeMetrics(null, null, 6.5m).LetterGrade);
        Assert.Equal("C", PortalRules.CalculateGradeMetrics(null, null, 5.5m).LetterGrade);
        Assert.Equal("D+", PortalRules.CalculateGradeMetrics(null, null, 5.0m).LetterGrade);
        Assert.Equal("D", PortalRules.CalculateGradeMetrics(null, null, 4.0m).LetterGrade);

        var inProg = PortalRules.CalculateGradeMetrics(8.0m, null);
        Assert.Equal("in_progress", inProg.Status);
        Assert.Null(inProg.TotalScore10);

        Assert.Throws<ArgumentException>(() => PortalRules.CalculateGradeMetrics(11.0m, 8.0m));
    }

    [Fact]
    public void PortalRules_CalculateCumulativeCpa_DeduplicatesRetakesByHighestGrade()
    {
        var entries = new[]
        {
            new CourseGradeEntry(CourseId: 1, Credits: 3, Gpa4: 3.5m, Status: "passed"),
            new CourseGradeEntry(CourseId: 2, Credits: 3, Gpa4: 0.0m, Status: "failed"),
            new CourseGradeEntry(CourseId: 2, Credits: 3, Gpa4: 3.0m, Status: "passed"), // học lại đạt B
            new CourseGradeEntry(CourseId: 2, Credits: 3, Gpa4: null, Status: "in_progress"), // đang học cải thiện
            new CourseGradeEntry(CourseId: 3, Credits: 4, Gpa4: 0.0m, Status: "failed"),
            new CourseGradeEntry(CourseId: 3, Credits: 4, Gpa4: 0.0m, Status: "failed"), // trượt 2 lần vẫn tính 4 TC
        };

        // (3.5*3 + 3.0*3 + 0.0*4) / (3 + 3 + 4) = 19.5 / 10 = 1.95
        Assert.Equal(1.95, PortalRules.CalculateCumulativeCpa(entries));
    }

    [Fact]
    public void PortalRules_ResolveTuitionStatus_Works()
    {
        Assert.Equal("paid", PortalRules.ResolveTuitionStatus(8450000, 8450000));
        Assert.Equal("paid", PortalRules.ResolveTuitionStatus(8450000, 9000000));
        Assert.Equal("partial", PortalRules.ResolveTuitionStatus(8450000, 4000000));
        Assert.Equal("unpaid", PortalRules.ResolveTuitionStatus(8450000, 0));
        Assert.Throws<ArgumentException>(() => PortalRules.ResolveTuitionStatus(8450000, -1));
    }

    [Fact]
    public void DatabaseUrlParser_ConvertsPostgresqlPsycopgUri()
    {
        var conn = DatabaseUrlParser.ToNpgsqlConnectionString(
            "postgresql+psycopg://postgres:secret@pg-host:5433/student_portal_ai?sslmode=require");
        Assert.Contains("Host=pg-host", conn);
        Assert.Contains("Port=5433", conn);
        Assert.Contains("Database=student_portal_ai", conn);
        Assert.Contains("Username=postgres", conn);
        Assert.Contains("Password=secret", conn);
        Assert.Contains("SSL Mode=require", conn);

        const string raw = "Host=localhost;Port=5432;Database=demo;Username=u;Password=p";
        Assert.Equal(raw, DatabaseUrlParser.ToNpgsqlConnectionString(raw));
    }

    [Fact]
    public void PasswordHasher_VerifiesInitSqlBcryptHash()
    {
        const string initSqlSeedHash = "$2b$12$r/thCJILJ5c4gchxqdTfyu1AvQqH6Bs1a/6KM2C2pM.zJbbPrxrI2";
        Assert.True(PasswordHasher.Verify("password123", initSqlSeedHash));
        Assert.False(PasswordHasher.Verify("wrongpass", initSqlSeedHash));

        const string legacySha256 = "sha256$ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f";
        Assert.False(PasswordHasher.Verify("password123", legacySha256));

        var custom = PasswordHasher.Hash("MySecret!23");
        Assert.True(PasswordHasher.Verify("MySecret!23", custom));
        Assert.False(PasswordHasher.Verify("other", custom));
    }

    [Fact]
    public void JwtTokenService_RejectsSecretShorterThan32Bytes()
    {
        Assert.Throws<ArgumentException>(() => JwtTokenService.BuildValidationKey(new string('a', 31)));
        var key = JwtTokenService.BuildValidationKey(new string('a', 32));
        Assert.Equal(256, key.KeySize);
    }

    [Fact]
    public void PortalRules_ValidatePeriodRange_ValidAndInvalidCases()
    {
        // Valid class schedules (standard 15-period + legacy time strings + bare periods)
        Assert.Equal((1, 3), (PortalRules.ValidatePeriodRange("Tiết 1 - 3 (06:30 - 09:10)", "class").StartPeriod, PortalRules.ValidatePeriodRange("Tiết 1 - 3 (06:30 - 09:10)", "class").EndPeriod));
        Assert.Equal((1, 3), (PortalRules.ValidatePeriodRange("Tiết 1-3 (06:45-09:15)", "class").StartPeriod, PortalRules.ValidatePeriodRange("Tiết 1-3 (06:45-09:15)", "class").EndPeriod));
        Assert.Equal((13, 15), (PortalRules.ValidatePeriodRange("Tiết 13 - 15 (18:15 - 20:55)", "class").StartPeriod, PortalRules.ValidatePeriodRange("Tiết 13 - 15 (18:15 - 20:55)", "class").EndPeriod));
        Assert.Equal((1, 3), (PortalRules.ValidatePeriodRange("Tiết 1-3", "class").StartPeriod, PortalRules.ValidatePeriodRange("Tiết 1-3", "class").EndPeriod));
        Assert.Equal((4, 4), (PortalRules.ValidatePeriodRange("Tiết 4", "class").StartPeriod, PortalRules.ValidatePeriodRange("Tiết 4", "class").EndPeriod));

        // Invalid class schedules
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Tiết 0-3", "class"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Tiết 13-16", "class"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Tiết 20-25", "class"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Tiết 5-2", "class"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Ca 1", "class"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("abc", "class"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Tiết 1-3 (25:00-26:00)", "class"));

        // Valid exam schedules
        Assert.Equal((450, 540), (PortalRules.ValidatePeriodRange("Ca 1", "exam").StartMinute, PortalRules.ValidatePeriodRange("Ca 1", "exam").EndMinute));
        Assert.Equal((450, 540), (PortalRules.ValidatePeriodRange("Ca 1 (07:30 - 09:00)", "exam").StartMinute, PortalRules.ValidatePeriodRange("Ca 1 (07:30 - 09:00)", "exam").EndMinute));
        Assert.Equal((1095, 1185), (PortalRules.ValidatePeriodRange("Ca 5 (18:15 - 19:45)", "exam").StartMinute, PortalRules.ValidatePeriodRange("Ca 5 (18:15 - 19:45)", "exam").EndMinute));
        Assert.Equal((7, 9), (PortalRules.ValidatePeriodRange("Tiết 7 - 9", "exam").StartPeriod, PortalRules.ValidatePeriodRange("Tiết 7 - 9", "exam").EndPeriod));
        Assert.Equal((450, 540), (PortalRules.ValidatePeriodRange("07:30 - 09:00", "exam").StartMinute, PortalRules.ValidatePeriodRange("07:30 - 09:00", "exam").EndMinute));

        // Invalid exam schedules
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Ca 0", "exam"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Ca 6", "exam"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("Tiết 16-18", "exam"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("09:00 - 07:30", "exam"));
        Assert.Throws<ArgumentException>(() => PortalRules.ValidatePeriodRange("invalid", "exam"));
    }

    [Fact]
    public void PortalRules_PeriodRangesOverlap_DetectsOverlapAndLegacyFallback()
    {
        Assert.True(PortalRules.PeriodRangesOverlap("Tiết 1 - 3", "class", "Tiết 3 - 5", "class"));
        Assert.True(PortalRules.PeriodRangesOverlap("Tiết 13 - 15 (18:15 - 20:55)", "class", "Tiết 14 - 15", "class"));
        Assert.False(PortalRules.PeriodRangesOverlap("Tiết 1 - 3", "class", "Tiết 4 - 6", "class"));

        Assert.True(PortalRules.PeriodRangesOverlap("Ca 1", "exam", "Ca 1 (07:30 - 09:00)", "exam"));
        Assert.False(PortalRules.PeriodRangesOverlap("Ca 1", "exam", "Ca 2", "exam"));

        // Legacy unparseable strings fallback safely without throwing
        Assert.True(PortalRules.PeriodRangesOverlap("Khung cũ A", "class", "khung cũ a", "class"));
        Assert.False(PortalRules.PeriodRangesOverlap("Khung cũ A", "class", "Khung cũ B", "class"));
    }

    [Fact]
    public void PortalRules_IsPastExam_Works()
    {
        var today = new DateOnly(2026, 12, 29);
        Assert.True(PortalRules.IsPastExam("exam", new DateOnly(2026, 12, 28), today));
        Assert.False(PortalRules.IsPastExam("exam", new DateOnly(2026, 12, 29), today));
        Assert.False(PortalRules.IsPastExam("exam", new DateOnly(2027, 1, 10), today));
        Assert.False(PortalRules.IsPastExam("exam", null, today));
        Assert.False(PortalRules.IsPastExam("class", new DateOnly(2020, 1, 1), today));
    }
}
