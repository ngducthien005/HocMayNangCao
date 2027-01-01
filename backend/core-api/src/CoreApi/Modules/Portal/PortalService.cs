using CoreApi.Modules.Auth;
using CoreApi.Modules.Curriculum;
using CoreApi.Shared;
using Microsoft.EntityFrameworkCore;

namespace CoreApi.Modules.Portal;

public sealed class PortalService
{
    private readonly AppDbContext _db;
    private readonly CurriculumService _curriculumService;
    private readonly AuthService _authService;

    public PortalService(AppDbContext db, CurriculumService curriculumService, AuthService authService)
    {
        _db = db;
        _curriculumService = curriculumService;
        _authService = authService;
    }

    private async Task<Student> RequireStudentAsync(int userId, CancellationToken ct)
    {
        var student = await _db.Students.FirstOrDefaultAsync(x => x.UserId == userId, ct);
        return student ?? throw new ApiException(
            StatusCodes.Status404NotFound,
            "Không tìm thấy hồ sơ sinh viên cho tài khoản này.");
    }

    private async Task<Student> RequireStudentByCodeAsync(string studentCode, CancellationToken ct)
    {
        var code = studentCode.Trim();
        var student = await _db.Students.FirstOrDefaultAsync(x => x.StudentCode == code, ct);
        return student ?? throw new ApiException(
            StatusCodes.Status404NotFound,
            $"Không tìm thấy sinh viên mã {code}.");
    }

    private static GradeItemDto GradeToDto(EnrollmentGrade row, string courseCode, string courseName, int credits) =>
        new(
            row.Id,
            row.CourseId,
            courseCode,
            courseName,
            credits,
            row.Semester,
            row.ProcessScore.HasValue ? (double)row.ProcessScore.Value : null,
            row.FinalScore.HasValue ? (double)row.FinalScore.Value : null,
            row.TotalScore10.HasValue ? (double)row.TotalScore10.Value : null,
            row.Gpa4.HasValue ? (double)row.Gpa4.Value : null,
            row.LetterGrade,
            row.Status);

    private async Task EnsureScheduleValidAndNoConflictAsync(
        string semester,
        string scheduleType,
        string dayOfWeek,
        string periodRange,
        string room,
        string lecturer,
        DateOnly? examDate,
        int? excludeScheduleId,
        CancellationToken ct)
    {
        try
        {
            PortalRules.ValidatePeriodRange(periodRange, scheduleType);
        }
        catch (ArgumentException ex)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, ex.Message);
        }

        var query = _db.Schedules
            .AsNoTracking()
            .Where(x => x.Semester == semester && x.ScheduleType == scheduleType);
        if (excludeScheduleId.HasValue)
        {
            query = query.Where(x => x.Id != excludeScheduleId.Value);
        }

        var existingRows = await query.ToListAsync(ct);
        var candDay = PortalRules.NormalizeDayOfWeekOrder(dayOfWeek);
        var trimmedRoom = room.Trim();
        var trimmedLecturer = lecturer.Trim();
        var trimmedDay = dayOfWeek.Trim();
        var checkLecturer = !PortalRules.IsGenericExamUnit(trimmedLecturer);

        foreach (var ex in existingRows)
        {
            if (string.Equals(scheduleType, "exam", StringComparison.OrdinalIgnoreCase))
            {
                if (ex.ExamDate != examDate)
                    continue;
            }
            else if (ex.ExamDate.HasValue && examDate.HasValue && ex.ExamDate.Value != examDate.Value)
            {
                continue;
            }

            var exDay = PortalRules.NormalizeDayOfWeekOrder(ex.DayOfWeek);
            if (candDay != 9 && exDay != 9)
            {
                if (candDay != exDay)
                    continue;
            }
            else if (!string.Equals(ex.DayOfWeek.Trim(), trimmedDay, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (!PortalRules.PeriodRangesOverlap(periodRange, scheduleType, ex.PeriodRange, ex.ScheduleType))
                continue;

            if (string.Equals(ex.Room.Trim(), trimmedRoom, StringComparison.OrdinalIgnoreCase))
            {
                throw new ApiException(
                    StatusCodes.Status409Conflict,
                    $"Trùng phòng học {trimmedRoom} vào {trimmedDay} ({ex.PeriodRange}) trong học kỳ {semester}.");
            }

            if (checkLecturer
                && !PortalRules.IsGenericExamUnit(ex.Lecturer)
                && string.Equals(ex.Lecturer.Trim(), trimmedLecturer, StringComparison.OrdinalIgnoreCase))
            {
                throw new ApiException(
                    StatusCodes.Status409Conflict,
                    $"Trùng lịch giảng viên {trimmedLecturer} vào {trimmedDay} ({ex.PeriodRange}) trong học kỳ {semester}.");
            }
        }
    }

    private static ScheduleItemDto ScheduleToDto(Schedule row, string courseCode, string courseName) =>
        new(
            row.Id,
            courseCode,
            courseName,
            row.Semester,
            row.ScheduleType,
            row.DayOfWeek,
            row.PeriodRange,
            row.Room,
            row.Lecturer,
            row.ExamDate);

    private static AdminTuitionDto TuitionToAdminDto(Tuition row, Student student) =>
        new(
            row.Id,
            student.Id,
            student.StudentCode,
            student.FullName,
            row.Semester,
            row.AmountDue,
            row.AmountPaid,
            row.Status,
            row.DueDate);

    private async Task<StudentTranscriptDto> BuildTranscriptAsync(
        Student student,
        CancellationToken ct,
        ProgramCurriculumDto? preloadedProgram = null)
    {
        var program = preloadedProgram
            ?? await _curriculumService.GetProgramCurriculumAsync(programId: student.ProgramId, ct: ct);
        var courseMap = program.Courses.ToDictionary(c => c.Id);

        var rows = await _db.EnrollmentsGrades
            .AsNoTracking()
            .Where(x => x.StudentId == student.Id)
            .OrderBy(x => x.Semester)
            .ThenBy(x => x.Id)
            .ToListAsync(ct);

        var gradeItems = new List<GradeItemDto>();
        var cpaEntries = new List<CourseGradeEntry>();
        var passedCodes = new List<string>();
        var failedCodes = new List<string>();
        var inProgressCodes = new List<string>();
        int earnedCredits = 0;
        var semStats = new Dictionary<string, (double Points, int Credits)>(StringComparer.Ordinal);
        var semOrder = new List<string>();

        foreach (var r in rows)
        {
            if (!courseMap.TryGetValue(r.CourseId, out var course))
                continue;

            gradeItems.Add(GradeToDto(r, course.Code, course.Name, course.Credits));
            cpaEntries.Add(new CourseGradeEntry(r.CourseId, course.Credits, r.Gpa4, r.Status));

            if (r.Status == "passed")
            {
                if (!passedCodes.Contains(course.Code))
                {
                    passedCodes.Add(course.Code);
                    earnedCredits += course.Credits;
                }
            }
            else if (r.Status == "failed")
            {
                if (!failedCodes.Contains(course.Code))
                    failedCodes.Add(course.Code);
            }
            else if (r.Status == "in_progress")
            {
                if (!inProgressCodes.Contains(course.Code))
                    inProgressCodes.Add(course.Code);
            }

            if (r.Gpa4.HasValue && r.Status is "passed" or "failed")
            {
                var pts = (double)r.Gpa4.Value * course.Credits;
                if (!semStats.TryGetValue(r.Semester, out var bucket))
                {
                    semOrder.Add(r.Semester);
                    bucket = (0.0, 0);
                }
                semStats[r.Semester] = (bucket.Points + pts, bucket.Credits + course.Credits);
            }
        }

        var cpa = PortalRules.CalculateCumulativeCpa(cpaEntries);
        var passedSet = passedCodes.ToHashSet(StringComparer.Ordinal);
        var activeFailed = failedCodes.Where(code => !passedSet.Contains(code)).ToList();

        var gpaHistory = semOrder
            .Where(sem => semStats[sem].Credits > 0)
            .Select(sem => new GpaHistoryItemDto(
                sem,
                Math.Round(semStats[sem].Points / semStats[sem].Credits, 2, MidpointRounding.AwayFromZero),
                semStats[sem].Credits))
            .ToList();

        return new StudentTranscriptDto(
            student.StudentCode,
            student.FullName,
            program.Id,
            program.Code,
            cpa,
            earnedCredits,
            program.TotalRequiredCredits,
            passedCodes,
            activeFailed,
            inProgressCodes,
            gradeItems,
            gpaHistory);
    }

    public async Task<StudentProfileDto> GetProfileAsync(int userId, CancellationToken ct = default)
    {
        var student = await RequireStudentAsync(userId, ct);
        var program = await _curriculumService.GetProgramCurriculumAsync(programId: student.ProgramId, ct: ct);

        return new StudentProfileDto(
            student.Id,
            student.StudentCode,
            student.FullName,
            student.ClassName,
            student.Cohort,
            program.Id,
            program.Code,
            program.Name,
            student.Email,
            student.Phone,
            student.AdvisorName,
            student.BankAccountMasked);
    }

    public async Task<StudentProfileDto> UpdateProfileAsync(int userId, UpdateProfileRequest payload, CancellationToken ct = default)
    {
        var student = await RequireStudentAsync(userId, ct);
        if (payload.Email is not null)
            student.Email = string.IsNullOrWhiteSpace(payload.Email) ? null : payload.Email.Trim();
        if (payload.Phone is not null)
            student.Phone = string.IsNullOrWhiteSpace(payload.Phone) ? null : payload.Phone.Trim();
        await _db.SaveChangesAsync(ct);

        return await GetProfileAsync(userId, ct);
    }

    public async Task<StudentTranscriptDto> GetStudentTranscriptAsync(int userId, CancellationToken ct = default)
    {
        var student = await RequireStudentAsync(userId, ct);
        return await BuildTranscriptAsync(student, ct);
    }

    public async Task<List<ScheduleItemDto>> GetSchedulesAsync(
        int userId,
        string? semester = null,
        CancellationToken ct = default)
    {
        var student = await RequireStudentAsync(userId, ct);
        var courseMap = await _curriculumService.GetCoursesByIdMapAsync(student.ProgramId, ct);

        var query = _db.Schedules
            .AsNoTracking()
            .Where(x => x.ProgramId == student.ProgramId);

        if (!string.IsNullOrWhiteSpace(semester))
        {
            var sem = semester.Trim();
            query = query.Where(x => x.Semester == sem);
        }

        var rows = await query.ToListAsync(ct);

        return rows
            .Where(s => courseMap.ContainsKey(s.CourseId))
            .OrderByDescending(s => s.Semester)
            .ThenBy(s => s.ExamDate ?? DateOnly.MaxValue)
            .ThenBy(s => PortalRules.NormalizeDayOfWeekOrder(s.DayOfWeek))
            .Select(s => ScheduleToDto(s, courseMap[s.CourseId].Code, courseMap[s.CourseId].Name))
            .ToList();
    }

    public async Task<List<AnnouncementDto>> GetAnnouncementsAsync(int limit = 20, CancellationToken ct = default)
    {
        var rows = await _db.Announcements
            .AsNoTracking()
            .OrderByDescending(x => x.IsPinned)
            .ThenByDescending(x => x.PublishedAt)
            .Take(limit)
            .ToListAsync(ct);

        return rows
            .Select(a => new AnnouncementDto(a.Id, a.Title, a.Category, a.Content, a.IsPinned, a.PublishedAt))
            .ToList();
    }

    public async Task<AnnouncementDto> CreateAnnouncementAsync(CreateAnnouncementRequest payload, CancellationToken ct = default)
    {
        var item = new Announcement
        {
            Title = payload.Title.Trim(),
            Category = string.IsNullOrWhiteSpace(payload.Category) ? "Đào tạo" : payload.Category.Trim(),
            Content = payload.Content.Trim(),
            IsPinned = payload.IsPinned,
            PublishedAt = DateTimeOffset.UtcNow,
        };
        _db.Announcements.Add(item);
        await _db.SaveChangesAsync(ct);

        return new AnnouncementDto(item.Id, item.Title, item.Category, item.Content, item.IsPinned, item.PublishedAt);
    }

    public async Task<AnnouncementDto> UpdateAnnouncementAdminAsync(int announcementId, UpdateAnnouncementRequest payload, CancellationToken ct = default)
    {
        var item = await _db.Announcements.FirstOrDefaultAsync(x => x.Id == announcementId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy thông báo.");

        if (payload.Title is not null) item.Title = payload.Title.Trim();
        if (payload.Category is not null) item.Category = payload.Category.Trim();
        if (payload.Content is not null) item.Content = payload.Content.Trim();
        if (payload.IsPinned.HasValue) item.IsPinned = payload.IsPinned.Value;

        await _db.SaveChangesAsync(ct);
        return new AnnouncementDto(item.Id, item.Title, item.Category, item.Content, item.IsPinned, item.PublishedAt);
    }

    public async Task DeleteAnnouncementAdminAsync(int announcementId, CancellationToken ct = default)
    {
        var item = await _db.Announcements.FirstOrDefaultAsync(x => x.Id == announcementId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy thông báo.");

        _db.Announcements.Remove(item);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<List<TuitionDto>> GetTuitionsAsync(int userId, CancellationToken ct = default)
    {
        var student = await RequireStudentAsync(userId, ct);
        var rows = await _db.Tuitions
            .AsNoTracking()
            .Where(x => x.StudentId == student.Id)
            .OrderByDescending(x => x.Semester)
            .ToListAsync(ct);

        return rows
            .Select(t => new TuitionDto(t.Id, t.Semester, t.AmountDue, t.AmountPaid, t.Status, t.DueDate))
            .ToList();
    }

    public async Task<DashboardDto> GetDashboardAsync(int userId, CancellationToken ct = default)
    {
        var student = await RequireStudentAsync(userId, ct);
        var program = await _curriculumService.GetProgramCurriculumAsync(programId: student.ProgramId, ct: ct);
        var courseMap = program.Courses.ToDictionary(c => c.Id);

        var profile = new StudentProfileDto(
            student.Id,
            student.StudentCode,
            student.FullName,
            student.ClassName,
            student.Cohort,
            program.Id,
            program.Code,
            program.Name,
            student.Email,
            student.Phone,
            student.AdvisorName,
            student.BankAccountMasked);

        var transcript = await BuildTranscriptAsync(student, ct, program);

        var scheduleRows = await _db.Schedules
            .AsNoTracking()
            .Where(x => x.ProgramId == student.ProgramId)
            .ToListAsync(ct);

        var inProgressSet = transcript.InProgressCodes.ToHashSet(StringComparer.Ordinal);
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
        var upcomingSchedules = scheduleRows
            .Where(s => courseMap.ContainsKey(s.CourseId))
            .OrderBy(s => PortalRules.IsPastExam(s.ScheduleType, s.ExamDate, today) ? 1 : 0)
            .ThenByDescending(s => s.Semester)
            .ThenByDescending(s => inProgressSet.Contains(courseMap[s.CourseId].Code))
            .ThenBy(s => s.ExamDate ?? DateOnly.MaxValue)
            .ThenBy(s => PortalRules.NormalizeDayOfWeekOrder(s.DayOfWeek))
            .ThenBy(s => s.Id)
            .Take(5)
            .Select(s => ScheduleToDto(s, courseMap[s.CourseId].Code, courseMap[s.CourseId].Name))
            .ToList();

        var announcements = await GetAnnouncementsAsync(limit: 5, ct);

        string? warning = null;
        if (transcript.FailedCodes.Count > 0)
        {
            warning = $"Bạn hiện có {transcript.FailedCodes.Count} học phần chưa đạt ({string.Join(", ", transcript.FailedCodes)}). Nên ưu tiên đăng ký học lại.";
        }

        return new DashboardDto(
            profile,
            transcript.Cpa,
            transcript.EarnedCredits,
            transcript.TotalRequiredCredits,
            transcript.InProgressCodes.Count,
            transcript.FailedCodes.Count,
            warning,
            announcements,
            upcomingSchedules,
            transcript.GpaHistory);
    }

    public async Task<List<AdminStudentDto>> ListStudentsAdminAsync(CancellationToken ct = default)
    {
        var students = await _db.Students
            .AsNoTracking()
            .OrderBy(x => x.StudentCode)
            .ToListAsync(ct);

        var programCodes = await _db.Programs
            .AsNoTracking()
            .ToDictionaryAsync(x => x.Id, x => x.Code, ct);

        return students
            .Select(s => new AdminStudentDto(
                s.Id,
                s.StudentCode,
                s.FullName,
                s.ClassName,
                s.Cohort,
                programCodes.GetValueOrDefault(s.ProgramId),
                s.Email,
                s.Phone))
            .ToList();
    }

    public async Task<AdminStudentDto> CreateStudentAdminAsync(AdminCreateStudentRequest payload, CancellationToken ct = default)
    {
        var studentCode = payload.StudentCode.Trim();
        if (await _db.Students.AnyAsync(x => x.StudentCode == studentCode, ct))
        {
            throw new ApiException(StatusCodes.Status409Conflict, $"Mã sinh viên {studentCode} đã tồn tại.");
        }

        var program = await _curriculumService.GetProgramCurriculumAsync(programCode: payload.ProgramCode.Trim(), ct: ct);

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var userInfo = await _authService.CreateUserAsync(new RegisterUserRequest
        {
            Username = studentCode,
            Password = payload.Password,
            Role = Roles.Student,
        }, ct);

        var created = new Student
        {
            UserId = userInfo.UserId,
            StudentCode = studentCode,
            FullName = payload.FullName.Trim(),
            ClassName = payload.ClassName.Trim(),
            Cohort = payload.Cohort.Trim(),
            ProgramId = program.Id,
            Email = string.IsNullOrWhiteSpace(payload.Email) ? null : payload.Email.Trim(),
            Phone = string.IsNullOrWhiteSpace(payload.Phone) ? null : payload.Phone.Trim(),
            AdvisorName = string.IsNullOrWhiteSpace(payload.AdvisorName) ? null : payload.AdvisorName.Trim(),
            BankAccountMasked = string.IsNullOrWhiteSpace(payload.BankAccountMasked) ? null : payload.BankAccountMasked.Trim(),
        };
        _db.Students.Add(created);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return new AdminStudentDto(
            created.Id,
            created.StudentCode,
            created.FullName,
            created.ClassName,
            created.Cohort,
            program.Code,
            created.Email,
            created.Phone);
    }

    public async Task<AdminStudentDto> UpdateStudentAdminAsync(int studentId, AdminUpdateStudentRequest payload, CancellationToken ct = default)
    {
        var student = await _db.Students.FirstOrDefaultAsync(x => x.Id == studentId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy sinh viên.");

        if (payload.FullName is not null) student.FullName = payload.FullName.Trim();
        if (payload.ClassName is not null) student.ClassName = payload.ClassName.Trim();
        if (payload.Cohort is not null) student.Cohort = payload.Cohort.Trim();
        if (!string.IsNullOrWhiteSpace(payload.ProgramCode))
        {
            var targetProgram = await _curriculumService.GetProgramCurriculumAsync(
                programCode: payload.ProgramCode.Trim(),
                ct: ct);
            student.ProgramId = targetProgram.Id;
        }
        if (payload.Email is not null) student.Email = string.IsNullOrWhiteSpace(payload.Email) ? null : payload.Email.Trim();
        if (payload.Phone is not null) student.Phone = string.IsNullOrWhiteSpace(payload.Phone) ? null : payload.Phone.Trim();
        if (payload.AdvisorName is not null) student.AdvisorName = string.IsNullOrWhiteSpace(payload.AdvisorName) ? null : payload.AdvisorName.Trim();
        if (payload.BankAccountMasked is not null) student.BankAccountMasked = string.IsNullOrWhiteSpace(payload.BankAccountMasked) ? null : payload.BankAccountMasked.Trim();

        await _db.SaveChangesAsync(ct);
        var program = await _curriculumService.GetProgramCurriculumAsync(programId: student.ProgramId, ct: ct);

        return new AdminStudentDto(
            student.Id,
            student.StudentCode,
            student.FullName,
            student.ClassName,
            student.Cohort,
            program.Code,
            student.Email,
            student.Phone);
    }

    public async Task DeleteStudentAdminAsync(int studentId, CancellationToken ct = default)
    {
        var student = await _db.Students.FirstOrDefaultAsync(x => x.Id == studentId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy sinh viên.");

        await _authService.DeleteUserAsync(student.UserId, ct);
    }

    public async Task<StudentTranscriptDto> GetStudentTranscriptAdminAsync(string studentCode, CancellationToken ct = default)
    {
        var student = await RequireStudentByCodeAsync(studentCode, ct);
        return await BuildTranscriptAsync(student, ct);
    }

    public async Task<GradeItemDto> CreateGradeAdminAsync(AdminCreateGradeRequest payload, CancellationToken ct = default)
    {
        var student = await RequireStudentByCodeAsync(payload.StudentCode, ct);
        var course = await _curriculumService.GetCourseByCodeAsync(payload.CourseCode, student.ProgramId, ct);
        var semester = payload.Semester.Trim();

        var exists = await _db.EnrollmentsGrades.AnyAsync(
            x => x.StudentId == student.Id && x.CourseId == course.Id && x.Semester == semester, ct);
        if (exists)
        {
            throw new ApiException(
                StatusCodes.Status409Conflict,
                $"Sinh viên {student.StudentCode} đã có bản ghi môn {course.Code} ở học kỳ {semester}.");
        }

        GradeCalculationResult calc;
        try
        {
            calc = PortalRules.CalculateGradeMetrics(
                payload.ProcessScore,
                payload.FinalScore,
                payload.TotalScore10,
                payload.Status);
        }
        catch (ArgumentException ex)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, ex.Message);
        }

        var created = new EnrollmentGrade
        {
            StudentId = student.Id,
            CourseId = course.Id,
            Semester = semester,
            ProcessScore = payload.ProcessScore,
            FinalScore = payload.FinalScore,
            TotalScore10 = calc.TotalScore10,
            Gpa4 = calc.Gpa4,
            LetterGrade = calc.LetterGrade,
            Status = calc.Status,
        };
        _db.EnrollmentsGrades.Add(created);
        await _db.SaveChangesAsync(ct);

        return GradeToDto(created, course.Code, course.Name, course.Credits);
    }

    /// <summary>
    /// Cập nhật điểm học phần. Hỗ trợ cập nhật từng phần: nếu không gửi <c>process_score</c>
    /// hoặc <c>final_score</c> thì giữ nguyên giá trị cũ; gửi tường minh <c>null</c> để xóa điểm
    /// (ví dụ xóa <c>final_score</c> về trạng thái <c>in_progress</c>).
    /// </summary>
    public async Task<GradeItemDto> UpdateGradeAdminAsync(int gradeId, AdminUpdateGradeRequest payload, CancellationToken ct = default)
    {
        var grade = await _db.EnrollmentsGrades.FirstOrDefaultAsync(x => x.Id == gradeId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy bản ghi điểm.");

        var course = await _curriculumService.GetCourseByIdAsync(grade.CourseId, ct);
        var newProcess = payload.HasProcessScore ? payload.ProcessScore : grade.ProcessScore;
        var newFinal = payload.HasFinalScore ? payload.FinalScore : grade.FinalScore;

        GradeCalculationResult calc;
        try
        {
            calc = PortalRules.CalculateGradeMetrics(
                newProcess,
                newFinal,
                payload.TotalScore10,
                payload.Status);
        }
        catch (ArgumentException ex)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, ex.Message);
        }

        grade.ProcessScore = newProcess;
        grade.FinalScore = newFinal;
        grade.TotalScore10 = calc.TotalScore10;
        grade.Gpa4 = calc.Gpa4;
        grade.LetterGrade = calc.LetterGrade;
        grade.Status = calc.Status;
        await _db.SaveChangesAsync(ct);

        return GradeToDto(grade, course.Code, course.Name, course.Credits);
    }

    public async Task DeleteGradeAdminAsync(int gradeId, CancellationToken ct = default)
    {
        var grade = await _db.EnrollmentsGrades.FirstOrDefaultAsync(x => x.Id == gradeId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy bản ghi điểm.");

        _db.EnrollmentsGrades.Remove(grade);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<List<ScheduleItemDto>> ListSchedulesAdminAsync(
        string? programCode = null,
        string? semester = null,
        string? scheduleType = null,
        CancellationToken ct = default)
    {
        var query = _db.Schedules.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(programCode))
        {
            var program = await _curriculumService.GetProgramCurriculumAsync(programCode: programCode.Trim(), ct: ct);
            query = query.Where(x => x.ProgramId == program.Id);
        }
        if (!string.IsNullOrWhiteSpace(semester))
        {
            var sem = semester.Trim();
            query = query.Where(x => x.Semester == sem);
        }
        if (!string.IsNullOrWhiteSpace(scheduleType))
        {
            var st = scheduleType.Trim();
            query = query.Where(x => x.ScheduleType == st);
        }

        var rows = await query
            .OrderByDescending(x => x.Semester)
            .ThenBy(x => x.ScheduleType)
            .ThenBy(x => x.Id)
            .ToListAsync(ct);

        var courseIds = rows.Select(x => x.CourseId).Distinct().ToList();
        var courseCache = courseIds.Count == 0
            ? new Dictionary<int, (string Code, string Name)>()
            : (await _db.Courses
                .AsNoTracking()
                .Where(x => courseIds.Contains(x.Id))
                .Select(x => new { x.Id, x.Code, x.Name })
                .ToListAsync(ct))
                .ToDictionary(x => x.Id, x => (x.Code, x.Name));

        return rows
            .Where(r => courseCache.ContainsKey(r.CourseId))
            .Select(r => ScheduleToDto(r, courseCache[r.CourseId].Code, courseCache[r.CourseId].Name))
            .ToList();
    }

    public async Task<ScheduleItemDto> CreateScheduleAdminAsync(AdminCreateScheduleRequest payload, CancellationToken ct = default)
    {
        var program = await _curriculumService.GetProgramCurriculumAsync(programCode: payload.ProgramCode.Trim(), ct: ct);
        var course = await _curriculumService.GetCourseByCodeAsync(payload.CourseCode, program.Id, ct);

        if (payload.ScheduleType == "exam" && !payload.ExamDate.HasValue)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "Lịch thi bắt buộc phải có ngày thi (exam_date).");
        }

        var semester = payload.Semester.Trim();
        var dayOfWeek = payload.DayOfWeek.Trim();
        var periodRange = payload.PeriodRange.Trim();
        var room = payload.Room.Trim();
        var lecturer = payload.Lecturer.Trim();

        await EnsureScheduleValidAndNoConflictAsync(
            semester,
            payload.ScheduleType,
            dayOfWeek,
            periodRange,
            room,
            lecturer,
            payload.ExamDate,
            excludeScheduleId: null,
            ct);

        var created = new Schedule
        {
            ProgramId = program.Id,
            CourseId = course.Id,
            Semester = semester,
            ScheduleType = payload.ScheduleType,
            DayOfWeek = dayOfWeek,
            PeriodRange = periodRange,
            Room = room,
            Lecturer = lecturer,
            ExamDate = payload.ExamDate,
        };
        _db.Schedules.Add(created);
        await _db.SaveChangesAsync(ct);

        return ScheduleToDto(created, course.Code, course.Name);
    }

    public async Task<ScheduleItemDto> UpdateScheduleAdminAsync(int scheduleId, AdminUpdateScheduleRequest payload, CancellationToken ct = default)
    {
        var schedule = await _db.Schedules.FirstOrDefaultAsync(x => x.Id == scheduleId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy lịch học / lịch thi.");

        if (payload.Semester is not null) schedule.Semester = payload.Semester.Trim();
        if (payload.ScheduleType is not null) schedule.ScheduleType = payload.ScheduleType;
        if (payload.DayOfWeek is not null) schedule.DayOfWeek = payload.DayOfWeek.Trim();
        if (payload.PeriodRange is not null) schedule.PeriodRange = payload.PeriodRange.Trim();
        if (payload.Room is not null) schedule.Room = payload.Room.Trim();
        if (payload.Lecturer is not null) schedule.Lecturer = payload.Lecturer.Trim();
        if (payload.HasExamDate) schedule.ExamDate = payload.ExamDate;

        if (schedule.ScheduleType == "exam" && !schedule.ExamDate.HasValue)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "Lịch thi bắt buộc phải có ngày thi (exam_date).");
        }

        await EnsureScheduleValidAndNoConflictAsync(
            schedule.Semester,
            schedule.ScheduleType,
            schedule.DayOfWeek,
            schedule.PeriodRange,
            schedule.Room,
            schedule.Lecturer,
            schedule.ExamDate,
            excludeScheduleId: schedule.Id,
            ct);

        await _db.SaveChangesAsync(ct);
        var course = await _curriculumService.GetCourseByIdAsync(schedule.CourseId, ct);
        return ScheduleToDto(schedule, course.Code, course.Name);
    }

    public async Task DeleteScheduleAdminAsync(int scheduleId, CancellationToken ct = default)
    {
        var schedule = await _db.Schedules.FirstOrDefaultAsync(x => x.Id == scheduleId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy lịch học / lịch thi.");

        _db.Schedules.Remove(schedule);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<List<AdminTuitionDto>> ListTuitionsAdminAsync(
        string? studentCode = null,
        string? semester = null,
        string? statusFilter = null,
        CancellationToken ct = default)
    {
        var query = _db.Tuitions.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(studentCode))
        {
            var student = await RequireStudentByCodeAsync(studentCode, ct);
            query = query.Where(x => x.StudentId == student.Id);
        }
        if (!string.IsNullOrWhiteSpace(semester))
        {
            var sem = semester.Trim();
            query = query.Where(x => x.Semester == sem);
        }
        if (!string.IsNullOrWhiteSpace(statusFilter))
        {
            var st = statusFilter.Trim();
            query = query.Where(x => x.Status == st);
        }

        var rows = await query
            .OrderByDescending(x => x.Semester)
            .ThenByDescending(x => x.Id)
            .ToListAsync(ct);

        var studentIds = rows.Select(x => x.StudentId).Distinct().ToList();
        var students = studentIds.Count == 0
            ? new Dictionary<int, Student>()
            : await _db.Students.AsNoTracking()
                .Where(x => studentIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, ct);

        return rows
            .Where(r => students.ContainsKey(r.StudentId))
            .Select(r => TuitionToAdminDto(r, students[r.StudentId]))
            .ToList();
    }

    public async Task<AdminTuitionDto> CreateTuitionAdminAsync(AdminCreateTuitionRequest payload, CancellationToken ct = default)
    {
        var student = await RequireStudentByCodeAsync(payload.StudentCode, ct);

        string computedStatus;
        try
        {
            computedStatus = PortalRules.ResolveTuitionStatus(payload.AmountDue, payload.AmountPaid);
        }
        catch (ArgumentException ex)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, ex.Message);
        }

        var created = new Tuition
        {
            StudentId = student.Id,
            Semester = payload.Semester.Trim(),
            AmountDue = payload.AmountDue,
            AmountPaid = payload.AmountPaid,
            Status = computedStatus,
            DueDate = payload.DueDate,
        };
        _db.Tuitions.Add(created);
        await _db.SaveChangesAsync(ct);

        return TuitionToAdminDto(created, student);
    }

    public async Task<AdminTuitionDto> UpdateTuitionAdminAsync(int tuitionId, AdminUpdateTuitionRequest payload, CancellationToken ct = default)
    {
        var tuition = await _db.Tuitions.FirstOrDefaultAsync(x => x.Id == tuitionId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy khoản học phí.");

        var newDue = payload.AmountDue ?? tuition.AmountDue;
        var newPaid = payload.AmountPaid ?? tuition.AmountPaid;

        string newStatus;
        try
        {
            newStatus = PortalRules.ResolveTuitionStatus(newDue, newPaid);
        }
        catch (ArgumentException ex)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, ex.Message);
        }

        tuition.AmountDue = newDue;
        tuition.AmountPaid = newPaid;
        tuition.Status = newStatus;
        if (payload.DueDate.HasValue) tuition.DueDate = payload.DueDate;

        await _db.SaveChangesAsync(ct);

        var student = await _db.Students.AsNoTracking().FirstOrDefaultAsync(x => x.Id == tuition.StudentId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy hồ sơ sinh viên.");

        return TuitionToAdminDto(tuition, student);
    }

    public async Task DeleteTuitionAdminAsync(int tuitionId, CancellationToken ct = default)
    {
        var tuition = await _db.Tuitions.FirstOrDefaultAsync(x => x.Id == tuitionId, ct)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy khoản học phí.");

        _db.Tuitions.Remove(tuition);
        await _db.SaveChangesAsync(ct);
    }
}
