using CoreApi.Modules.Auth;
using CoreApi.Modules.Curriculum;
using CoreApi.Modules.Portal;
using Microsoft.EntityFrameworkCore;

namespace CoreApi.Shared;

public sealed class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<ProgramEntity> Programs => Set<ProgramEntity>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<CoursePrerequisite> CoursePrerequisites => Set<CoursePrerequisite>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<EnrollmentGrade> EnrollmentsGrades => Set<EnrollmentGrade>();
    public DbSet<Schedule> Schedules => Set<Schedule>();
    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<Tuition> Tuitions => Set<Tuition>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(e =>
        {
            e.ToTable("users");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Username).HasColumnName("username").HasMaxLength(50).IsRequired();
            e.HasIndex(x => x.Username).IsUnique();
            e.Property(x => x.PasswordHash).HasColumnName("password_hash").HasMaxLength(255).IsRequired();
            e.Property(x => x.Role).HasColumnName("role").HasMaxLength(20).HasDefaultValue("student").IsRequired();
            e.Property(x => x.IsActive).HasColumnName("is_active").HasDefaultValue(true).IsRequired();
            e.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();
        });

        modelBuilder.Entity<ProgramEntity>(e =>
        {
            e.ToTable("programs");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Code).HasColumnName("code").HasMaxLength(30).IsRequired();
            e.HasIndex(x => x.Code).IsUnique();
            e.Property(x => x.Name).HasColumnName("name").HasMaxLength(200).IsRequired();
            e.Property(x => x.TotalRequiredCredits).HasColumnName("total_required_credits").HasDefaultValue(150);
            e.Property(x => x.MaxCreditsPerTerm).HasColumnName("max_credits_per_term").HasDefaultValue(22);
            e.Property(x => x.MinCreditsPerTerm).HasColumnName("min_credits_per_term").HasDefaultValue(14);
        });

        modelBuilder.Entity<Course>(e =>
        {
            e.ToTable("courses");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.ProgramId).HasColumnName("program_id").IsRequired();
            e.Property(x => x.Code).HasColumnName("code").HasMaxLength(30).IsRequired();
            e.HasIndex(x => new { x.ProgramId, x.Code }).IsUnique();
            e.Property(x => x.Name).HasColumnName("name").HasMaxLength(200).IsRequired();
            e.Property(x => x.Credits).HasColumnName("credits").IsRequired();
            e.Property(x => x.RecommendedSemester).HasColumnName("recommended_semester").IsRequired();
            e.Property(x => x.IsRequired).HasColumnName("is_required").HasDefaultValue(true);
            e.Property(x => x.Category).HasColumnName("category").HasMaxLength(60).HasDefaultValue("Chuyên ngành");
            e.HasOne<ProgramEntity>().WithMany().HasForeignKey(x => x.ProgramId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CoursePrerequisite>(e =>
        {
            e.ToTable("course_prerequisites");
            e.HasKey(x => new { x.CourseId, x.PrerequisiteCourseId });
            e.Property(x => x.CourseId).HasColumnName("course_id");
            e.Property(x => x.PrerequisiteCourseId).HasColumnName("prerequisite_course_id");
            e.HasOne<Course>().WithMany().HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<Course>().WithMany().HasForeignKey(x => x.PrerequisiteCourseId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Student>(e =>
        {
            e.ToTable("students");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
            e.HasIndex(x => x.UserId).IsUnique();
            e.Property(x => x.StudentCode).HasColumnName("student_code").HasMaxLength(30).IsRequired();
            e.HasIndex(x => x.StudentCode).IsUnique();
            e.Property(x => x.FullName).HasColumnName("full_name").HasMaxLength(150).IsRequired();
            e.Property(x => x.ClassName).HasColumnName("class_name").HasMaxLength(50).IsRequired();
            e.Property(x => x.Cohort).HasColumnName("cohort").HasMaxLength(20).IsRequired();
            e.Property(x => x.ProgramId).HasColumnName("program_id").IsRequired();
            e.Property(x => x.Email).HasColumnName("email").HasMaxLength(150);
            e.Property(x => x.Phone).HasColumnName("phone").HasMaxLength(30);
            e.Property(x => x.AdvisorName).HasColumnName("advisor_name").HasMaxLength(150);
            e.Property(x => x.BankAccountMasked).HasColumnName("bank_account_masked").HasMaxLength(60);
            e.HasOne<User>().WithOne().HasForeignKey<Student>(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<ProgramEntity>().WithMany().HasForeignKey(x => x.ProgramId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<EnrollmentGrade>(e =>
        {
            e.ToTable("enrollments_grades");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.StudentId).HasColumnName("student_id").IsRequired();
            e.Property(x => x.CourseId).HasColumnName("course_id").IsRequired();
            e.Property(x => x.Semester).HasColumnName("semester").HasMaxLength(20).IsRequired();
            e.HasIndex(x => new { x.StudentId, x.CourseId, x.Semester }).IsUnique();
            e.Property(x => x.ProcessScore).HasColumnName("process_score").HasPrecision(4, 2);
            e.Property(x => x.FinalScore).HasColumnName("final_score").HasPrecision(4, 2);
            e.Property(x => x.TotalScore10).HasColumnName("total_score_10").HasPrecision(4, 2);
            e.Property(x => x.Gpa4).HasColumnName("gpa_4").HasPrecision(3, 2);
            e.Property(x => x.LetterGrade).HasColumnName("letter_grade").HasMaxLength(5);
            e.Property(x => x.Status).HasColumnName("status").HasMaxLength(20).IsRequired();
            e.HasOne<Student>().WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<Course>().WithMany().HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Schedule>(e =>
        {
            e.ToTable("schedules");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.ProgramId).HasColumnName("program_id");
            e.Property(x => x.CourseId).HasColumnName("course_id").IsRequired();
            e.Property(x => x.Semester).HasColumnName("semester").HasMaxLength(20).IsRequired();
            e.Property(x => x.ScheduleType).HasColumnName("schedule_type").HasMaxLength(20).IsRequired();
            e.Property(x => x.DayOfWeek).HasColumnName("day_of_week").HasMaxLength(20).IsRequired();
            e.Property(x => x.PeriodRange).HasColumnName("period_range").HasMaxLength(40).IsRequired();
            e.Property(x => x.Room).HasColumnName("room").HasMaxLength(50).IsRequired();
            e.Property(x => x.Lecturer).HasColumnName("lecturer").HasMaxLength(120).IsRequired();
            e.Property(x => x.ExamDate).HasColumnName("exam_date");
            e.HasOne<ProgramEntity>().WithMany().HasForeignKey(x => x.ProgramId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<Course>().WithMany().HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Announcement>(e =>
        {
            e.ToTable("announcements");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Title).HasColumnName("title").HasMaxLength(255).IsRequired();
            e.Property(x => x.Category).HasColumnName("category").HasMaxLength(60).IsRequired();
            e.Property(x => x.Content).HasColumnName("content").IsRequired();
            e.Property(x => x.IsPinned).HasColumnName("is_pinned").HasDefaultValue(false);
            e.Property(x => x.PublishedAt).HasColumnName("published_at").IsRequired();
        });

        modelBuilder.Entity<Tuition>(e =>
        {
            e.ToTable("tuitions");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.StudentId).HasColumnName("student_id").IsRequired();
            e.Property(x => x.Semester).HasColumnName("semester").HasMaxLength(20).IsRequired();
            e.Property(x => x.AmountDue).HasColumnName("amount_due").IsRequired();
            e.Property(x => x.AmountPaid).HasColumnName("amount_paid").HasDefaultValue(0L).IsRequired();
            e.Property(x => x.Status).HasColumnName("status").HasMaxLength(20).IsRequired();
            e.Property(x => x.DueDate).HasColumnName("due_date");
            e.HasOne<Student>().WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
