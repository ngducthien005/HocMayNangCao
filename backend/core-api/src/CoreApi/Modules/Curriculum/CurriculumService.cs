using CoreApi.Shared;
using Microsoft.EntityFrameworkCore;

namespace CoreApi.Modules.Curriculum;

public sealed class CurriculumService
{
    private static readonly HashSet<string> ReservedProgramCodes = new(StringComparer.OrdinalIgnoreCase)
    {
        "PROGRAMS",
        "COURSES",
        "PREREQUISITES",
    };

    private readonly AppDbContext _db;

    public CurriculumService(AppDbContext db)
    {
        _db = db;
    }

    private static string NormalizeProgramCode(string rawCode)
    {
        var normalized = rawCode.Trim().ToUpperInvariant();
        if (ReservedProgramCodes.Contains(normalized))
        {
            throw new ApiException(
                StatusCodes.Status400BadRequest,
                $"Mã chương trình đào tạo '{normalized}' là từ khóa dành riêng của hệ thống.");
        }
        return normalized;
    }

    public async Task<List<ProgramSummaryDto>> ListProgramsAsync(CancellationToken ct = default)
    {
        var programs = await _db.Programs
            .AsNoTracking()
            .OrderBy(x => x.Id)
            .ToListAsync(ct);

        var courseCounts = await _db.Courses
            .AsNoTracking()
            .GroupBy(x => x.ProgramId)
            .Select(g => new { ProgramId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ProgramId, x => x.Count, ct);

        var studentCounts = await _db.Students
            .AsNoTracking()
            .GroupBy(x => x.ProgramId)
            .Select(g => new { ProgramId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ProgramId, x => x.Count, ct);

        return programs.Select(p => new ProgramSummaryDto(
            p.Id,
            p.Code,
            p.Name,
            p.TotalRequiredCredits,
            p.MaxCreditsPerTerm,
            p.MinCreditsPerTerm,
            courseCounts.GetValueOrDefault(p.Id),
            studentCounts.GetValueOrDefault(p.Id))).ToList();
    }

    public async Task<ProgramSummaryDto> CreateProgramAsync(CreateProgramRequest payload, CancellationToken ct = default)
    {
        var normalizedCode = NormalizeProgramCode(payload.Code);
        if (payload.MinCreditsPerTerm > payload.MaxCreditsPerTerm)
        {
            throw new ApiException(
                StatusCodes.Status400BadRequest,
                "Số tín chỉ tối thiểu mỗi kỳ không được lớn hơn số tín chỉ tối đa.");
        }

        var exists = await _db.Programs.AnyAsync(x => x.Code.ToUpper() == normalizedCode, ct);
        if (exists)
        {
            throw new ApiException(StatusCodes.Status409Conflict, $"Mã chương trình đào tạo {normalizedCode} đã tồn tại.");
        }

        var created = new ProgramEntity
        {
            Code = normalizedCode,
            Name = payload.Name.Trim(),
            TotalRequiredCredits = payload.TotalRequiredCredits,
            MaxCreditsPerTerm = payload.MaxCreditsPerTerm,
            MinCreditsPerTerm = payload.MinCreditsPerTerm,
        };
        _db.Programs.Add(created);
        await _db.SaveChangesAsync(ct);

        return new ProgramSummaryDto(
            created.Id,
            created.Code,
            created.Name,
            created.TotalRequiredCredits,
            created.MaxCreditsPerTerm,
            created.MinCreditsPerTerm,
            0,
            0);
    }

    public async Task<ProgramSummaryDto> UpdateProgramAsync(
        int programId,
        UpdateProgramRequest payload,
        CancellationToken ct = default)
    {
        var program = await _db.Programs.FirstOrDefaultAsync(x => x.Id == programId, ct);
        if (program is null)
        {
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy chương trình đào tạo.");
        }

        if (payload.Code is not null)
        {
            var normalizedCode = NormalizeProgramCode(payload.Code);
            var duplicate = await _db.Programs.AnyAsync(
                x => x.Id != programId && x.Code.ToUpper() == normalizedCode, ct);
            if (duplicate)
            {
                throw new ApiException(
                    StatusCodes.Status409Conflict,
                    $"Mã chương trình đào tạo {normalizedCode} đã tồn tại.");
            }
            program.Code = normalizedCode;
        }

        if (payload.Name is not null) program.Name = payload.Name.Trim();
        if (payload.TotalRequiredCredits.HasValue) program.TotalRequiredCredits = payload.TotalRequiredCredits.Value;
        if (payload.MaxCreditsPerTerm.HasValue) program.MaxCreditsPerTerm = payload.MaxCreditsPerTerm.Value;
        if (payload.MinCreditsPerTerm.HasValue) program.MinCreditsPerTerm = payload.MinCreditsPerTerm.Value;

        if (program.MinCreditsPerTerm > program.MaxCreditsPerTerm)
        {
            throw new ApiException(
                StatusCodes.Status400BadRequest,
                "Số tín chỉ tối thiểu mỗi kỳ không được lớn hơn số tín chỉ tối đa.");
        }

        await _db.SaveChangesAsync(ct);

        var courseCount = await _db.Courses.AsNoTracking().CountAsync(x => x.ProgramId == programId, ct);
        var studentCount = await _db.Students.AsNoTracking().CountAsync(x => x.ProgramId == programId, ct);

        return new ProgramSummaryDto(
            program.Id,
            program.Code,
            program.Name,
            program.TotalRequiredCredits,
            program.MaxCreditsPerTerm,
            program.MinCreditsPerTerm,
            courseCount,
            studentCount);
    }

    public async Task DeleteProgramAsync(int programId, CancellationToken ct = default)
    {
        var program = await _db.Programs.FirstOrDefaultAsync(x => x.Id == programId, ct);
        if (program is null)
        {
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy chương trình đào tạo.");
        }

        var hasStudents = await _db.Students.AnyAsync(x => x.ProgramId == programId, ct);
        if (hasStudents)
        {
            throw new ApiException(
                StatusCodes.Status409Conflict,
                "Không thể xóa CTĐT đang có sinh viên theo học. Vui lòng chuyển sinh viên sang CTĐT khác trước.");
        }

        _db.Programs.Remove(program);
        await _db.SaveChangesAsync(ct);
    }

    private async Task<CourseDto> ToCourseDtoAsync(Course course, CancellationToken ct)
    {
        var programCourses = await _db.Courses
            .AsNoTracking()
            .Where(x => x.ProgramId == course.ProgramId)
            .ToListAsync(ct);
        var idToCode = programCourses.ToDictionary(x => x.Id, x => x.Code);

        var prereqIds = await _db.CoursePrerequisites
            .AsNoTracking()
            .Where(x => x.CourseId == course.Id)
            .Select(x => x.PrerequisiteCourseId)
            .ToListAsync(ct);

        var prereqCodes = prereqIds
            .Where(idToCode.ContainsKey)
            .Select(id => idToCode[id])
            .OrderBy(c => c, StringComparer.Ordinal)
            .ToList();

        return new CourseDto(
            course.Id,
            course.Code,
            course.Name,
            course.Credits,
            course.RecommendedSemester,
            course.IsRequired,
            course.Category,
            prereqCodes);
    }

    public async Task<ProgramCurriculumDto> GetProgramCurriculumAsync(
        int? programId = null,
        string? programCode = null,
        CancellationToken ct = default)
    {
        ProgramEntity? program;
        if (programId.HasValue)
        {
            program = await _db.Programs.AsNoTracking().FirstOrDefaultAsync(x => x.Id == programId.Value, ct);
        }
        else if (string.IsNullOrWhiteSpace(programCode))
        {
            program = await _db.Programs.AsNoTracking().OrderBy(x => x.Id).FirstOrDefaultAsync(ct);
        }
        else
        {
            var targetCode = programCode.Trim();
            var upperCode = targetCode.ToUpperInvariant();
            program = await _db.Programs.AsNoTracking()
                .FirstOrDefaultAsync(x => x.Code == targetCode || x.Code == upperCode, ct);
        }

        if (program is null)
        {
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy chương trình đào tạo.");
        }

        var courses = await _db.Courses
            .AsNoTracking()
            .Where(x => x.ProgramId == program.Id)
            .OrderBy(x => x.RecommendedSemester)
            .ThenBy(x => x.Code)
            .ToListAsync(ct);

        var idToCode = courses.ToDictionary(x => x.Id, x => x.Code);
        var courseIds = courses.Select(x => x.Id).ToList();

        var prereqRows = courseIds.Count == 0
            ? new List<CoursePrerequisite>()
            : await _db.CoursePrerequisites
                .AsNoTracking()
                .Where(x => courseIds.Contains(x.CourseId))
                .ToListAsync(ct);

        var prereqMap = new Dictionary<int, List<string>>();
        foreach (var row in prereqRows)
        {
            if (idToCode.TryGetValue(row.PrerequisiteCourseId, out var code))
            {
                if (!prereqMap.TryGetValue(row.CourseId, out var list))
                {
                    list = new List<string>();
                    prereqMap[row.CourseId] = list;
                }
                list.Add(code);
            }
        }

        var courseDtos = courses.Select(c => new CourseDto(
            c.Id,
            c.Code,
            c.Name,
            c.Credits,
            c.RecommendedSemester,
            c.IsRequired,
            c.Category,
            prereqMap.TryGetValue(c.Id, out var pList)
                ? pList.OrderBy(x => x, StringComparer.Ordinal).ToList()
                : new List<string>())).ToList();

        return new ProgramCurriculumDto(
            program.Id,
            program.Code,
            program.Name,
            program.TotalRequiredCredits,
            program.MaxCreditsPerTerm,
            program.MinCreditsPerTerm,
            courseDtos);
    }

    public async Task<Dictionary<int, CourseDto>> GetCoursesByIdMapAsync(int programId, CancellationToken ct = default)
    {
        var curriculum = await GetProgramCurriculumAsync(programId: programId, ct: ct);
        return curriculum.Courses.ToDictionary(c => c.Id);
    }

    public async Task<CourseDto> GetCourseByCodeAsync(string code, int? programId = null, CancellationToken ct = default)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var query = _db.Courses.AsNoTracking().Where(x => x.Code == normalized);
        if (programId.HasValue)
        {
            query = query.Where(x => x.ProgramId == programId.Value);
        }
        var course = await query.FirstOrDefaultAsync(ct);
        if (course is null)
            throw new ApiException(StatusCodes.Status404NotFound, $"Không tìm thấy học phần {normalized}.");
        return await ToCourseDtoAsync(course, ct);
    }

    public async Task<CourseDto> GetCourseByIdAsync(int courseId, CancellationToken ct = default)
    {
        var course = await _db.Courses.AsNoTracking().FirstOrDefaultAsync(x => x.Id == courseId, ct);
        if (course is null)
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy học phần.");
        return await ToCourseDtoAsync(course, ct);
    }

    public async Task<CourseDto> CreateCourseAsync(CreateCourseRequest payload, CancellationToken ct = default)
    {
        var programCode = payload.ProgramCode.Trim();
        var upperProgramCode = programCode.ToUpperInvariant();
        var program = await _db.Programs.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Code == programCode || x.Code == upperProgramCode, ct);
        if (program is null)
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy mã CTĐT.");

        var normalizedCode = payload.Code.Trim().ToUpperInvariant();
        if (await _db.Courses.AnyAsync(x => x.ProgramId == program.Id && x.Code == normalizedCode, ct))
            throw new ApiException(StatusCodes.Status409Conflict, $"Mã học phần {normalizedCode} đã tồn tại trong CTĐT {program.Code}.");

        var created = new Course
        {
            ProgramId = program.Id,
            Code = normalizedCode,
            Name = payload.Name.Trim(),
            Credits = payload.Credits,
            RecommendedSemester = payload.RecommendedSemester,
            IsRequired = payload.IsRequired,
            Category = string.IsNullOrWhiteSpace(payload.Category) ? "Chuyên ngành" : payload.Category.Trim(),
        };
        _db.Courses.Add(created);
        await _db.SaveChangesAsync(ct);

        return new CourseDto(
            created.Id,
            created.Code,
            created.Name,
            created.Credits,
            created.RecommendedSemester,
            created.IsRequired,
            created.Category,
            new List<string>());
    }

    public async Task<CourseDto> UpdateCourseAsync(int courseId, UpdateCourseRequest payload, CancellationToken ct = default)
    {
        var course = await _db.Courses.FirstOrDefaultAsync(x => x.Id == courseId, ct);
        if (course is null)
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy học phần.");

        if (payload.Name is not null) course.Name = payload.Name.Trim();
        if (payload.Credits.HasValue) course.Credits = payload.Credits.Value;
        if (payload.RecommendedSemester.HasValue) course.RecommendedSemester = payload.RecommendedSemester.Value;
        if (payload.IsRequired.HasValue) course.IsRequired = payload.IsRequired.Value;
        if (payload.Category is not null) course.Category = payload.Category.Trim();

        await _db.SaveChangesAsync(ct);
        return await ToCourseDtoAsync(course, ct);
    }

    public async Task DeleteCourseAsync(int courseId, CancellationToken ct = default)
    {
        var course = await _db.Courses.FirstOrDefaultAsync(x => x.Id == courseId, ct);
        if (course is null)
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy học phần.");

        _db.Courses.Remove(course);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<PrerequisiteResponse> AddPrerequisiteAsync(PrerequisiteRequest payload, CancellationToken ct = default)
    {
        var courseCode = payload.CourseCode.Trim().ToUpperInvariant();
        var prereqCode = payload.PrerequisiteCode.Trim().ToUpperInvariant();

        Course? course;
        Course? prereq;
        if (!string.IsNullOrWhiteSpace(payload.ProgramCode))
        {
            var programCode = payload.ProgramCode.Trim();
            var upperProgramCode = programCode.ToUpperInvariant();
            var program = await _db.Programs.AsNoTracking()
                .FirstOrDefaultAsync(x => x.Code == programCode || x.Code == upperProgramCode, ct);
            if (program is null)
            {
                throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy mã CTĐT.");
            }
            course = await _db.Courses.AsNoTracking()
                .FirstOrDefaultAsync(x => x.ProgramId == program.Id && x.Code == courseCode, ct);
            prereq = await _db.Courses.AsNoTracking()
                .FirstOrDefaultAsync(x => x.ProgramId == program.Id && x.Code == prereqCode, ct);
        }
        else
        {
            var courseCandidates = await _db.Courses.AsNoTracking()
                .Where(x => x.Code == courseCode)
                .OrderBy(x => x.Id)
                .ToListAsync(ct);
            var prereqCandidates = await _db.Courses.AsNoTracking()
                .Where(x => x.Code == prereqCode)
                .OrderBy(x => x.Id)
                .ToListAsync(ct);

            var prereqByProgram = prereqCandidates.GroupBy(x => x.ProgramId).ToDictionary(g => g.Key, g => g.First());
            course = courseCandidates.FirstOrDefault(c => prereqByProgram.ContainsKey(c.ProgramId))
                ?? courseCandidates.FirstOrDefault();
            prereq = (course is not null && prereqByProgram.TryGetValue(course.ProgramId, out var matched))
                ? matched
                : prereqCandidates.FirstOrDefault();
        }

        if (course is null || prereq is null)
        {
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy học phần hoặc học phần tiên quyết.");
        }
        if (course.ProgramId != prereq.ProgramId)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "Hai học phần phải thuộc cùng một chương trình đào tạo.");
        }
        if (course.Id == prereq.Id)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "Học phần không thể tự làm môn tiên quyết của chính nó.");
        }

        var exists = await _db.CoursePrerequisites
            .AnyAsync(x => x.CourseId == course.Id && x.PrerequisiteCourseId == prereq.Id, ct);
        if (exists)
        {
            throw new ApiException(StatusCodes.Status409Conflict, "Quan hệ môn tiên quyết này đã tồn tại.");
        }

        var programCourseIds = await _db.Courses
            .AsNoTracking()
            .Where(x => x.ProgramId == course.ProgramId)
            .Select(x => x.Id)
            .ToListAsync(ct);
        var prereqRows = await _db.CoursePrerequisites
            .AsNoTracking()
            .Where(x => programCourseIds.Contains(x.CourseId))
            .ToListAsync(ct);

        var prereqMap = new Dictionary<int, HashSet<int>>();
        foreach (var row in prereqRows)
        {
            if (!prereqMap.TryGetValue(row.CourseId, out var set))
            {
                set = new HashSet<int>();
                prereqMap[row.CourseId] = set;
            }
            set.Add(row.PrerequisiteCourseId);
        }

        if (CurriculumGraph.CreatesPrerequisiteCycle(prereqMap, course.Id, prereq.Id))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "Không thể thêm môn tiên quyết vì sẽ tạo vòng lặp phụ thuộc.");
        }

        _db.CoursePrerequisites.Add(new CoursePrerequisite
        {
            CourseId = course.Id,
            PrerequisiteCourseId = prereq.Id,
        });
        await _db.SaveChangesAsync(ct);

        return new PrerequisiteResponse(course.Id, course.Code, prereq.Id, prereq.Code);
    }

    public async Task RemovePrerequisiteAsync(
        string courseCode,
        string prerequisiteCode,
        string? programCode = null,
        CancellationToken ct = default)
    {
        var cCode = courseCode.Trim().ToUpperInvariant();
        var pCode = prerequisiteCode.Trim().ToUpperInvariant();

        CoursePrerequisite? edge;
        if (!string.IsNullOrWhiteSpace(programCode))
        {
            var rawProgramCode = programCode.Trim();
            var upperProgramCode = rawProgramCode.ToUpperInvariant();
            var program = await _db.Programs.AsNoTracking()
                .FirstOrDefaultAsync(x => x.Code == rawProgramCode || x.Code == upperProgramCode, ct);
            if (program is null)
            {
                throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy mã CTĐT.");
            }
            var course = await _db.Courses.AsNoTracking()
                .FirstOrDefaultAsync(x => x.ProgramId == program.Id && x.Code == cCode, ct);
            var prereq = await _db.Courses.AsNoTracking()
                .FirstOrDefaultAsync(x => x.ProgramId == program.Id && x.Code == pCode, ct);
            if (course is null || prereq is null)
            {
                throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy học phần hoặc học phần tiên quyết.");
            }
            edge = await _db.CoursePrerequisites
                .FirstOrDefaultAsync(x => x.CourseId == course.Id && x.PrerequisiteCourseId == prereq.Id, ct);
        }
        else
        {
            var courseCandidates = await _db.Courses.AsNoTracking()
                .Where(x => x.Code == cCode)
                .OrderBy(x => x.Id)
                .Select(x => new { x.Id, x.ProgramId })
                .ToListAsync(ct);
            var prereqCandidates = await _db.Courses.AsNoTracking()
                .Where(x => x.Code == pCode)
                .OrderBy(x => x.Id)
                .Select(x => new { x.Id, x.ProgramId })
                .ToListAsync(ct);
            if (courseCandidates.Count == 0 || prereqCandidates.Count == 0)
            {
                throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy học phần hoặc học phần tiên quyết.");
            }
            var courseIds = courseCandidates.Select(x => x.Id).ToList();
            var prereqIds = prereqCandidates.Select(x => x.Id).ToList();
            var courseProgById = courseCandidates.ToDictionary(x => x.Id, x => x.ProgramId);
            var prereqProgById = prereqCandidates.ToDictionary(x => x.Id, x => x.ProgramId);

            var candidateEdges = await _db.CoursePrerequisites
                .Where(x => courseIds.Contains(x.CourseId) && prereqIds.Contains(x.PrerequisiteCourseId))
                .OrderBy(x => x.CourseId)
                .ThenBy(x => x.PrerequisiteCourseId)
                .ToListAsync(ct);
            edge = candidateEdges.FirstOrDefault(e =>
                courseProgById[e.CourseId] == prereqProgById[e.PrerequisiteCourseId]);
        }

        if (edge is null)
        {
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy quan hệ tiên quyết cần xóa.");
        }

        _db.CoursePrerequisites.Remove(edge);
        await _db.SaveChangesAsync(ct);
    }
}
