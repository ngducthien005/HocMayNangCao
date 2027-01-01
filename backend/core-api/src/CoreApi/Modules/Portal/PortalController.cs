using CoreApi.Shared;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CoreApi.Modules.Portal;

[ApiController]
[Route("api/v1/portal")]
public sealed class PortalController : ControllerBase
{
    private readonly PortalService _service;

    public PortalController(PortalService service)
    {
        _service = service;
    }

    [HttpGet("dashboard")]
    [Authorize]
    public async Task<ActionResult<DashboardDto>> Dashboard(CancellationToken ct)
    {
        var user = User.ToAuthUser();
        return Ok(await _service.GetDashboardAsync(user.UserId, ct));
    }

    [HttpGet("profile")]
    [Authorize]
    public async Task<ActionResult<StudentProfileDto>> Profile(CancellationToken ct)
    {
        var user = User.ToAuthUser();
        return Ok(await _service.GetProfileAsync(user.UserId, ct));
    }

    [HttpPatch("profile")]
    [Authorize]
    public async Task<ActionResult<StudentProfileDto>> UpdateProfile([FromBody] UpdateProfileRequest payload, CancellationToken ct)
    {
        var user = User.ToAuthUser();
        return Ok(await _service.UpdateProfileAsync(user.UserId, payload, ct));
    }

    [HttpGet("transcript")]
    [Authorize]
    public async Task<ActionResult<StudentTranscriptDto>> Transcript(CancellationToken ct)
    {
        var user = User.ToAuthUser();
        return Ok(await _service.GetStudentTranscriptAsync(user.UserId, ct));
    }

    [HttpGet("schedules")]
    [Authorize]
    public async Task<ActionResult<List<ScheduleItemDto>>> Schedules(
        [FromQuery(Name = "semester")] string? semester = null,
        CancellationToken ct = default)
    {
        var user = User.ToAuthUser();
        return Ok(await _service.GetSchedulesAsync(user.UserId, semester, ct));
    }

    [HttpGet("tuitions")]
    [Authorize]
    public async Task<ActionResult<List<TuitionDto>>> Tuitions(CancellationToken ct)
    {
        var user = User.ToAuthUser();
        return Ok(await _service.GetTuitionsAsync(user.UserId, ct));
    }

    [HttpGet("announcements")]
    [AllowAnonymous]
    public async Task<ActionResult<List<AnnouncementDto>>> Announcements(CancellationToken ct)
    {
        return Ok(await _service.GetAnnouncementsAsync(ct: ct));
    }

    [HttpPost("announcements")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AnnouncementDto>> CreateAnnouncement([FromBody] CreateAnnouncementRequest payload, CancellationToken ct)
    {
        var created = await _service.CreateAnnouncementAsync(payload, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPatch("announcements/{announcementId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AnnouncementDto>> UpdateAnnouncement(int announcementId, [FromBody] UpdateAnnouncementRequest payload, CancellationToken ct)
    {
        return Ok(await _service.UpdateAnnouncementAdminAsync(announcementId, payload, ct));
    }

    [HttpDelete("announcements/{announcementId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> DeleteAnnouncement(int announcementId, CancellationToken ct)
    {
        await _service.DeleteAnnouncementAdminAsync(announcementId, ct);
        return NoContent();
    }

    [HttpGet("admin/students")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<List<AdminStudentDto>>> ListStudentsAdmin(CancellationToken ct)
    {
        return Ok(await _service.ListStudentsAdminAsync(ct));
    }

    [HttpPost("admin/students")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AdminStudentDto>> CreateStudentAdmin([FromBody] AdminCreateStudentRequest payload, CancellationToken ct)
    {
        var created = await _service.CreateStudentAdminAsync(payload, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPatch("admin/students/{studentId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AdminStudentDto>> UpdateStudentAdmin(int studentId, [FromBody] AdminUpdateStudentRequest payload, CancellationToken ct)
    {
        return Ok(await _service.UpdateStudentAdminAsync(studentId, payload, ct));
    }

    [HttpDelete("admin/students/{studentId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> DeleteStudentAdmin(int studentId, CancellationToken ct)
    {
        await _service.DeleteStudentAdminAsync(studentId, ct);
        return NoContent();
    }

    [HttpGet("admin/students/{studentCode}/transcript")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<StudentTranscriptDto>> GetStudentTranscriptAdmin(string studentCode, CancellationToken ct)
    {
        return Ok(await _service.GetStudentTranscriptAdminAsync(studentCode, ct));
    }

    [HttpPost("admin/grades")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<GradeItemDto>> CreateGradeAdmin([FromBody] AdminCreateGradeRequest payload, CancellationToken ct)
    {
        var created = await _service.CreateGradeAdminAsync(payload, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    /// <summary>
    /// Cập nhật điểm học phần (hỗ trợ cập nhật từng phần: bỏ qua trường để giữ nguyên giá trị cũ, truyền null để xóa điểm).
    /// </summary>
    [HttpPatch("admin/grades/{gradeId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<GradeItemDto>> UpdateGradeAdmin(int gradeId, [FromBody] AdminUpdateGradeRequest payload, CancellationToken ct)
    {
        return Ok(await _service.UpdateGradeAdminAsync(gradeId, payload, ct));
    }

    [HttpDelete("admin/grades/{gradeId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> DeleteGradeAdmin(int gradeId, CancellationToken ct)
    {
        await _service.DeleteGradeAdminAsync(gradeId, ct);
        return NoContent();
    }

    [HttpGet("admin/schedules")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<List<ScheduleItemDto>>> ListSchedulesAdmin(
        [FromQuery(Name = "program_code")] string? programCode,
        [FromQuery(Name = "semester")] string? semester,
        [FromQuery(Name = "schedule_type")] string? scheduleType,
        CancellationToken ct)
    {
        return Ok(await _service.ListSchedulesAdminAsync(programCode, semester, scheduleType, ct));
    }

    [HttpPost("admin/schedules")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ScheduleItemDto>> CreateScheduleAdmin([FromBody] AdminCreateScheduleRequest payload, CancellationToken ct)
    {
        var created = await _service.CreateScheduleAdminAsync(payload, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPatch("admin/schedules/{scheduleId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ScheduleItemDto>> UpdateScheduleAdmin(int scheduleId, [FromBody] AdminUpdateScheduleRequest payload, CancellationToken ct)
    {
        return Ok(await _service.UpdateScheduleAdminAsync(scheduleId, payload, ct));
    }

    [HttpDelete("admin/schedules/{scheduleId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> DeleteScheduleAdmin(int scheduleId, CancellationToken ct)
    {
        await _service.DeleteScheduleAdminAsync(scheduleId, ct);
        return NoContent();
    }

    [HttpGet("admin/tuitions")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<List<AdminTuitionDto>>> ListTuitionsAdmin(
        [FromQuery(Name = "student_code")] string? studentCode,
        [FromQuery(Name = "semester")] string? semester,
        [FromQuery(Name = "status")] string? status,
        CancellationToken ct)
    {
        return Ok(await _service.ListTuitionsAdminAsync(studentCode, semester, status, ct));
    }

    [HttpPost("admin/tuitions")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AdminTuitionDto>> CreateTuitionAdmin([FromBody] AdminCreateTuitionRequest payload, CancellationToken ct)
    {
        var created = await _service.CreateTuitionAdminAsync(payload, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPatch("admin/tuitions/{tuitionId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AdminTuitionDto>> UpdateTuitionAdmin(int tuitionId, [FromBody] AdminUpdateTuitionRequest payload, CancellationToken ct)
    {
        return Ok(await _service.UpdateTuitionAdminAsync(tuitionId, payload, ct));
    }

    [HttpDelete("admin/tuitions/{tuitionId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> DeleteTuitionAdmin(int tuitionId, CancellationToken ct)
    {
        await _service.DeleteTuitionAdminAsync(tuitionId, ct);
        return NoContent();
    }
}
