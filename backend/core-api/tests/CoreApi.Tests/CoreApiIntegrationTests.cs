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

        // Nhập điểm cho SV mới: trượt IT1020 kỳ 2024-2 (F=0.0), học lại đạt B (3.0) kỳ 2025-1, cộng IT1010 đạt A (4.0)
        var grFail = await client.PostAsJsonAsync("/api/v1/portal/admin/grades", new
        {
            student_code = "22010999",
            course_code = "IT1020",
            semester = "2024-2",
            process_score = 4.0,
            final_score = 2.0,
        });
        Assert.Equal(HttpStatusCode.Created, grFail.StatusCode);

        var grRetake = await client.PostAsJsonAsync("/api/v1/portal/admin/grades", new
        {
            student_code = "22010999",
            course_code = "IT1020",
            semester = "2025-1",
            process_score = 7.5,
            final_score = 7.5,
        });
        Assert.Equal(HttpStatusCode.Created, grRetake.StatusCode);

        var grCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/grades", new
        {
            student_code = "22010999",
            course_code = "IT1010",
            semester = "2025-1",
            process_score = 9.0,
            final_score = 8.5,
        });
        Assert.Equal(HttpStatusCode.Created, grCreate.StatusCode);
        int createdGradeId;
        using (var gDoc = JsonDocument.Parse(await grCreate.Content.ReadAsStringAsync()))
        {
            createdGradeId = gDoc.RootElement.GetProperty("id").GetInt32();
            Assert.Equal("A", gDoc.RootElement.GetProperty("letter_grade").GetString());
            Assert.Equal(8.7, gDoc.RootElement.GetProperty("total_score_10").GetDouble());
            Assert.Equal(4.0, gDoc.RootElement.GetProperty("gpa_4").GetDouble());
        }

        // Xóa trắng điểm cuối kỳ (final_score = null) đưa môn học về lại in_progress, sau đó khôi phục điểm A
        var revertInProg = await client.PatchAsJsonAsync($"/api/v1/portal/admin/grades/{createdGradeId}", new
        {
            process_score = 9.0m,
            final_score = (decimal?)null,
        });
        Assert.Equal(HttpStatusCode.OK, revertInProg.StatusCode);
        using (var revDoc = JsonDocument.Parse(await revertInProg.Content.ReadAsStringAsync()))
        {
            Assert.Equal("in_progress", revDoc.RootElement.GetProperty("status").GetString());
            Assert.Equal(JsonValueKind.Null, revDoc.RootElement.GetProperty("final_score").ValueKind);
            Assert.Equal(JsonValueKind.Null, revDoc.RootElement.GetProperty("total_score_10").ValueKind);
        }

        var restoreGrade = await client.PatchAsJsonAsync($"/api/v1/portal/admin/grades/{createdGradeId}", new
        {
            process_score = 9.0m,
            final_score = 8.5m,
        });
        Assert.Equal(HttpStatusCode.OK, restoreGrade.StatusCode);

        // PATCH bỏ trống process_score phải giữ nguyên 9.0 và tính đúng total_score_10 = 8.7
        var partialPatchGrade = await client.PatchAsJsonAsync($"/api/v1/portal/admin/grades/{createdGradeId}", new
        {
            final_score = 8.5m,
        });
        Assert.Equal(HttpStatusCode.OK, partialPatchGrade.StatusCode);
        using (var ppDoc = JsonDocument.Parse(await partialPatchGrade.Content.ReadAsStringAsync()))
        {
            Assert.Equal(9.0, ppDoc.RootElement.GetProperty("process_score").GetDouble());
            Assert.Equal(8.7, ppDoc.RootElement.GetProperty("total_score_10").GetDouble());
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

        var adminSchedules = await client.GetAsync("/api/v1/portal/admin/schedules?program_code=CNTT-K66");
        Assert.Equal(HttpStatusCode.OK, adminSchedules.StatusCode);
        using (var schDoc = JsonDocument.Parse(await adminSchedules.Content.ReadAsStringAsync()))
        {
            Assert.True(schDoc.RootElement.GetArrayLength() >= 1);
            Assert.Equal("IT1010", schDoc.RootElement[0].GetProperty("course_code").GetString());
        }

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

        // Student dashboard & profile: CPA học lại = (4.0*3 + 3.0*3)/6 = 3.50 (không bị tính đôi lần trượt 0.0)
        var svToken = await LoginAsync(client, "22010999", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", svToken);
        var dashResp = await client.GetAsync("/api/v1/portal/dashboard");
        Assert.Equal(HttpStatusCode.OK, dashResp.StatusCode);
        using (var dDoc = JsonDocument.Parse(await dashResp.Content.ReadAsStringAsync()))
        {
            Assert.Equal(3.5, dDoc.RootElement.GetProperty("cpa").GetDouble());
            Assert.Equal(6, dDoc.RootElement.GetProperty("earned_credits").GetInt32());
            Assert.Equal(0, dDoc.RootElement.GetProperty("failed_count").GetInt32());
            Assert.Equal(2, dDoc.RootElement.GetProperty("gpa_history").GetArrayLength());
        }

        // Validation hồ sơ: SĐT quá 30 ký tự hoặc email sai định dạng trả 422 (không nổ 500), chuỗi rỗng xóa về null
        var badPhoneResp = await client.PatchAsJsonAsync("/api/v1/portal/profile", new
        {
            phone = new string('9', 35),
        });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, badPhoneResp.StatusCode);

        var badEmailResp = await client.PatchAsJsonAsync("/api/v1/portal/profile", new
        {
            email = "not-an-email",
        });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, badEmailResp.StatusCode);

        var clearProfileResp = await client.PatchAsJsonAsync("/api/v1/portal/profile", new
        {
            email = "",
            phone = "",
        });
        Assert.Equal(HttpStatusCode.OK, clearProfileResp.StatusCode);
        using (var pDoc = JsonDocument.Parse(await clearProfileResp.Content.ReadAsStringAsync()))
        {
            Assert.Equal(JsonValueKind.Null, pDoc.RootElement.GetProperty("email").ValueKind);
            Assert.Equal(JsonValueKind.Null, pDoc.RootElement.GetProperty("phone").ValueKind);
        }

        // Xóa bản ghi điểm bằng API DELETE mới, sau đó xóa sinh viên (cascade)
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/v1/portal/admin/grades/{createdGradeId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/api/v1/portal/admin/grades/{createdGradeId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/v1/portal/admin/students/{stId}")).StatusCode);

        var deletedLogin = await client.PostAsJsonAsync("/api/v1/auth/login", new { username = "22010999", password = "password123" });
        Assert.Equal(HttpStatusCode.Unauthorized, deletedLogin.StatusCode);
    }

    [Fact]
    public async Task Portal_CreateStudentTransactionRollback_And_LoginRateLimit_Work()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();

        // 1. Kiểm chứng Transaction Rollback: ép bước ghi bảng students lỗi constraint -> bảng users KHÔNG bị kẹt tài khoản mồ côi
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE students ADD CONSTRAINT chk_reject_orphan_test CHECK (student_code <> '22999999');");
        }

        var adminToken = await LoginAsync(client, "admin", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var failedCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/students", new
        {
            student_code = "22999999",
            full_name = "Sinh Viên Lỗi Rollback",
            class_name = "67IT1",
            cohort = "K67",
            program_code = "CNTT-K66",
            password = "password123",
        });
        Assert.Equal(HttpStatusCode.InternalServerError, failedCreate.StatusCode);

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var orphanExists = await db.Users.AnyAsync(u => u.Username == "22999999");
            Assert.False(orphanExists);
        }

        // 2. Kiểm chứng Rate Limiter chống brute-force trên POST /api/v1/auth/login (tối đa 10 lượt/phút/IP, lượt thứ 11 trả 429)
        // Đã dùng 1 lượt LoginAsync("admin") ở trên -> gửi thêm 9 lượt sai mật khẩu (tổng 10 lượt) vẫn trả 401, lượt thứ 11 trả 429
        client.DefaultRequestHeaders.Authorization = null;
        for (var i = 0; i < 9; i++)
        {
            var attempt = await client.PostAsJsonAsync(
                "/api/v1/auth/login",
                new { username = "21010001", password = $"wrong-pass-{i}" });
            Assert.Equal(HttpStatusCode.Unauthorized, attempt.StatusCode);
        }

        var rateLimited = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new { username = "21010001", password = "wrong-pass-10" });
        Assert.Equal(HttpStatusCode.TooManyRequests, rateLimited.StatusCode);
        using var rlDoc = JsonDocument.Parse(await rateLimited.Content.ReadAsStringAsync());
        Assert.Equal(429, rlDoc.RootElement.GetProperty("status_code").GetInt32());
        Assert.Contains("quá nhiều lần", rlDoc.RootElement.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Curriculum_ProgramsCrud_And_SwitchStudentProgram_Work()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();

        var adminToken = await LoginAsync(client, "admin", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        // 1. Lấy danh sách CTĐT ban đầu
        var listResp = await client.GetAsync("/api/v1/curriculum/programs");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        using var listDoc = JsonDocument.Parse(await listResp.Content.ReadAsStringAsync());
        Assert.Equal(1, listDoc.RootElement.GetArrayLength());
        var originalId = listDoc.RootElement[0].GetProperty("id").GetInt32();
        Assert.Equal("CNTT-K66", listDoc.RootElement[0].GetProperty("code").GetString());

        // 2. Tạo CTĐT mới
        var createResp = await client.PostAsJsonAsync("/api/v1/curriculum/programs", new
        {
            code = "kthm",
            name = "Kỹ thuật phần mềm",
            total_required_credits = 140,
            max_credits_per_term = 24,
            min_credits_per_term = 12,
        });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        using var createDoc = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync());
        var newProgramId = createDoc.RootElement.GetProperty("id").GetInt32();
        Assert.Equal("KTHM", createDoc.RootElement.GetProperty("code").GetString());

        // 3. Chặn mã dành riêng & min > max
        var reservedResp = await client.PostAsJsonAsync("/api/v1/curriculum/programs", new
        {
            code = "programs",
            name = "Invalid",
            total_required_credits = 120,
            max_credits_per_term = 20,
            min_credits_per_term = 12,
        });
        Assert.Equal(HttpStatusCode.BadRequest, reservedResp.StatusCode);

        var badRangeResp = await client.PostAsJsonAsync("/api/v1/curriculum/programs", new
        {
            code = "KHMT",
            name = "Khoa học máy tính",
            total_required_credits = 120,
            max_credits_per_term = 10,
            min_credits_per_term = 15,
        });
        Assert.Equal(HttpStatusCode.BadRequest, badRangeResp.StatusCode);

        // 4. Đổi tên/mã CTĐT sẵn có (CNTT-K66 -> CNTT)
        var patchOrigResp = await client.PatchAsJsonAsync($"/api/v1/curriculum/programs/{originalId}", new
        {
            code = "cntt",
            name = "Công nghệ thông tin",
        });
        Assert.Equal(HttpStatusCode.OK, patchOrigResp.StatusCode);
        using var patchOrigDoc = JsonDocument.Parse(await patchOrigResp.Content.ReadAsStringAsync());
        Assert.Equal("CNTT", patchOrigDoc.RootElement.GetProperty("code").GetString());
        Assert.Equal("Công nghệ thông tin", patchOrigDoc.RootElement.GetProperty("name").GetString());

        // 5. Không cho xóa CTĐT còn sinh viên (409)
        var deleteBusyResp = await client.DeleteAsync($"/api/v1/curriculum/programs/{originalId}");
        Assert.Equal(HttpStatusCode.Conflict, deleteBusyResp.StatusCode);

        // 6. Chuyển sinh viên 21010001 sang CTĐT KTHM
        var studentsResp = await client.GetAsync("/api/v1/portal/admin/students");
        Assert.Equal(HttpStatusCode.OK, studentsResp.StatusCode);
        using var studentsDoc = JsonDocument.Parse(await studentsResp.Content.ReadAsStringAsync());
        var studentId = studentsDoc.RootElement[0].GetProperty("id").GetInt32();

        var switchResp = await client.PatchAsJsonAsync($"/api/v1/portal/admin/students/{studentId}", new
        {
            program_code = "KTHM",
        });
        Assert.Equal(HttpStatusCode.OK, switchResp.StatusCode);
        using var switchDoc = JsonDocument.Parse(await switchResp.Content.ReadAsStringAsync());
        Assert.Equal("KTHM", switchDoc.RootElement.GetProperty("program_code").GetString());

        // 7. Giờ CTĐT cũ không còn sinh viên -> xóa được; CTĐT mới có sinh viên -> bị chặn 409
        var deleteNewBusy = await client.DeleteAsync($"/api/v1/curriculum/programs/{newProgramId}");
        Assert.Equal(HttpStatusCode.Conflict, deleteNewBusy.StatusCode);

        var deleteOldOk = await client.DeleteAsync($"/api/v1/curriculum/programs/{originalId}");
        Assert.Equal(HttpStatusCode.NoContent, deleteOldOk.StatusCode);
    }

    [Fact]
    public async Task Curriculum_MultiProgramSameCourseCode_And14Credits_Work()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();

        var adminToken = await LoginAsync(client, "admin", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        // 1. Tạo CTĐT CNTT-K67 song song CNTT-K66
        var k67Resp = await client.PostAsJsonAsync("/api/v1/curriculum/programs", new
        {
            code = "CNTT-K67",
            name = "Công nghệ thông tin - Khoa học máy tính (K67)",
            total_required_credits = 180,
            max_credits_per_term = 22,
            min_credits_per_term = 14,
        });
        Assert.Equal(HttpStatusCode.Created, k67Resp.StatusCode);

        // 2. Thêm cùng mã môn 538801 (3 TC) và 607781 (14 TC) vào cả CNTT-K66 và CNTT-K67
        foreach (var progCode in new[] { "CNTT-K66", "CNTT-K67" })
        {
            var cBase = await client.PostAsJsonAsync("/api/v1/curriculum/courses", new
            {
                program_code = progCode,
                code = "538801",
                name = "Nhập môn lập trình",
                credits = 3,
                recommended_semester = 1,
                is_required = true,
                category = "Cơ sở ngành",
            });
            Assert.Equal(HttpStatusCode.Created, cBase.StatusCode);

            var cThesis = await client.PostAsJsonAsync("/api/v1/curriculum/courses", new
            {
                program_code = progCode,
                code = "607781",
                name = "Đồ án tốt nghiệp",
                credits = 14,
                recommended_semester = 9,
                is_required = true,
                category = "Thực tập & Tốt nghiệp",
            });
            Assert.Equal(HttpStatusCode.Created, cThesis.StatusCode);
        }

        // 3. Gắn/gỡ tiên quyết theo program_code = CNTT-K67 không ảnh hưởng CNTT-K66
        var addEdge = await client.PostAsJsonAsync("/api/v1/curriculum/prerequisites", new
        {
            program_code = "CNTT-K67",
            course_code = "607781",
            prerequisite_code = "538801",
        });
        Assert.Equal(HttpStatusCode.Created, addEdge.StatusCode);

        using (var curr66 = JsonDocument.Parse(await (await client.GetAsync("/api/v1/curriculum/CNTT-K66")).Content.ReadAsStringAsync()))
        using (var curr67 = JsonDocument.Parse(await (await client.GetAsync("/api/v1/curriculum/CNTT-K67")).Content.ReadAsStringAsync()))
        {
            var thesis66 = curr66.RootElement.GetProperty("courses").EnumerateArray().First(c => c.GetProperty("code").GetString() == "607781");
            var thesis67 = curr67.RootElement.GetProperty("courses").EnumerateArray().First(c => c.GetProperty("code").GetString() == "607781");
            Assert.Equal(0, thesis66.GetProperty("prerequisite_codes").GetArrayLength());
            Assert.Equal(1, thesis67.GetProperty("prerequisite_codes").GetArrayLength());
            Assert.Equal("538801", thesis67.GetProperty("prerequisite_codes")[0].GetString());
        }

        // 4. Tạo sinh viên thuộc CNTT-K67, nhập điểm & lịch học mã 538801 -> gắn đúng course_id của CNTT-K67
        var stResp = await client.PostAsJsonAsync("/api/v1/portal/admin/students", new
        {
            student_code = "22010777",
            full_name = "Nguyễn Văn K67",
            class_name = "67KHMT1",
            cohort = "K67",
            program_code = "CNTT-K67",
            password = "password123",
        });
        Assert.Equal(HttpStatusCode.Created, stResp.StatusCode);

        var grResp = await client.PostAsJsonAsync("/api/v1/portal/admin/grades", new
        {
            student_code = "22010777",
            course_code = "538801",
            semester = "2024-1",
            process_score = 8.0,
            final_score = 8.5,
        });
        Assert.Equal(HttpStatusCode.Created, grResp.StatusCode);

        var schResp = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K67",
            course_code = "538801",
            semester = "2025-1",
            schedule_type = "class",
            day_of_week = "Thứ 2",
            period_range = "Tiết 1-3",
            room = "H1-101",
            lecturer = "TS. Demo",
        });
        Assert.Equal(HttpStatusCode.Created, schResp.StatusCode);

        var svToken = await LoginAsync(client, "22010777", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", svToken);

        using var trDoc = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/transcript")).Content.ReadAsStringAsync());
        Assert.Equal(3, trDoc.RootElement.GetProperty("earned_credits").GetInt32());
        Assert.Contains("538801", trDoc.RootElement.GetProperty("passed_codes").EnumerateArray().Select(x => x.GetString()));

        using var scDoc = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/schedules")).Content.ReadAsStringAsync());
        Assert.Equal(1, scDoc.RootElement.GetArrayLength());
        Assert.Equal("538801", scDoc.RootElement[0].GetProperty("course_code").GetString());

        // Gỡ tiên quyết CNTT-K67 khi truyền program_code
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var rmEdge = await client.DeleteAsync("/api/v1/curriculum/prerequisites?program_code=CNTT-K67&course_code=607781&prerequisite_code=538801");
        Assert.Equal(HttpStatusCode.NoContent, rmEdge.StatusCode);

        // T6: Gỡ tiên quyết khi KHÔNG truyền program_code chỉ khớp cặp môn cùng ProgramId
        var reAddEdge = await client.PostAsJsonAsync("/api/v1/curriculum/prerequisites", new
        {
            program_code = "CNTT-K67",
            course_code = "607781",
            prerequisite_code = "538801",
        });
        Assert.Equal(HttpStatusCode.Created, reAddEdge.StatusCode);

        var rmNoProg = await client.DeleteAsync("/api/v1/curriculum/prerequisites?course_code=607781&prerequisite_code=538801");
        Assert.Equal(HttpStatusCode.NoContent, rmNoProg.StatusCode);
        var rmNoProgAgain = await client.DeleteAsync("/api/v1/curriculum/prerequisites?course_code=607781&prerequisite_code=538801");
        Assert.Equal(HttpStatusCode.NotFound, rmNoProgAgain.StatusCode);
    }

    [Fact]
    public async Task Portal_AdminSchedulesValidationConflicts_AndStudentSemesterFilterDashboard_Work()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();

        var adminToken = await LoginAsync(client, "admin", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        // 1. Validate period_range sai định dạng / vượt quá 15 tiết hoặc ca thi > 5 -> 400
        var badClassPeriod = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1010",
            semester = "2025-2",
            schedule_type = "class",
            day_of_week = "Thứ 2",
            period_range = "Tiết 20-25",
            room = "H1-302",
            lecturer = "ThS. Phạm Quang Minh",
        });
        Assert.Equal(HttpStatusCode.BadRequest, badClassPeriod.StatusCode);

        var badExamShift = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1010",
            semester = "2025-2",
            schedule_type = "exam",
            day_of_week = "Thứ 6",
            period_range = "Ca 6",
            room = "H2-204",
            lecturer = "Phòng Khảo thí",
            exam_date = "2099-01-20",
        });
        Assert.Equal(HttpStatusCode.BadRequest, badExamShift.StatusCode);

        // 2. Tạo lịch học ca tối (Tiết 13 - 15) hợp lệ -> 201
        var eveningCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1010",
            semester = "2025-2",
            schedule_type = "class",
            day_of_week = "Thứ 2",
            period_range = "Tiết 13 - 15 (18:15 - 20:55)",
            room = "H1-302",
            lecturer = "ThS. Phạm Quang Minh",
        });
        Assert.Equal(HttpStatusCode.Created, eveningCreate.StatusCode);
        var eveningId = JsonDocument.Parse(await eveningCreate.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt32();

        // 3. Trùng phòng (khác giảng viên, tiết giao nhau) -> 409
        var roomConflict = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1020",
            semester = "2025-2",
            schedule_type = "class",
            day_of_week = "Thứ 2",
            period_range = "Tiết 14 - 15",
            room = "H1-302",
            lecturer = "TS. Nguyễn Thu Hà",
        });
        Assert.Equal(HttpStatusCode.Conflict, roomConflict.StatusCode);

        // 4. Trùng giảng viên (khác phòng, tiết giao nhau) -> 409
        var lecturerConflict = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1020",
            semester = "2025-2",
            schedule_type = "class",
            day_of_week = "Thứ 2",
            period_range = "Tiết 13 - 14",
            room = "H1-405",
            lecturer = "ThS. Phạm Quang Minh",
        });
        Assert.Equal(HttpStatusCode.Conflict, lecturerConflict.StatusCode);

        // 5. Không trùng tiết (cùng phòng & GV nhưng Tiết 1 - 3) -> 201
        var morningCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1020",
            semester = "2025-2",
            schedule_type = "class",
            day_of_week = "Thứ 2",
            period_range = "Tiết 1 - 3",
            room = "H1-302",
            lecturer = "ThS. Phạm Quang Minh",
        });
        Assert.Equal(HttpStatusCode.Created, morningCreate.StatusCode);
        var morningId = JsonDocument.Parse(await morningCreate.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt32();

        // 6. Lịch kỳ cũ 2025-1 -> 201
        var oldSemCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1010",
            semester = "2025-1",
            schedule_type = "class",
            day_of_week = "Thứ 3",
            period_range = "Tiết 4 - 6",
            room = "H1-302",
            lecturer = "TS. Nguyễn Thu Hà",
        });
        Assert.Equal(HttpStatusCode.Created, oldSemCreate.StatusCode);

        // 7. Lịch thi quá khứ & tương lai (cùng "Phòng Khảo thí" khác phòng vẫn OK, trùng phòng thì 409)
        var pastExam = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1010",
            semester = "2025-2",
            schedule_type = "exam",
            day_of_week = "Thứ 4",
            period_range = "Ca 1",
            room = "H2-204",
            lecturer = "Phòng Khảo thí",
            exam_date = "2024-01-10",
        });
        Assert.Equal(HttpStatusCode.Created, pastExam.StatusCode);

        var futureExam1 = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1010",
            semester = "2025-2",
            schedule_type = "exam",
            day_of_week = "Thứ 3",
            period_range = "Ca 2",
            room = "H2-204",
            lecturer = "Phòng Khảo thí",
            exam_date = "2099-01-20",
        });
        Assert.Equal(HttpStatusCode.Created, futureExam1.StatusCode);

        var futureExamDiffRoom = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1020",
            semester = "2025-2",
            schedule_type = "exam",
            day_of_week = "Thứ 3",
            period_range = "Ca 2",
            room = "H2-301",
            lecturer = "Phòng Khảo thí",
            exam_date = "2099-01-20",
        });
        Assert.Equal(HttpStatusCode.Created, futureExamDiffRoom.StatusCode);

        var futureExamSameRoom = await client.PostAsJsonAsync("/api/v1/portal/admin/schedules", new
        {
            program_code = "CNTT-K66",
            course_code = "IT1020",
            semester = "2025-2",
            schedule_type = "exam",
            day_of_week = "Thứ 3",
            period_range = "Ca 2",
            room = "H2-204",
            lecturer = "Phòng Khảo thí",
            exam_date = "2099-01-20",
        });
        Assert.Equal(HttpStatusCode.Conflict, futureExamSameRoom.StatusCode);

        // 8. PATCH schedules: hợp lệ, đổi sang exam thiếu exam_date (400), trùng phòng (409), xóa exam_date về null
        var patchOk = await client.PatchAsJsonAsync($"/api/v1/portal/admin/schedules/{morningId}", new
        {
            room = "H1-205",
            period_range = "Tiết 4 - 6",
        });
        Assert.Equal(HttpStatusCode.OK, patchOk.StatusCode);

        var patchExamNoDate = await client.PatchAsJsonAsync($"/api/v1/portal/admin/schedules/{morningId}", new
        {
            schedule_type = "exam",
            period_range = "Ca 3",
        });
        Assert.Equal(HttpStatusCode.BadRequest, patchExamNoDate.StatusCode);

        var patchConflict = await client.PatchAsJsonAsync($"/api/v1/portal/admin/schedules/{morningId}", new
        {
            room = "H1-302",
            period_range = "Tiết 13 - 14",
        });
        Assert.Equal(HttpStatusCode.Conflict, patchConflict.StatusCode);

        var patchSetExam = await client.PatchAsJsonAsync($"/api/v1/portal/admin/schedules/{morningId}", new
        {
            schedule_type = "exam",
            period_range = "Ca 3",
            exam_date = "2099-02-01",
        });
        Assert.Equal(HttpStatusCode.OK, patchSetExam.StatusCode);

        var patchClearDate = await client.PatchAsJsonAsync($"/api/v1/portal/admin/schedules/{morningId}", new
        {
            schedule_type = "class",
            period_range = "Tiết 4 - 6",
            exam_date = (string?)null,
        });
        Assert.Equal(HttpStatusCode.OK, patchClearDate.StatusCode);
        using (var clearDoc = JsonDocument.Parse(await patchClearDate.Content.ReadAsStringAsync()))
        {
            Assert.Equal(JsonValueKind.Null, clearDoc.RootElement.GetProperty("exam_date").ValueKind);
        }

        // 9. Student: lọc ?semester=, không truyền lấy tất cả, dashboard ưu tiên kỳ mới & lịch thi >= hôm nay
        var svToken = await LoginAsync(client, "21010001", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", svToken);

        using (var allSch = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/schedules")).Content.ReadAsStringAsync()))
        {
            Assert.Equal(6, allSch.RootElement.GetArrayLength());
        }

        using (var semSch = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/schedules?semester=2025-2")).Content.ReadAsStringAsync()))
        {
            Assert.Equal(5, semSch.RootElement.GetArrayLength());
            Assert.All(semSch.RootElement.EnumerateArray(), item =>
                Assert.Equal("2025-2", item.GetProperty("semester").GetString()));
        }

        using (var dashDoc = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/dashboard")).Content.ReadAsStringAsync()))
        {
            var upcoming = dashDoc.RootElement.GetProperty("upcoming_schedules").EnumerateArray().ToList();
            Assert.Equal(5, upcoming.Count);
            Assert.All(upcoming.Take(4), item => Assert.Equal("2025-2", item.GetProperty("semester").GetString()));
            Assert.All(upcoming.Take(2), item => Assert.Equal("2099-01-20", item.GetProperty("exam_date").GetString()));
            Assert.Equal("2025-1", upcoming[4].GetProperty("semester").GetString());
            Assert.DoesNotContain(upcoming, item =>
                item.GetProperty("exam_date").ValueKind == JsonValueKind.String
                && item.GetProperty("exam_date").GetString() == "2024-01-10");
        }

        // 10. DELETE schedules & xóa lại trả 404
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/v1/portal/admin/schedules/{eveningId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/api/v1/portal/admin/schedules/{eveningId}")).StatusCode);
    }

    [Fact]
    public async Task Portal_TuitionsAdminAndStudent_AdminTranscript_AndAdminUpdateStudentProfile_Work()
    {
        using var factory = new CoreApiFactory();
        var client = factory.CreateClient();

        var adminToken = await LoginAsync(client, "admin", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        // 1. Tạo SV thứ hai để kiểm tra cách ly học phí & PATCH đầy đủ hồ sơ SV
        var stCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/students", new
        {
            student_code = "22010888",
            full_name = "Trần Văn Học Phí",
            class_name = "67IT1",
            cohort = "K67",
            program_code = "CNTT-K66",
            password = "password123",
        });
        Assert.Equal(HttpStatusCode.Created, stCreate.StatusCode);
        var stId = JsonDocument.Parse(await stCreate.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt32();

        var tuCreate = await client.PostAsJsonAsync("/api/v1/portal/admin/tuitions", new
        {
            student_code = "22010888",
            semester = "2025-2",
            amount_due = 8000000,
            amount_paid = 3000000,
        });
        Assert.Equal(HttpStatusCode.Created, tuCreate.StatusCode);
        var tuId = JsonDocument.Parse(await tuCreate.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt32();

        // 2. GET /api/v1/portal/admin/tuitions (không lọc & có lọc)
        using (var allTui = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/admin/tuitions")).Content.ReadAsStringAsync()))
        {
            Assert.Equal(2, allTui.RootElement.GetArrayLength());
        }
        using (var filteredTui = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/admin/tuitions?student_code=22010888&semester=2025-2&status=partial")).Content.ReadAsStringAsync()))
        {
            Assert.Equal(1, filteredTui.RootElement.GetArrayLength());
            Assert.Equal("partial", filteredTui.RootElement[0].GetProperty("status").GetString());
        }

        // 3. PATCH /api/v1/portal/admin/tuitions/{id}: âm -> 422, partial -> paid
        var badTuiPatch = await client.PatchAsJsonAsync($"/api/v1/portal/admin/tuitions/{tuId}", new
        {
            amount_paid = -100,
        });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, badTuiPatch.StatusCode);

        var okTuiPatch = await client.PatchAsJsonAsync($"/api/v1/portal/admin/tuitions/{tuId}", new
        {
            amount_paid = 8000000,
        });
        Assert.Equal(HttpStatusCode.OK, okTuiPatch.StatusCode);
        using (var paidDoc = JsonDocument.Parse(await okTuiPatch.Content.ReadAsStringAsync()))
        {
            Assert.Equal("paid", paidDoc.RootElement.GetProperty("status").GetString());
        }

        // 4. PATCH /api/v1/portal/admin/students/{id} (các trường ngoài program_code)
        var patchSt = await client.PatchAsJsonAsync($"/api/v1/portal/admin/students/{stId}", new
        {
            full_name = "Trần Văn Đã Sửa",
            class_name = "67IT3",
            cohort = "K67-CLC",
            email = "22010888@st.huce.edu.vn",
            phone = "0987654321",
            advisor_name = "TS. Nguyễn Thu Hà",
            bank_account_masked = "BIDV **** 1122",
        });
        Assert.Equal(HttpStatusCode.OK, patchSt.StatusCode);

        // 5. GET /api/v1/portal/admin/students/{studentCode}/transcript đối chiếu với SV
        using var adminTrDoc = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/admin/students/21010001/transcript")).Content.ReadAsStringAsync());

        var sv1Token = await LoginAsync(client, "21010001", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", sv1Token);
        using var sv1TrDoc = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/transcript")).Content.ReadAsStringAsync());
        Assert.Equal(sv1TrDoc.RootElement.GetProperty("cpa").GetDouble(), adminTrDoc.RootElement.GetProperty("cpa").GetDouble());
        Assert.Equal(sv1TrDoc.RootElement.GetProperty("earned_credits").GetInt32(), adminTrDoc.RootElement.GetProperty("earned_credits").GetInt32());
        Assert.Equal(
            sv1TrDoc.RootElement.GetProperty("passed_codes").GetArrayLength(),
            adminTrDoc.RootElement.GetProperty("passed_codes").GetArrayLength());
        Assert.Equal(
            sv1TrDoc.RootElement.GetProperty("grades").GetArrayLength(),
            adminTrDoc.RootElement.GetProperty("grades").GetArrayLength());

        // 6. Cách ly GET /api/v1/portal/tuitions theo từng sinh viên
        using (var sv1Tui = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/tuitions")).Content.ReadAsStringAsync()))
        {
            Assert.Equal(1, sv1Tui.RootElement.GetArrayLength());
            Assert.Equal("2025-1", sv1Tui.RootElement[0].GetProperty("semester").GetString());
        }

        var sv2Token = await LoginAsync(client, "22010888", "password123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", sv2Token);
        using (var sv2Tui = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/tuitions")).Content.ReadAsStringAsync()))
        {
            Assert.Equal(1, sv2Tui.RootElement.GetArrayLength());
            Assert.Equal("2025-2", sv2Tui.RootElement[0].GetProperty("semester").GetString());
            Assert.Equal("paid", sv2Tui.RootElement[0].GetProperty("status").GetString());
        }

        using (var sv2Profile = JsonDocument.Parse(await (await client.GetAsync("/api/v1/portal/profile")).Content.ReadAsStringAsync()))
        {
            Assert.Equal("Trần Văn Đã Sửa", sv2Profile.RootElement.GetProperty("full_name").GetString());
            Assert.Equal("67IT3", sv2Profile.RootElement.GetProperty("class_name").GetString());
            Assert.Equal("K67-CLC", sv2Profile.RootElement.GetProperty("cohort").GetString());
            Assert.Equal("22010888@st.huce.edu.vn", sv2Profile.RootElement.GetProperty("email").GetString());
            Assert.Equal("0987654321", sv2Profile.RootElement.GetProperty("phone").GetString());
            Assert.Equal("TS. Nguyễn Thu Hà", sv2Profile.RootElement.GetProperty("advisor_name").GetString());
            Assert.Equal("BIDV **** 1122", sv2Profile.RootElement.GetProperty("bank_account_masked").GetString());
        }
    }
}
