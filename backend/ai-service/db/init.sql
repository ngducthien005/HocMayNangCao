-- Khởi tạo CSDL thống nhất (PostgreSQL + pgvector) cho kiến trúc Modular Monolith
CREATE EXTENSION IF NOT EXISTS vector;

-- =====================================================================
-- 1. Bảng thuộc module [auth] & [portal]
-- =====================================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 2. Bảng thuộc module [curriculum]
-- =====================================================================
CREATE TABLE IF NOT EXISTS programs (
    id SERIAL PRIMARY KEY,
    code VARCHAR(30) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    total_required_credits INT NOT NULL DEFAULT 150,
    max_credits_per_term INT NOT NULL DEFAULT 22,
    min_credits_per_term INT NOT NULL DEFAULT 14
);

CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    program_id INT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(200) NOT NULL,
    credits INT NOT NULL CHECK (credits > 0),
    recommended_semester INT NOT NULL CHECK (recommended_semester >= 1),
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    category VARCHAR(60) NOT NULL DEFAULT 'Chuyên ngành',
    CONSTRAINT uq_courses_program_code UNIQUE (program_id, code)
);

CREATE TABLE IF NOT EXISTS course_prerequisites (
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    prerequisite_course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    PRIMARY KEY (course_id, prerequisite_course_id)
);

-- =====================================================================
-- 3. Bảng hồ sơ, bảng điểm, lịch học, thông báo, học phí thuộc [portal]
-- =====================================================================
CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    user_id INT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_code VARCHAR(30) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    class_name VARCHAR(50) NOT NULL,
    cohort VARCHAR(20) NOT NULL,
    program_id INT NOT NULL REFERENCES programs(id),
    email VARCHAR(150),
    phone VARCHAR(30),
    advisor_name VARCHAR(150),
    bank_account_masked VARCHAR(60)
);

CREATE TABLE IF NOT EXISTS enrollments_grades (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    semester VARCHAR(20) NOT NULL,
    process_score NUMERIC(4,2),
    final_score NUMERIC(4,2),
    total_score_10 NUMERIC(4,2),
    gpa_4 NUMERIC(3,2),
    letter_grade VARCHAR(5),
    status VARCHAR(20) NOT NULL CHECK (status IN ('passed', 'failed', 'in_progress')),
    UNIQUE (student_id, course_id, semester)
);

CREATE TABLE IF NOT EXISTS schedules (
    id SERIAL PRIMARY KEY,
    program_id INT REFERENCES programs(id) ON DELETE CASCADE,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    semester VARCHAR(20) NOT NULL,
    schedule_type VARCHAR(20) NOT NULL CHECK (schedule_type IN ('class', 'exam')),
    day_of_week VARCHAR(20) NOT NULL,
    period_range VARCHAR(40) NOT NULL,
    room VARCHAR(50) NOT NULL,
    lecturer VARCHAR(120) NOT NULL,
    exam_date DATE
);

CREATE TABLE IF NOT EXISTS announcements (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(60) NOT NULL,
    content TEXT NOT NULL,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tuitions (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    semester VARCHAR(20) NOT NULL,
    amount_due BIGINT NOT NULL,
    amount_paid BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL CHECK (status IN ('paid', 'unpaid', 'partial')),
    due_date DATE
);

-- =====================================================================
-- 4. Bảng thuộc module [knowledge] & [rag_chat]
-- =====================================================================
CREATE TABLE IF NOT EXISTS documents (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    source_filename VARCHAR(255) NOT NULL,
    doc_type VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'indexed',
    chunk_count INT NOT NULL DEFAULT 0,
    uploaded_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS document_chunks (
    id SERIAL PRIMARY KEY,
    document_id INT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index INT NOT NULL,
    section_ref VARCHAR(150),
    page_number INT,
    content TEXT NOT NULL,
    embedding vector(768)
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding
    ON document_chunks USING hnsw (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS chat_sessions (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    session_id INT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    citations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    feedback SMALLINT CHECK (feedback IN (-1, 1)),
    feedback_note TEXT,
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE chat_messages
    ADD COLUMN IF NOT EXISTS is_resolved BOOLEAN NOT NULL DEFAULT FALSE;

-- =====================================================================
-- 5. Dữ liệu thật khởi tạo (Idempotent Seed Data)
-- =====================================================================
INSERT INTO programs (code, name, total_required_credits, max_credits_per_term, min_credits_per_term) VALUES
('CNTT-K66', 'Công nghệ thông tin - Khoa học máy tính (K66)', 180, 22, 14),
('CNTT-K67', 'Công nghệ thông tin - Khoa học máy tính (K67)', 180, 22, 14),
('CNTT-K68', 'Công nghệ thông tin - Khoa học máy tính (K68)', 180, 22, 14),
('CNTT-K69', 'Công nghệ thông tin - Khoa học máy tính (K69)', 180, 22, 14)
ON CONFLICT (code) DO NOTHING;

-- Mật khẩu mẫu: "password123" (bcrypt hash)
INSERT INTO users (username, password_hash, role) VALUES
('admin', '$2b$12$r/thCJILJ5c4gchxqdTfyu1AvQqH6Bs1a/6KM2C2pM.zJbbPrxrI2', 'admin'),
('21010001', '$2b$12$r/thCJILJ5c4gchxqdTfyu1AvQqH6Bs1a/6KM2C2pM.zJbbPrxrI2', 'student'),
('21010042', '$2b$12$r/thCJILJ5c4gchxqdTfyu1AvQqH6Bs1a/6KM2C2pM.zJbbPrxrI2', 'student'),
('22010118', '$2b$12$r/thCJILJ5c4gchxqdTfyu1AvQqH6Bs1a/6KM2C2pM.zJbbPrxrI2', 'student')
ON CONFLICT (username) DO NOTHING;

INSERT INTO students (user_id, student_code, full_name, class_name, cohort, program_id, email, phone, advisor_name, bank_account_masked)
SELECT u.id, s.code, s.name, s.cls, s.cohort, p.id, s.email, s.phone, s.advisor, s.bank
FROM (VALUES
  ('21010001', 'Nguyễn Minh Tuấn', '66IT3', 'K66', 'CNTT-K66', '21010001@st.huce.edu.vn', '0912345678', 'TS. Trần Văn Hùng', 'VietinBank **** 4821'),
  ('21010042', 'Trần Thị Lan Anh', '66IT3', 'K66', 'CNTT-K66', '21010042@st.huce.edu.vn', '0987654321', 'TS. Trần Văn Hùng', 'BIDV **** 1920'),
  ('22010118', 'Lê Hoàng Nam', '67IT1', 'K67', 'CNTT-K67', '22010118@st.huce.edu.vn', '0934567890', 'ThS. Phạm Quang Minh', 'Techcombank **** 7741')
) AS s(code, name, cls, cohort, program_code, email, phone, advisor, bank)
JOIN users u ON u.username = s.code
JOIN programs p ON p.code = s.program_code
ON CONFLICT (student_code) DO NOTHING;

-- 68 học phần thật (180 tín chỉ tích lũy, bỏ 7 môn GDTC/GDQP dấu *) cho cả 4 khóa CNTT-K66..K69
INSERT INTO courses (program_id, code, name, credits, recommended_semester, is_required, category)
SELECT p.id, c.code, c.name, c.credits, c.sem, c.req, c.cat
FROM programs p,
(VALUES
  -- HK1 (7 môn, 14 TC)
  ('258803', 'Thực hành vật lý kỹ thuật 1', 1, 1, TRUE, 'Đại cương'),
  ('258811', 'Vật lý kỹ thuật 1', 3, 1, TRUE, 'Đại cương'),
  ('398801', 'Đại số tuyến tính kỹ thuật', 3, 1, TRUE, 'Đại cương'),
  ('448803', 'Tiếng Anh cơ bản 1', 2, 1, TRUE, 'Đại cương'),
  ('538801', 'Nhập môn lập trình', 3, 1, TRUE, 'Cơ sở ngành'),
  ('608800', 'Giới thiệu ngành Khoa học máy tính', 1, 1, TRUE, 'Cơ sở ngành'),
  ('608805', 'Tham quan, thực tập', 1, 1, TRUE, 'Cơ sở ngành'),
  -- HK2 (9 môn, 22 TC)
  ('258804', 'Thực hành vật lý kỹ thuật 2', 1, 2, TRUE, 'Đại cương'),
  ('258812', 'Vật lý kỹ thuật 2', 2, 2, TRUE, 'Đại cương'),
  ('398802', 'Nhập môn giải tích kỹ thuật', 3, 2, TRUE, 'Đại cương'),
  ('428801', 'Triết học Mác - Lênin', 3, 2, TRUE, 'Đại cương'),
  ('448804', 'Tiếng Anh cơ bản 2', 2, 2, TRUE, 'Đại cương'),
  ('468802', 'Lập trình C++', 3, 2, TRUE, 'Cơ sở ngành'),
  ('518801', 'Pháp luật đại cương', 2, 2, TRUE, 'Đại cương'),
  ('608803', 'Lập trình dành cho kỹ thuật', 3, 2, TRUE, 'Cơ sở ngành'),
  ('608804', 'Lập trình nâng cao', 3, 2, TRUE, 'Cơ sở ngành'),
  -- HK3 (8 môn, 21 TC)
  ('368802', 'Kinh tế kỹ thuật', 2, 3, TRUE, 'Đại cương'),
  ('398803', 'Giải tích ứng dụng kỹ thuật', 3, 3, TRUE, 'Đại cương'),
  ('408804', 'Toán rời rạc', 3, 3, TRUE, 'Cơ sở ngành'),
  ('428802', 'Kinh tế chính trị Mác - Lênin', 2, 3, TRUE, 'Đại cương'),
  ('448805', 'Tiếng Anh TOEIC 1', 2, 3, TRUE, 'Đại cương'),
  ('478801', 'Cấu trúc dữ liệu và thuật toán', 3, 3, TRUE, 'Cơ sở ngành'),
  ('478802', 'Lập trình Web', 3, 3, TRUE, 'Cơ sở ngành'),
  ('538803', 'Kiến trúc máy tính', 3, 3, TRUE, 'Cơ sở ngành'),
  -- HK4 (10 môn, 22 TC)
  ('408801', 'Xác suất thống kê kỹ thuật', 2, 4, TRUE, 'Đại cương'),
  ('408809', 'Đại số hiện đại ứng dụng', 2, 4, TRUE, 'Cơ sở ngành'),
  ('408810', 'Các mô hình tính toán', 2, 4, TRUE, 'Cơ sở ngành'),
  ('428803', 'Chủ nghĩa xã hội khoa học', 2, 4, TRUE, 'Đại cương'),
  ('448806', 'Tiếng Anh TOEIC 2', 2, 4, TRUE, 'Đại cương'),
  ('468804', 'Mạng máy tính', 3, 4, TRUE, 'Cơ sở ngành'),
  ('478803', 'Hệ cơ sở dữ liệu', 3, 4, TRUE, 'Cơ sở ngành'),
  ('478804', 'Đồ án hệ cơ sở dữ liệu', 1, 4, TRUE, 'Đồ án môn học'),
  ('538804', 'Nguyên lý hệ điều hành', 2, 4, TRUE, 'Cơ sở ngành'),
  ('608806', 'Phân tích và thiết kế thuật toán', 3, 4, TRUE, 'Cơ sở ngành'),
  -- HK5 (9 môn, 22 TC)
  ('418801', 'Lịch sử Đảng cộng sản Việt Nam', 2, 5, TRUE, 'Đại cương'),
  ('478805', 'Công nghệ phần mềm', 3, 5, TRUE, 'Chuyên ngành'),
  ('478807', 'Đồ án công nghệ phần mềm', 1, 5, TRUE, 'Đồ án môn học'),
  ('608807', 'Học máy', 3, 5, TRUE, 'Chuyên ngành AI'),
  ('608808', 'Nguyên lý ngôn ngữ lập trình', 3, 5, TRUE, 'Chuyên ngành'),
  ('608809', 'Xử lý ảnh', 3, 5, TRUE, 'Chuyên ngành AI'),
  ('608810', 'Đồ án Xử lý ảnh', 1, 5, TRUE, 'Đồ án môn học'),
  ('608813', 'Nhập môn dữ liệu lớn', 3, 5, TRUE, 'Chuyên ngành AI'),
  ('608825', 'Nhập môn trí tuệ nhân tạo', 3, 5, TRUE, 'Chuyên ngành AI'),
  -- HK6 (8 môn, 19 TC)
  ('418802', 'Tư tưởng Hồ Chí Minh', 2, 6, TRUE, 'Đại cương'),
  ('608811', 'Xử lý ngôn ngữ tự nhiên', 3, 6, TRUE, 'Chuyên ngành AI'),
  ('608814', 'Thị giác máy tính', 3, 6, TRUE, 'Chuyên ngành AI'),
  ('608815', 'Đồ án Thị giác máy tính', 1, 6, TRUE, 'Đồ án môn học'),
  ('608816', 'Khai phá dữ liệu', 3, 6, TRUE, 'Chuyên ngành AI'),
  ('608818', 'Phát triển ứng dụng đa nền tảng', 3, 6, TRUE, 'Chuyên ngành Web/App'),
  ('608819', 'Đồ án Phát triển ứng dụng đa nền tảng', 1, 6, TRUE, 'Đồ án môn học'),
  ('608820', 'Phát triển ứng dụng phía máy chủ', 3, 6, TRUE, 'Chuyên ngành Web/App'),
  -- HK7 (10 môn, 22 TC)
  ('362401', 'Khoa học quản lý, quản trị', 3, 7, TRUE, 'Đại cương'),
  ('461751', 'An toàn bảo mật thông tin', 2, 7, TRUE, 'Chuyên ngành'),
  ('471781', 'Cơ sở dữ liệu nâng cao', 2, 7, TRUE, 'Chuyên ngành'),
  ('471796', 'Quản lý dự án công nghệ thông tin', 2, 7, TRUE, 'Chuyên ngành'),
  ('471798', 'Lập trình LINUX', 2, 7, TRUE, 'Chuyên ngành'),
  ('607702', 'Phát triển hệ thống phía máy chủ nâng cao', 3, 7, TRUE, 'Chuyên ngành Web/App'),
  ('607703', 'Đồ án phát triển hệ thống phía máy chủ nâng cao', 1, 7, TRUE, 'Đồ án môn học'),
  ('607704', 'Học máy nâng cao', 3, 7, TRUE, 'Chuyên ngành AI'),
  ('607705', 'Đồ án học máy nâng cao', 1, 7, TRUE, 'Đồ án môn học'),
  ('607708', 'Chuyên đề tổng hợp', 3, 7, TRUE, 'Chuyên ngành'),
  -- HK8 (5 môn, 13 TC)
  ('461785', 'An ninh mạng', 3, 8, TRUE, 'Chuyên ngành'),
  ('467701', 'Công nghệ chuyển đổi số', 3, 8, TRUE, 'Chuyên ngành'),
  ('471797', 'Thiết kế giao diện và tương tác người máy', 3, 8, TRUE, 'Chuyên ngành Web/App'),
  ('607706', 'Phát triển ứng dụng đa nền tảng nâng cao', 3, 8, TRUE, 'Chuyên ngành Web/App'),
  ('607707', 'Đồ án phát triển ứng dụng đa nền tảng nâng cao', 1, 8, TRUE, 'Đồ án môn học'),
  -- HK9 (2 môn, 25 TC)
  ('607780', 'Thực tập tốt nghiệp', 11, 9, TRUE, 'Thực tập & Tốt nghiệp'),
  ('607781', 'Đồ án tốt nghiệp', 14, 9, TRUE, 'Thực tập & Tốt nghiệp')
) AS c(code, name, credits, sem, req, cat)
WHERE p.code IN ('CNTT-K66', 'CNTT-K67', 'CNTT-K68', 'CNTT-K69')
ON CONFLICT (program_id, code) DO NOTHING;

-- Quan hệ môn tiên quyết (DAG thuần tiến theo học kỳ, ghép trong cùng program_id)
INSERT INTO course_prerequisites (course_id, prerequisite_course_id)
SELECT c1.id, c2.id
FROM programs p
JOIN (VALUES
  -- HK2
  ('258812', '258811'),
  ('258804', '258803'),
  ('448804', '448803'),
  ('468802', '538801'),
  ('608803', '538801'),
  ('608804', '538801'),
  -- HK3
  ('398803', '398802'),
  ('428802', '428801'),
  ('448805', '448804'),
  ('478801', '468802'),
  ('478801', '608804'),
  ('478802', '538801'),
  -- HK4
  ('408801', '398802'),
  ('408809', '398801'),
  ('408810', '408804'),
  ('428803', '428802'),
  ('448806', '448805'),
  ('478803', '478801'),
  ('538804', '538803'),
  ('608806', '478801'),
  -- HK5
  ('418801', '428803'),
  ('478805', '478803'),
  ('608807', '408801'),
  ('608807', '398801'),
  ('608808', '478801'),
  ('608809', '398801'),
  ('608809', '478801'),
  ('608813', '478803'),
  ('608825', '478801'),
  -- HK6
  ('418802', '418801'),
  ('608811', '608807'),
  ('608814', '608809'),
  ('608816', '608807'),
  ('608816', '478803'),
  ('608818', '478805'),
  ('608820', '478802'),
  ('608820', '478803'),
  -- HK7
  ('461751', '468804'),
  ('471781', '478803'),
  ('471796', '478805'),
  ('471798', '538804'),
  ('607702', '608820'),
  ('607704', '608807'),
  -- HK8
  ('461785', '461751'),
  ('607706', '608818'),
  -- HK9
  ('607780', '478805'),
  ('607781', '607708')
) AS e(course_code, prereq_code) ON TRUE
JOIN courses c1 ON c1.program_id = p.id AND c1.code = e.course_code
JOIN courses c2 ON c2.program_id = p.id AND c2.code = e.prereq_code
WHERE p.code IN ('CNTT-K66', 'CNTT-K67', 'CNTT-K68', 'CNTT-K69')
ON CONFLICT DO NOTHING;

-- Bảng điểm mẫu cho 3 sinh viên (21010001 nợ 478801 để minh họa Rule Engine)
INSERT INTO enrollments_grades (student_id, course_id, semester, process_score, final_score, total_score_10, gpa_4, letter_grade, status)
SELECT s.id, c.id, g.sem, g.proc, g.fin, g.tot, g.gpa4, g.letter, g.st
FROM (VALUES
  ('21010001', '538801', '2024-1', 8.5, 8.0, 8.2, 3.5, 'B+', 'passed'),
  ('21010001', '398801', '2024-1', 7.5, 7.0, 7.2, 3.0, 'B', 'passed'),
  ('21010001', '468802', '2024-2', 8.0, 7.5, 7.7, 3.0, 'B', 'passed'),
  ('21010001', '608804', '2024-2', 8.2, 7.8, 7.9, 3.0, 'B', 'passed'),
  ('21010001', '478801', '2024-2', 5.0, 3.0, 3.6, 0.0, 'F', 'failed'),
  ('21010001', '478802', '2025-1', NULL::numeric, NULL::numeric, NULL::numeric, NULL::numeric, NULL::varchar, 'in_progress'),
  ('21010001', '538803', '2025-1', NULL::numeric, NULL::numeric, NULL::numeric, NULL::numeric, NULL::varchar, 'in_progress'),

  ('21010042', '538801', '2024-1', 9.0, 8.8, 8.9, 4.0, 'A', 'passed'),
  ('21010042', '398801', '2024-1', 8.0, 8.5, 8.3, 3.5, 'B+', 'passed'),
  ('21010042', '468802', '2024-2', 8.5, 8.2, 8.3, 3.5, 'B+', 'passed'),
  ('21010042', '608804', '2024-2', 8.0, 7.8, 7.9, 3.0, 'B', 'passed'),
  ('21010042', '478801', '2024-2', 8.5, 8.0, 8.2, 3.5, 'B+', 'passed'),
  ('21010042', '478803', '2025-1', NULL::numeric, NULL::numeric, NULL::numeric, NULL::numeric, NULL::varchar, 'in_progress'),
  ('21010042', '468804', '2025-1', NULL::numeric, NULL::numeric, NULL::numeric, NULL::numeric, NULL::varchar, 'in_progress'),

  ('22010118', '538801', '2024-2', 7.5, 7.5, 7.5, 3.0, 'B', 'passed'),
  ('22010118', '398801', '2024-2', 6.5, 6.0, 6.2, 2.0, 'C', 'passed'),
  ('22010118', '468802', '2025-1', NULL::numeric, NULL::numeric, NULL::numeric, NULL::numeric, NULL::varchar, 'in_progress'),
  ('22010118', '608804', '2025-1', NULL::numeric, NULL::numeric, NULL::numeric, NULL::numeric, NULL::varchar, 'in_progress')
) AS g(student_code, code, sem, proc, fin, tot, gpa4, letter, st)
JOIN students s ON s.student_code = g.student_code
JOIN courses c ON c.code = g.code AND c.program_id = s.program_id
ON CONFLICT DO NOTHING;

-- Thời khóa biểu & Lịch thi học kỳ 2025-1 (đồng bộ chuẩn 15 tiết với frontend/src/lib/scheduleUtils.ts)
INSERT INTO schedules (program_id, course_id, semester, schedule_type, day_of_week, period_range, room, lecturer, exam_date)
SELECT p.id, c.id, s.semester, s.stype, s.dow, s.per, s.room, s.lec, s.edate
FROM (VALUES
  -- CNTT-K66: đủ các khung Sáng / Chiều / Tối (Tiết 1–15) & lịch thi
  ('CNTT-K66', '478802', '2025-1', 'class', 'Thứ 2', 'Tiết 1 - 3 (06:30 - 09:10)', 'H1-302', 'ThS. Phạm Quang Minh', NULL::date),
  ('CNTT-K66', '538803', '2025-1', 'class', 'Thứ 4', 'Tiết 4 - 6 (09:20 - 12:00)', 'H1-405', 'TS. Nguyễn Thu Hà', NULL::date),
  ('CNTT-K66', '478803', '2025-1', 'class', 'Thứ 5', 'Tiết 7 - 9 (12:30 - 15:10)', 'H2-102', 'ThS. Đỗ Văn Long', NULL::date),
  ('CNTT-K66', '468804', '2025-1', 'class', 'Thứ 6', 'Tiết 10 - 12 (15:20 - 18:00)', 'H2-204', 'TS. Trần Văn Hùng', NULL::date),
  ('CNTT-K66', '608806', '2025-1', 'class', 'Thứ 3', 'Tiết 13 - 15 (18:15 - 20:55)', 'H1-306', 'Nguyễn Đình Quý', NULL::date),
  ('CNTT-K66', '468804', '2025-1', 'exam', 'Thứ 6', 'Ca 1 (07:30 - 09:00)', 'H2-204', 'Phòng Khảo thí', DATE '2026-01-16'),
  ('CNTT-K66', '478803', '2025-1', 'exam', 'Thứ 3', 'Ca 2 (09:30 - 11:00)', 'H2-301', 'Phòng Khảo thí', DATE '2026-01-20'),
  -- CNTT-K67: lịch học & lịch thi mẫu
  ('CNTT-K67', '468802', '2025-1', 'class', 'Thứ 3', 'Tiết 1 - 3 (06:30 - 09:10)', 'H1-204', 'ThS. Phạm Quang Minh', NULL::date),
  ('CNTT-K67', '608804', '2025-1', 'class', 'Thứ 6', 'Tiết 4 - 6 (09:20 - 12:00)', 'H1-306', 'TS. Trần Văn Hùng', NULL::date),
  ('CNTT-K67', '468802', '2025-1', 'exam', 'Thứ 4', 'Ca 3 (13:00 - 14:30)', 'H2-102', 'Phòng Khảo thí', DATE '2026-01-21'),
  ('CNTT-K67', '608804', '2025-1', 'exam', 'Thứ 5', 'Ca 4 (15:00 - 16:30)', 'H2-204', 'Phòng Khảo thí', DATE '2026-01-22'),
  -- CNTT-K68: lịch học & lịch thi mẫu (demo đa khóa)
  ('CNTT-K68', '538801', '2025-1', 'class', 'Thứ 2', 'Tiết 7 - 9 (12:30 - 15:10)', 'H1-205', 'Hoàng Đăng Hải', NULL::date),
  ('CNTT-K68', '398801', '2025-1', 'class', 'Thứ 5', 'Tiết 10 - 12 (15:20 - 18:00)', 'H1-405', 'Nguyễn Hà Dương', NULL::date),
  ('CNTT-K68', '538801', '2025-1', 'exam', 'Thứ 2', 'Ca 1 (07:30 - 09:00)', 'H2-301', 'Phòng Khảo thí', DATE '2026-01-19'),
  -- CNTT-K69: lịch học & lịch thi mẫu (demo đa khóa, có ca tối)
  ('CNTT-K69', '258811', '2025-1', 'class', 'Thứ 4', 'Tiết 1 - 3 (06:30 - 09:10)', 'H3.23', 'Nguyễn Hà Dương', NULL::date),
  ('CNTT-K69', '538801', '2025-1', 'class', 'Thứ 6', 'Tiết 13 - 15 (18:15 - 20:55)', 'PM-A1', 'Hoàng Đăng Hải', NULL::date),
  ('CNTT-K69', '258811', '2025-1', 'exam', 'Thứ 7', 'Ca 5 (18:15 - 19:45)', 'H3.41', 'Phòng Khảo thí', DATE '2026-01-24')
) AS s(program_code, code, semester, stype, dow, per, room, lec, edate)
JOIN programs p ON p.code = s.program_code
JOIN courses c ON c.program_id = p.id AND c.code = s.code
WHERE NOT EXISTS (
  SELECT 1 FROM schedules ex
  WHERE ex.program_id = p.id
    AND ex.course_id = c.id
    AND ex.semester = s.semester
    AND ex.schedule_type = s.stype
);

-- Thông báo Phòng Đào tạo
INSERT INTO announcements (title, category, content, is_pinned, published_at)
SELECT a.title, a.category, a.content, a.is_pinned, a.published_at
FROM (VALUES
  ('Kế hoạch đăng ký học phần học kỳ 2 năm học 2025-2026', 'Đào tạo',
   'Sinh viên kiểm tra khung CTĐT, hoàn thành học phí và đăng ký học phần từ 08:00 ngày 15/12/2025 đến 17:00 ngày 22/12/2025.', TRUE, TIMESTAMPTZ '2025-12-01 08:00:00+00'),
  ('Thông báo xét cấp học bổng khuyến khích học tập kỳ 2025-1', 'Công tác sinh viên',
   'Điều kiện xét học bổng: đạt tối thiểu 15 tín chỉ/kỳ, GPA >= 3.20 (Khá) hoặc >= 3.60 (Giỏi), điểm rèn luyện từ Tốt trở lên.', TRUE, TIMESTAMPTZ '2025-11-28 09:00:00+00'),
  ('Lịch thi kết thúc học phần đợt 1 học kỳ 2025-1', 'Khảo thí',
   'Sinh viên xem chi tiết phòng thi và số báo danh tại mục Học tập -> Lịch thi trước ngày thi tối thiểu 7 ngày.', FALSE, TIMESTAMPTZ '2025-11-22 10:30:00+00'),
  ('Nhắc hoàn thành học phí học kỳ 2 năm học 2025-2026', 'Tài chính',
   'Sinh viên hoàn thành học phí đúng thời hạn quy định qua cổng thanh toán trực tuyến hoặc tài khoản VietinBank liên kết.', FALSE, TIMESTAMPTZ '2025-11-18 14:00:00+00')
) AS a(title, category, content, is_pinned, published_at)
WHERE NOT EXISTS (
  SELECT 1 FROM announcements ex WHERE ex.title = a.title
);

-- Công nợ học phí
INSERT INTO tuitions (student_id, semester, amount_due, amount_paid, status, due_date)
SELECT s.id, t.semester, t.amount_due, t.amount_paid, t.status, t.due_date
FROM (VALUES
  ('21010001', '2025-1', 8450000, 8450000, 'paid', DATE '2025-10-30'),
  ('21010001', '2025-2 (Dự kiến)', 9120000, 0, 'unpaid', DATE '2026-01-25'),
  ('21010042', '2025-1', 8450000, 8450000, 'paid', DATE '2025-10-30'),
  ('21010042', '2025-2 (Dự kiến)', 9120000, 4500000, 'partial', DATE '2026-01-25'),
  ('22010118', '2025-1', 7800000, 7800000, 'paid', DATE '2025-10-30')
) AS t(student_code, semester, amount_due, amount_paid, status, due_date)
JOIN students s ON s.student_code = t.student_code
WHERE NOT EXISTS (
  SELECT 1 FROM tuitions ex WHERE ex.student_id = s.id AND ex.semester = t.semester
);

-- Kho tài liệu quy chế cho RAG
INSERT INTO documents (title, source_filename, doc_type, status, chunk_count)
SELECT d.title, d.source_filename, d.doc_type, 'indexed', d.chunk_count
FROM (VALUES
  ('Quy chế đào tạo trình độ đại học theo hệ thống tín chỉ (trích yếu)', 'quy_che_dao_tao_tin_chi.txt', 'Quy chế đào tạo', 3),
  ('Quy định xét cấp học bổng và hỗ trợ sinh viên năm học 2025-2026', 'quy_dinh_hoc_bong_huce.pdf', 'Công tác sinh viên', 2),
  ('Thông báo thu học phí năm học 2025-2026', 'ke_hoach_thu_hoc_phi_2025_2026.pdf', 'Tài chính', 2)
) AS d(title, source_filename, doc_type, chunk_count)
WHERE NOT EXISTS (
  SELECT 1 FROM documents ex WHERE ex.source_filename = d.source_filename
);

UPDATE documents SET chunk_count = 3 WHERE source_filename = 'quy_che_dao_tao_tin_chi.txt';

INSERT INTO document_chunks (document_id, chunk_index, section_ref, page_number, content)
SELECT d.id, ch.idx, ch.sec, ch.pg, ch.txt
FROM (VALUES
  ('quy_che_dao_tao_tin_chi.txt', 0, 'Điều 14 - Điều kiện xét học bổng khuyến khích học tập', 8,
   'Sinh viên được xét học bổng khuyến khích học tập khi đăng ký và hoàn thành tối thiểu 15 tín chỉ trong học kỳ chính, không có học phần nào bị điểm F trong kỳ xét, điểm trung bình học kỳ từ 3.20 trở lên (loại Khá) hoặc 3.60 trở lên (loại Giỏi), và điểm rèn luyện đạt từ 80 điểm trở lên.'),
  ('quy_che_dao_tao_tin_chi.txt', 1, 'Điều 10 - Đăng ký khối lượng học tập và học phần tiên quyết', 5,
   'Mỗi học kỳ chính sinh viên được đăng ký tối thiểu 14 tín chỉ và tối đa 22 tín chỉ (trừ học kỳ cuối). Sinh viên bắt buộc phải hoàn thành học phần tiên quyết mới được đăng ký học phần tiếp theo, và được ưu tiên đăng ký học lại các học phần điểm F.'),
  ('quy_che_dao_tao_tin_chi.txt', 2, 'Tổng quan Quy chế đào tạo tín chỉ HUCE', 1,
   'Hệ thống đào tạo theo tín chỉ áp dụng cho sinh viên chính quy Trường Đại học Xây dựng Hà Nội (HUCE). Điểm học phần tính theo thang điểm 10 rồi quy đổi sang thang điểm 4 (A=4.0, B+=3.5, B=3.0, C+=2.5, C=2.0, D+=1.5, D=1.0, F=0.0). Học phần điểm F phải đăng ký học lại.'),
  ('quy_dinh_hoc_bong_huce.pdf', 0, 'Điều 3 - Tiêu chuẩn xét học bổng Khá, Giỏi, Xuất sắc', 2,
   'Mức học bổng khuyến khích học tập được xét theo từng học kỳ dựa trên GPA học kỳ và điểm rèn luyện: Loại Khá (GPA >= 3.20, ĐRL >= 80), Loại Giỏi (GPA >= 3.60, ĐRL >= 80), Loại Xuất sắc (GPA >= 3.60, ĐRL >= 90). Không xét sinh viên có môn thi lại hoặc điểm F trong kỳ.'),
  ('quy_dinh_hoc_bong_huce.pdf', 1, 'Điều 5 - Thời gian nộp hồ sơ miễn giảm học phí & hỗ trợ', 4,
   'Sinh viên thuộc diện chính sách nộp hồ sơ miễn giảm học phí tại Phòng Công tác Sinh viên trong vòng 30 ngày kể từ đầu học kỳ chính để được cập nhật vào công nợ học phí.'),
  ('ke_hoach_thu_hoc_phi_2025_2026.pdf', 0, 'Mục 1 - Đơn giá tín chỉ và mức thu học phí 2025-2026', 1,
   'Học phí học kỳ 2025-1 và 2025-2 của sinh viên chính quy được tính theo số tín chỉ đăng ký thực tế. Sinh viên xem chi tiết số tiền phải nộp và trạng thái thanh toán tại mục Học tập -> Công nợ học phí.'),
  ('ke_hoach_thu_hoc_phi_2025_2026.pdf', 1, 'Mục 2 - Thời hạn và phương thức nộp học phí', 2,
   'Sinh viên hoàn thành học phí đúng thời hạn qua cổng thanh toán trực tuyến hoặc tài khoản VietinBank liên kết. Hạn nộp học phí dự kiến học kỳ 2025-2 là ngày 25/01/2026.')
) AS ch(source_filename, idx, sec, pg, txt)
JOIN documents d ON d.source_filename = ch.source_filename
WHERE NOT EXISTS (
  SELECT 1 FROM document_chunks ex WHERE ex.document_id = d.id AND ex.chunk_index = ch.idx
);

-- Phiên chat mẫu & log phản hồi AI để Admin theo dõi trên dữ liệu thật
INSERT INTO chat_sessions (user_id, title)
SELECT u.id, 'Tra cứu học phí & quy chế tín chỉ'
FROM users u
WHERE u.username = '21010001'
  AND NOT EXISTS (SELECT 1 FROM chat_sessions ex WHERE ex.user_id = u.id);

INSERT INTO chat_messages (session_id, role, content, citations_json, feedback, feedback_note)
SELECT cs.id, 'user', 'Đơn giá một tín chỉ ngành CNTT năm học 2025-2026 là bao nhiêu?', '[]'::jsonb, NULL, NULL
FROM chat_sessions cs
JOIN users u ON u.id = cs.user_id
WHERE u.username = '21010001'
  AND NOT EXISTS (SELECT 1 FROM chat_messages ex WHERE ex.session_id = cs.id AND ex.role = 'user');

INSERT INTO chat_messages (session_id, role, content, citations_json, feedback, feedback_note)
SELECT cs.id, 'assistant',
       'Học phí tín chỉ khối ngành Kỹ thuật Công nghệ năm học 2025-2026 áp dụng theo biểu phí ban hành của Nhà trường và được tính theo số tín chỉ đăng ký thực tế.',
       '[{"document_title": "Thông báo thu học phí năm học 2025-2026", "source_filename": "ke_hoach_thu_hoc_phi_2025_2026.pdf", "section_ref": "Mục 1 - Đơn giá tín chỉ và mức thu học phí 2025-2026", "page_number": 1, "excerpt": "Học phí học kỳ 2025-1 và 2025-2 của sinh viên chính quy được tính theo số tín chỉ đăng ký thực tế.", "score": 0.86}]'::jsonb,
       -1,
       'Sinh viên cần đơn giá cụ thể mỗi tín chỉ của ngành CNTT.'
FROM chat_sessions cs
JOIN users u ON u.id = cs.user_id
WHERE u.username = '21010001'
  AND NOT EXISTS (SELECT 1 FROM chat_messages ex WHERE ex.session_id = cs.id AND ex.feedback = -1);
