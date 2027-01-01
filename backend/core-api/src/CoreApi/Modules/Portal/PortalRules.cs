using System.Text.RegularExpressions;

namespace CoreApi.Modules.Portal;

public sealed record GradeCalculationResult(
    decimal? TotalScore10,
    decimal? Gpa4,
    string? LetterGrade,
    string Status);

public sealed record CourseGradeEntry(
    int CourseId,
    int Credits,
    decimal? Gpa4,
    string Status);

public sealed record ParsedPeriodRange(
    int? StartPeriod,
    int? EndPeriod,
    int StartMinute,
    int EndMinute);

public static partial class PortalRules
{
    private static readonly (int Start, int End)[] PeriodMinutes =
    [
        (390, 440),   // Tiết 1:  06:30 - 07:20
        (445, 495),   // Tiết 2:  07:25 - 08:15
        (500, 550),   // Tiết 3:  08:20 - 09:10
        (560, 610),   // Tiết 4:  09:20 - 10:10
        (615, 665),   // Tiết 5:  10:15 - 11:05
        (670, 720),   // Tiết 6:  11:10 - 12:00
        (750, 800),   // Tiết 7:  12:30 - 13:20
        (805, 855),   // Tiết 8:  13:25 - 14:15
        (860, 910),   // Tiết 9:  14:20 - 15:10
        (920, 970),   // Tiết 10: 15:20 - 16:10
        (975, 1025),  // Tiết 11: 16:15 - 17:05
        (1030, 1080), // Tiết 12: 17:10 - 18:00
        (1095, 1145), // Tiết 13: 18:15 - 19:05
        (1150, 1200), // Tiết 14: 19:10 - 20:00
        (1205, 1255), // Tiết 15: 20:05 - 20:55
    ];

    private static readonly (int Start, int End)[] ExamShiftMinutes =
    [
        (450, 540),   // Ca 1: 07:30 - 09:00
        (570, 660),   // Ca 2: 09:30 - 11:00
        (780, 870),   // Ca 3: 13:00 - 14:30
        (900, 990),   // Ca 4: 15:00 - 16:30
        (1095, 1185), // Ca 5: 18:15 - 19:45
    ];

    [GeneratedRegex(@"^ti[eế]t\s*(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?(?:\s*\(\s*(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})\s*\))?$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex PeriodPattern();

    [GeneratedRegex(@"^ca\s*(\d{1,2})(?:\s*\(\s*(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})\s*\))?$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex ExamShiftPattern();

    [GeneratedRegex(@"^(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})$", RegexOptions.CultureInvariant)]
    private static partial Regex BareTimeRangePattern();

    private static bool TryParseTimeRange(
        string h1Str,
        string m1Str,
        string h2Str,
        string m2Str,
        out int startMinute,
        out int endMinute,
        out string? error)
    {
        startMinute = 0;
        endMinute = 0;
        error = null;

        if (!int.TryParse(h1Str, out var h1) || !int.TryParse(m1Str, out var m1)
            || !int.TryParse(h2Str, out var h2) || !int.TryParse(m2Str, out var m2)
            || h1 < 0 || h1 > 23 || m1 < 0 || m1 > 59
            || h2 < 0 || h2 > 23 || m2 < 0 || m2 > 59)
        {
            error = "Khung giờ trong lịch học / lịch thi không hợp lệ.";
            return false;
        }

        startMinute = h1 * 60 + m1;
        endMinute = h2 * 60 + m2;
        if (startMinute >= endMinute)
        {
            error = "Giờ bắt đầu phải nhỏ hơn giờ kết thúc.";
            return false;
        }

        return true;
    }

    public static bool TryParsePeriodRange(
        string? periodRange,
        string scheduleType,
        out ParsedPeriodRange? parsed,
        out string? error)
    {
        parsed = null;
        error = null;

        var raw = (periodRange ?? string.Empty).Trim();
        if (raw.Length == 0)
        {
            error = "Khung giờ tiết học / ca thi không được để trống.";
            return false;
        }

        var periodMatch = PeriodPattern().Match(raw);
        if (periodMatch.Success)
        {
            var startP = int.Parse(periodMatch.Groups[1].Value);
            var endP = periodMatch.Groups[2].Success ? int.Parse(periodMatch.Groups[2].Value) : startP;
            if (startP < 1 || startP > 15 || endP < 1 || endP > 15 || startP > endP)
            {
                error = "Khoảng tiết học phải nằm trong Tiết 1 đến Tiết 15 (tiết bắt đầu <= tiết kết thúc).";
                return false;
            }

            int startMin;
            int endMin;
            if (periodMatch.Groups[3].Success)
            {
                if (!TryParseTimeRange(
                    periodMatch.Groups[3].Value,
                    periodMatch.Groups[4].Value,
                    periodMatch.Groups[5].Value,
                    periodMatch.Groups[6].Value,
                    out startMin,
                    out endMin,
                    out error))
                {
                    return false;
                }
            }
            else
            {
                startMin = PeriodMinutes[startP - 1].Start;
                endMin = PeriodMinutes[endP - 1].End;
            }

            parsed = new ParsedPeriodRange(startP, endP, startMin, endMin);
            return true;
        }

        if (string.Equals(scheduleType, "exam", StringComparison.OrdinalIgnoreCase))
        {
            var caMatch = ExamShiftPattern().Match(raw);
            if (caMatch.Success)
            {
                var caNum = int.Parse(caMatch.Groups[1].Value);
                if (caNum < 1 || caNum > 5)
                {
                    error = "Ca thi chỉ hỗ trợ từ Ca 1 đến Ca 5.";
                    return false;
                }

                int startMin;
                int endMin;
                if (caMatch.Groups[2].Success)
                {
                    if (!TryParseTimeRange(
                        caMatch.Groups[2].Value,
                        caMatch.Groups[3].Value,
                        caMatch.Groups[4].Value,
                        caMatch.Groups[5].Value,
                        out startMin,
                        out endMin,
                        out error))
                    {
                        return false;
                    }
                }
                else
                {
                    startMin = ExamShiftMinutes[caNum - 1].Start;
                    endMin = ExamShiftMinutes[caNum - 1].End;
                }

                parsed = new ParsedPeriodRange(null, null, startMin, endMin);
                return true;
            }

            var bareTimeMatch = BareTimeRangePattern().Match(raw);
            if (bareTimeMatch.Success)
            {
                if (!TryParseTimeRange(
                    bareTimeMatch.Groups[1].Value,
                    bareTimeMatch.Groups[2].Value,
                    bareTimeMatch.Groups[3].Value,
                    bareTimeMatch.Groups[4].Value,
                    out var startMin,
                    out var endMin,
                    out error))
                {
                    return false;
                }

                parsed = new ParsedPeriodRange(null, null, startMin, endMin);
                return true;
            }

            error = "Định dạng ca thi không hợp lệ. Ví dụ hợp lệ: 'Ca 1 (07:30 - 09:00)', 'Ca 1..5', 'Tiết 1 - 3' hoặc '07:30 - 09:00'.";
            return false;
        }

        error = "Định dạng tiết học không hợp lệ. Ví dụ hợp lệ: 'Tiết 1 - 3 (06:30 - 09:10)' hoặc 'Tiết 13-15' (từ Tiết 1 đến Tiết 15).";
        return false;
    }

    public static ParsedPeriodRange ValidatePeriodRange(string periodRange, string scheduleType)
    {
        if (!TryParsePeriodRange(periodRange, scheduleType, out var parsed, out var error))
        {
            throw new ArgumentException(error);
        }
        return parsed!;
    }

    public static bool PeriodRangesOverlap(
        string firstRange,
        string firstType,
        string secondRange,
        string secondType)
    {
        if (TryParsePeriodRange(firstRange, firstType, out var a, out _)
            && TryParsePeriodRange(secondRange, secondType, out var b, out _))
        {
            if (a!.StartPeriod.HasValue && a.EndPeriod.HasValue && b!.StartPeriod.HasValue && b.EndPeriod.HasValue)
            {
                return a.StartPeriod.Value <= b.EndPeriod.Value && b.StartPeriod.Value <= a.EndPeriod.Value;
            }
            return a.StartMinute < b!.EndMinute && b.StartMinute < a.EndMinute;
        }

        return string.Equals((firstRange ?? string.Empty).Trim(), (secondRange ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase);
    }

    public static int NormalizeDayOfWeekOrder(string dayOfWeek) => dayOfWeek.Trim().ToLowerInvariant() switch
    {
        var s when s.Contains('2') => 2,
        var s when s.Contains('3') => 3,
        var s when s.Contains('4') => 4,
        var s when s.Contains('5') => 5,
        var s when s.Contains('6') => 6,
        var s when s.Contains('7') => 7,
        var s when s.Contains("chủ nhật") || s.Contains("chu nhat") || s.Contains("cn") => 8,
        _ => 9,
    };

    public static bool IsGenericExamUnit(string lecturer)
    {
        var normalized = (lecturer ?? string.Empty).Trim();
        return string.Equals(normalized, "Phòng Khảo thí", StringComparison.OrdinalIgnoreCase)
            || string.Equals(normalized, "Phong Khao thi", StringComparison.OrdinalIgnoreCase);
    }

    public static bool IsPastExam(string scheduleType, DateOnly? examDate, DateOnly today) =>
        string.Equals(scheduleType, "exam", StringComparison.OrdinalIgnoreCase)
        && examDate.HasValue
        && examDate.Value < today;
    public static double CalculateCumulativeCpa(IEnumerable<CourseGradeEntry> entries)
    {
        var bestPerCourse = entries
            .Where(e => e.Credits > 0 && e.Gpa4.HasValue && e.Status is "passed" or "failed")
            .GroupBy(e => e.CourseId)
            .Select(g => (Credits: g.First().Credits, BestGpa4: (double)g.Max(x => x.Gpa4!.Value)));

        double weightedPoints = 0.0;
        int gradedCredits = 0;
        foreach (var item in bestPerCourse)
        {
            weightedPoints += item.BestGpa4 * item.Credits;
            gradedCredits += item.Credits;
        }

        return gradedCredits > 0
            ? Math.Round(weightedPoints / gradedCredits, 2, MidpointRounding.AwayFromZero)
            : 0.0;
    }
    private static readonly (decimal Threshold, decimal Gpa, string Letter, string Status)[] GradeScale =
    [
        (8.5m, 4.0m, "A", "passed"),
        (8.0m, 3.5m, "B+", "passed"),
        (7.0m, 3.0m, "B", "passed"),
        (6.5m, 2.5m, "C+", "passed"),
        (5.5m, 2.0m, "C", "passed"),
        (5.0m, 1.5m, "D+", "passed"),
        (4.0m, 1.0m, "D", "passed"),
    ];

    private static void ValidateScore(decimal? value, string label)
    {
        if (value.HasValue && (value.Value < 0m || value.Value > 10m))
        {
            throw new ArgumentException($"{label} phải nằm trong khoảng 0.0 đến 10.0.");
        }
    }

    public static GradeCalculationResult CalculateGradeMetrics(
        decimal? processScore,
        decimal? finalScore,
        decimal? totalScore10 = null,
        string? statusOverride = null)
    {
        ValidateScore(processScore, "Điểm quá trình");
        ValidateScore(finalScore, "Điểm cuối kỳ");
        ValidateScore(totalScore10, "Điểm tổng kết");

        if (statusOverride == "in_progress" || (!totalScore10.HasValue && !finalScore.HasValue))
        {
            return new GradeCalculationResult(null, null, null, "in_progress");
        }

        decimal score10;
        if (totalScore10.HasValue)
        {
            score10 = decimal.Round(totalScore10.Value, 2, MidpointRounding.AwayFromZero);
        }
        else if (processScore.HasValue && finalScore.HasValue)
        {
            var weighted = processScore.Value * 0.3m + finalScore.Value * 0.7m;
            score10 = decimal.Round(weighted, 1, MidpointRounding.AwayFromZero);
        }
        else
        {
            score10 = decimal.Round(finalScore!.Value, 1, MidpointRounding.AwayFromZero);
        }

        decimal gpa4 = 0.0m;
        string letterGrade = "F";
        string computedStatus = "failed";

        foreach (var (threshold, gpa, letter, st) in GradeScale)
        {
            if (score10 >= threshold)
            {
                gpa4 = gpa;
                letterGrade = letter;
                computedStatus = st;
                break;
            }
        }

        var finalStatus = statusOverride is "passed" or "failed" ? statusOverride : computedStatus;
        return new GradeCalculationResult(score10, gpa4, letterGrade, finalStatus);
    }

    public static string ResolveTuitionStatus(long amountDue, long amountPaid)
    {
        if (amountDue < 0 || amountPaid < 0)
            throw new ArgumentException("Số tiền học phí không được âm.");
        if (amountPaid >= amountDue)
            return "paid";
        if (amountPaid == 0)
            return "unpaid";
        return "partial";
    }
}
