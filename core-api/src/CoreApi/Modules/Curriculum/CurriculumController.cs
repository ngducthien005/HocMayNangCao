using CoreApi.Shared;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CoreApi.Modules.Curriculum;

[ApiController]
[Route("api/v1/curriculum")]
public sealed class CurriculumController : ControllerBase
{
    private readonly CurriculumService _service;

    public CurriculumController(CurriculumService service)
    {
        _service = service;
    }

    [HttpPost("courses")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CourseDto>> CreateCourse([FromBody] CreateCourseRequest payload, CancellationToken ct)
    {
        var created = await _service.CreateCourseAsync(payload, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPatch("courses/{courseId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CourseDto>> UpdateCourse(int courseId, [FromBody] UpdateCourseRequest payload, CancellationToken ct)
    {
        var updated = await _service.UpdateCourseAsync(courseId, payload, ct);
        return Ok(updated);
    }

    [HttpDelete("courses/{courseId:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> DeleteCourse(int courseId, CancellationToken ct)
    {
        await _service.DeleteCourseAsync(courseId, ct);
        return NoContent();
    }

    [HttpPost("prerequisites")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<PrerequisiteResponse>> AddPrerequisite([FromBody] PrerequisiteRequest payload, CancellationToken ct)
    {
        var created = await _service.AddPrerequisiteAsync(payload, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpDelete("prerequisites")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> RemovePrerequisite(
        [FromQuery(Name = "course_code")] string courseCode,
        [FromQuery(Name = "prerequisite_code")] string prerequisiteCode,
        CancellationToken ct)
    {
        await _service.RemovePrerequisiteAsync(courseCode, prerequisiteCode, ct);
        return NoContent();
    }

    [HttpGet("{programCode}")]
    [Authorize]
    public async Task<ActionResult<ProgramCurriculumDto>> GetCurriculum(string programCode, CancellationToken ct)
    {
        var result = await _service.GetProgramCurriculumAsync(programCode: programCode, ct: ct);
        return Ok(result);
    }
}
