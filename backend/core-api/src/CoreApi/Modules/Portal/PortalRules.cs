namespace CoreApi.Modules.Portal;

public sealed record GradeCalculationResult(
    decimal? TotalScore10,
    decimal? Gpa4,
    string? LetterGrade,
    string Status);

public static class PortalRules
{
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
