using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using CoreApi.Modules.Auth;
using CoreApi.Modules.Curriculum;
using CoreApi.Modules.Portal;
using CoreApi.Shared;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;

namespace CoreApi.Tests;

public sealed class CoreApiFactory : WebApplicationFactory<Program>
{
    private string? _adminConnectionString;
    private string? _testConnectionString;
    private string? _testDbName;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureServices(services =>
        {
            services.RemoveAll(typeof(IDbContextOptionsConfiguration<AppDbContext>));
            services.RemoveAll(typeof(DbContextOptions<AppDbContext>));
            services.RemoveAll(typeof(DbContextOptions));
            services.RemoveAll(typeof(AppDbContext));

            var rawUrl = Environment.GetEnvironmentVariable("TEST_DATABASE_URL")
                ?? Environment.GetEnvironmentVariable("DATABASE_URL")
                ?? "postgresql://postgres:postgres@localhost:5432/student_portal_ai";
            var baseConnStr = DatabaseUrlParser.ToNpgsqlConnectionString(rawUrl);

            var adminBuilder = new NpgsqlConnectionStringBuilder(baseConnStr)
            {
                Database = "postgres",
            };
            _adminConnectionString = adminBuilder.ConnectionString;
            _testDbName = $"coreapi_test_{Guid.NewGuid():N}"[..25];

            using (var adminConn = new NpgsqlConnection(_adminConnectionString))
            {
                adminConn.Open();
                using var cmd = adminConn.CreateCommand();
                cmd.CommandText = $"CREATE DATABASE \"{_testDbName}\";";
                cmd.ExecuteNonQuery();
            }

            var testBuilder = new NpgsqlConnectionStringBuilder(baseConnStr)
            {
                Database = _testDbName,
            };
            _testConnectionString = testBuilder.ConnectionString;

            services.AddDbContext<AppDbContext>(options => options.UseNpgsql(_testConnectionString));

            using var sp = services.BuildServiceProvider();
            using var scope = sp.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Database.EnsureCreated();
            Seed(db);
        });
    }

    private static void Seed(AppDbContext db)
    {
        var prog = new ProgramEntity
        {
            Code = "CNTT-K66",
            Name = "Công nghệ thông tin (Kỹ sư)",
            TotalRequiredCredits = 150,
            MaxCreditsPerTerm = 22,
            MinCreditsPerTerm = 14,
        };
        db.Programs.Add(prog);
        db.SaveChanges();

        var admin = new User
        {
            Username = "admin",
            PasswordHash = PasswordHasher.Hash("password123"),
            Role = Roles.Admin,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
        };
        var svUser = new User
        {
            Username = "21010001",
            PasswordHash = PasswordHasher.Hash("password123"),
            Role = Roles.Student,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
        };
        db.Users.AddRange(admin, svUser);
        db.SaveChanges();

        var student = new Student
        {
            UserId = svUser.Id,
            StudentCode = "21010001",
            FullName = "Nguyễn Minh Tuấn",
            ClassName = "66IT3",
            Cohort = "K66",
            ProgramId = prog.Id,
            Email = "21010001@st.huce.edu.vn",
            Phone = "0912345678",
            AdvisorName = "TS. Trần Văn Hùng",
            BankAccountMasked = "VietinBank **** 4821",
        };
        var c1 = new Course
        {
            ProgramId = prog.Id,
            Code = "IT1010",
            Name = "Nhập môn Lập trình",
            Credits = 3,
            RecommendedSemester = 1,
            IsRequired = true,
            Category = "Cơ sở ngành",
        };
        var c2 = new Course
        {
            ProgramId = prog.Id,
            Code = "IT1020",
            Name = "Cấu trúc dữ liệu & Giải thuật",
            Credits = 3,
            RecommendedSemester = 2,
            IsRequired = true,
            Category = "Cơ sở ngành",
        };
        db.Students.Add(student);
        db.Courses.AddRange(c1, c2);
        db.SaveChanges();

        db.CoursePrerequisites.Add(new CoursePrerequisite
        {
            CourseId = c2.Id,
            PrerequisiteCourseId = c1.Id,
        });
        db.EnrollmentsGrades.Add(new EnrollmentGrade
        {
            StudentId = student.Id,
            CourseId = c1.Id,
            Semester = "2024-1",
            ProcessScore = 8.5m,
            FinalScore = 8.0m,
            TotalScore10 = 8.2m,
            Gpa4 = 3.5m,
            LetterGrade = "B+",
            Status = "passed",
        });
        db.Announcements.Add(new Announcement
        {
            Title = "Thông báo đăng ký học phần",
            Category = "Đào tạo",
            Content = "Thời gian đăng ký từ 15/12/2025.",
            IsPinned = true,
            PublishedAt = new DateTimeOffset(2025, 12, 1, 8, 0, 0, TimeSpan.Zero),
        });
        db.Tuitions.Add(new Tuition
        {
            StudentId = student.Id,
            Semester = "2025-1",
            AmountDue = 8450000,
            AmountPaid = 8450000,
            Status = "paid",
            DueDate = new DateOnly(2025, 10, 30),
        });
        db.SaveChanges();
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing && !string.IsNullOrEmpty(_adminConnectionString) && !string.IsNullOrEmpty(_testDbName))
        {
            NpgsqlConnection.ClearAllPools();
            try
            {
                using var adminConn = new NpgsqlConnection(_adminConnectionString);
                adminConn.Open();
                using var cmd = adminConn.CreateCommand();
                cmd.CommandText = $"DROP DATABASE IF EXISTS \"{_testDbName}\" WITH (FORCE);";
                cmd.ExecuteNonQuery();
            }
            catch
            {
                // Best-effort cleanup for temporary test database
            }
            _testDbName = null;
        }
    }
}

public sealed class CoreApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
    };

    private static async Task<string> LoginAsync(HttpClient client, string username, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new { username, password });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        return doc.RootElement.GetProperty("access_token").GetString()!;
    }

    private static JsonDocument DecodeJwtPayload(string jwt)
    {
        var part = jwt.Split('.')[1];
        part = part.Replace('-', '+').Replace('_', '/');
        while (part.Length % 4 != 0) part += "=";
        return JsonDocument.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(part)));
    }

    [Fact]
    public async Task Health_ReturnsOkAndRequestHeaders()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();

        var resp = await client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.True(resp.Headers.Contains("X-Request-ID"));
        Assert.True(resp.Headers.Contains("X-Process-Time-Ms"));

        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        Assert.Equal("ok", doc.RootElement.GetProperty("status").GetString());
        Assert.Equal("core-api", doc.RootElement.GetProperty("service").GetString());
    }

    [Fact]
    public async Task Auth_LoginJwtClaims_Me_ChangePassword_AndRbac()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();

        // Thiếu token -> 401
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/auth/me")).StatusCode);

        var svToken = await LoginAsync(client, "21010001", "password123");
        using (var payload = DecodeJwtPayload(svToken))
        {
            Assert.Equal("21010001", payload.RootElement.GetProperty("sub").GetString());
            Assert.Equal("student", payload.RootElement.GetProperty("role").GetString());
            Assert.Equal(JsonValueKind.Number, payload.RootElement.GetProperty("uid").ValueKind);
        }

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", svToken);
        var meResp = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);

        // Sinh viên không được gọi endpoint admin -> 403
        var forbidResp = await client.GetAsync("/api/v1/portal/admin/students");
        Assert.Equal(HttpStatusCode.Forbidden, forbidResp.StatusCode);

        // Đổi mật khẩu
        var chgResp = await client.PostAsJsonAsync(
            "/api/v1/auth/change-password",
            new { old_password = "password123", new_password = "newpass456" });
        Assert.Equal(HttpStatusCode.OK, chgResp.StatusCode);

        var oldLogin = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new { username = "21010001", password = "password123" });
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);

        var newToken = await LoginAsync(client, "21010001", "newpass456");
        Assert.NotEmpty(newToken);
    }

    [Fact]
    public async Task Curriculum_CrudAndCycleDetection_Work()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();
        var adminToken = await LoginAsync(client, "admin", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var currResp = await client.GetAsync("/api/v1/curriculum/CNTT-K66");
        Assert.Equal(HttpStatusCode.OK, currResp.StatusCode);
        using (var doc = JsonDocument.Parse(await currResp.Content.ReadAsStringAsync()))
        {
            Assert.Equal(2, doc.RootElement.GetProperty("courses").GetArrayLength());
        }

        // Thêm học phần mới IT2010
        var createResp = await client.PostAsJsonAsync("/api/v1/curriculum/courses", new
        {
            program_code = "CNTT-K66",
            code = "IT2010",
            name = "Cơ sở dữ liệu",
            credits = 3,
            recommended_semester = 3,
            is_required = true,
            category = "Cơ sở ngành",
        });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        using var createdDoc = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync());
        var courseId = createdDoc.RootElement.GetProperty("id").GetInt32();

        // Thêm tiên quyết hợp lệ: IT2010 cần IT1020
        var okEdge = await client.PostAsJsonAsync("/api/v1/curriculum/prerequisites", new
        {
            course_code = "IT2010",
            prerequisite_code = "IT1020",
        });
        Assert.Equal(HttpStatusCode.Created, okEdge.StatusCode);

        // Chặn chu trình: IT1010 cần IT2010 (IT2010 -> IT1020 -> IT1010)
        var cycleEdge = await client.PostAsJsonAsync("/api/v1/curriculum/prerequisites", new
        {
            course_code = "IT1010",
            prerequisite_code = "IT2010",
        });
        Assert.Equal(HttpStatusCode.BadRequest, cycleEdge.StatusCode);

        // Xóa cạnh tiên quyết & xóa môn
        var delEdge = await client.DeleteAsync("/api/v1/curriculum/prerequisites?course_code=IT2010&prerequisite_code=IT1020");
        Assert.Equal(HttpStatusCode.NoContent, delEdge.StatusCode);

        var delCourse = await client.DeleteAsync($"/api/v1/curriculum/courses/{courseId}");
        Assert.Equal(HttpStatusCode.NoContent, delCourse.StatusCode);
    }

    [Fact]
    public async Task Portal_StudentAndAdminFullLifecycle_Works()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();

        // Public announcements
        var annPub = await client.GetAsync("/api/v1/portal/announcements");
        Assert.Equal(HttpStatusCode.OK, annPub.StatusCode);

        var adminToken = await LoginAsync(client, "admin", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        // CRUD Announcement
        var annCreate = await client.PostAsJsonAsync("/api/v1/portal/announcements", new
        {
            title = "Thông báo nghỉ lễ 2026",
            category = "Đào tạo",
            content = "Lịch nghỉ lễ toàn trường theo quy định.",
            is_pinned = false,
        });
        Assert.Equal(HttpStatusCode.Created, annCreate.StatusCode);
        var annId = JsonDocument.Parse(await annCreate.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt32();
        Assert.Equal(HttpStatusCode.OK, (await client.PatchAsJsonAsync($"/api/v1/portal/announcements/{annId}", new { is_pinned = true })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/v1/portal/announcements/{annId}")).StatusCode);

        // CRUD Student (cascade delete user)
        var stCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/students", new
        {
            student_code = "22010999",
            full_name = "Phạm Văn Test",
            class_name = "67IT2",
            cohort = "K67",
            program_code = "CNTT-K66",
            password = "password123",
            email = "22010999@st.huce.edu.vn",
        });
        Assert.Equal(HttpStatusCode.Created, stCreate.StatusCode);
        var stId = JsonDocument.Parse(await stCreate.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt32();

        // Nhập điểm cho SV mới
        var grCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/grades", new
        {
            student_code = "22010999",
            course_code = "IT1010",
            semester = "2025-1",
            process_score = 9.0,
            final_score = 8.5,
        });
        Assert.Equal(HttpStatusCode.Created, grCreate.StatusCode);
        using (var gDoc = JsonDocument.Parse(await grCreate.Content.ReadAsStringAsync()))
        {
            Assert.Equal("A", gDoc.RootElement.GetProperty("letter_grade").GetString());
            Assert.Equal(8.7, gDoc.RootElement.GetProperty("total_score_10").GetDouble());
            Assert.Equal(4.0, gDoc.RootElement.GetProperty("gpa_4").GetDouble());
        }

        // Lịch thi bắt buộc exam_date
        var badExam = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1010",
            semester = "2025-1",
            schedule_type = "exam",
            day_of_week = "Thứ 6",
            period_range = "Ca 1",
            room = "H2-204",
            lecturer = "Phòng Khảo thí",
        });
        Assert.Equal(HttpStatusCode.BadRequest, badExam.StatusCode);

        var okExam = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1010",
            semester = "2025-1",
            schedule_type = "exam",
            day_of_week = "Thứ 6",
            period_range = "Ca 1",
            room = "H2-204",
            lecturer = "Phòng Khảo thí",
            exam_date = "2026-01-16",
        });
        Assert.Equal(HttpStatusCode.Created, okExam.StatusCode);

        // Học phí tự suy luận trạng thái
        var tuCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/tuitions", new
        {
            student_code = "22010999",
            semester = "2025-1",
            amount_due = 8000000,
            amount_paid = 3000000,
        });
        Assert.Equal(HttpStatusCode.Created, tuCreate.StatusCode);
        using (var tDoc = JsonDocument.Parse(await tuCreate.Content.ReadAsStringAsync()))
        {
            Assert.Equal("partial", tDoc.RootElement.GetProperty("status").GetString());
        }

        // Student dashboard & profile
        var svToken = await LoginAsync(client, "22010999", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", svToken);
        var dashResp = await client.GetAsync("/api/v1/portal/dashboard");
        Assert.Equal(HttpStatusCode.OK, dashResp.StatusCode);
        using (var dDoc = JsonDocument.Parse(await dashResp.Content.ReadAsStringAsync()))
        {
            Assert.Equal(4.0, dDoc.RootElement.GetProperty("cpa").GetDouble());
            Assert.Equal(1, dDoc.RootElement.GetProperty("gpa_history").GetArrayLength());
        }

        // Xóa sinh viên (cascade)
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/v1/portal/admin/students/{stId}")).StatusCode);

        var deletedLogin = await client.PostAsJsonAsync("/api/v1/auth/login", new { username = "22010999", password = "password123" });
        Assert.Equal(HttpStatusCode.Unauthorized, deletedLogin.StatusCode);
    }
}
