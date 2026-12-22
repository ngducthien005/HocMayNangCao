using CoreApi.Shared;
using Microsoft.EntityFrameworkCore;

namespace CoreApi.Modules.Curriculum;

public sealed class CurriculumService
{
    private readonly AppDbContext _db;

    public CurriculumService(AppDbContext db)
    {
        _db = db;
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
        var targetCode = string.IsNullOrWhiteSpace(programCode) ? "CNTT-K66" : programCode.Trim();
        var program = programId.HasValue
            ? await _db.Programs.AsNoTracking().FirstOrDefaultAsync(x => x.Id == programId.Value, ct)
            : await _db.Programs.AsNoTracking().FirstOrDefaultAsync(x => x.Code == targetCode, ct);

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

    public async Task<CourseDto> GetCourseByCodeAsync(string code, CancellationToken ct = default)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var course = await _db.Courses.AsNoTracking().FirstOrDefaultAsync(x => x.Code == normalized, ct);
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
        var program = await _db.Programs.AsNoTracking().FirstOrDefaultAsync(x => x.Code == programCode, ct);
        if (program is null)
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy mã CTĐT.");

        var normalizedCode = payload.Code.Trim().ToUpperInvariant();
        if (await _db.Courses.AnyAsync(x => x.Code == normalizedCode, ct))
            throw new ApiException(StatusCodes.Status409Conflict, $"Mã học phần {normalizedCode} đã tồn tại.");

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

        var course = await _db.Courses.AsNoTracking().FirstOrDefaultAsync(x => x.Code == courseCode, ct);
        var prereq = await _db.Courses.AsNoTracking().FirstOrDefaultAsync(x => x.Code == prereqCode, ct);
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

    public async Task RemovePrerequisiteAsync(string courseCode, string prerequisiteCode, CancellationToken ct = default)
    {
        var cCode = courseCode.Trim().ToUpperInvariant();
        var pCode = prerequisiteCode.Trim().ToUpperInvariant();
        var course = await _db.Courses.AsNoTracking().FirstOrDefaultAsync(x => x.Code == cCode, ct);
        var prereq = await _db.Courses.AsNoTracking().FirstOrDefaultAsync(x => x.Code == pCode, ct);
        if (course is null || prereq is null)
        {
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy học phần hoặc học phần tiên quyết.");
        }

        var edge = await _db.CoursePrerequisites
            .FirstOrDefaultAsync(x => x.CourseId == course.Id && x.PrerequisiteCourseId == prereq.Id, ct);
        if (edge is null)
        {
            throw new ApiException(StatusCodes.Status404NotFound, "Không tìm thấy quan hệ tiên quyết cần xóa.");
        }

        _db.CoursePrerequisites.Remove(edge);
        await _db.SaveChangesAsync(ct);
    }
}
