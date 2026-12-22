namespace CoreApi.Modules.Curriculum;

public sealed class CoursePrerequisite
{
    public int CourseId { get; set; }
    public int PrerequisiteCourseId { get; set; }
}
