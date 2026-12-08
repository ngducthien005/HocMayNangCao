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
    code VARCHAR(30) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    credits INT NOT NULL CHECK (credits > 0),
    recommended_semester INT NOT NULL CHECK (recommended_semester >= 1),
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    category VARCHAR(60) NOT NULL DEFAULT 'Chuyên ngành'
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
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 5. Dữ liệu mẫu khởi tạo (Seed Data)
-- =====================================================================
INSERT INTO programs (code, name, total_required_credits, max_credits_per_term, min_credits_per_term)
VALUES ('CNTT-K66', 'Công nghệ thông tin (Kỹ sư)', 150, 22, 14)
ON CONFLICT (code) DO NOTHING;

-- Mật khẩu mẫu: "password123" (PBKDF2-SHA256 demo hash format: pbkdf2$...)
INSERT INTO users (username, password_hash, role) VALUES
('admin', 'plain$password123', 'admin'),
('21010001', 'plain$password123', 'student')
ON CONFLICT (username) DO NOTHING;

INSERT INTO students (user_id, student_code, full_name, class_name, cohort, program_id, email, phone, advisor_name, bank_account_masked)
SELECT u.id, '21010001', 'Nguyễn Minh Tuấn', '66IT3', 'K66', p.id,
       '21010001@st.huce.edu.vn', '0912345678', 'TS. Trần Văn Hùng', 'VietinBank **** 4821'
FROM users u, programs p
WHERE u.username = '21010001' AND p.code = 'CNTT-K66'
ON CONFLICT (student_code) DO NOTHING;

-- Các học phần mẫu theo khung CTĐT
INSERT INTO courses (program_id, code, name, credits, recommended_semester, is_required, category)
SELECT p.id, c.code, c.name, c.credits, c.sem, c.req, c.cat
FROM programs p,
(VALUES
  ('IT1010', 'Nhập môn Lập trình', 3, 1, TRUE, 'Cơ sở ngành'),
  ('MA1010', 'Giải tích 1', 4, 1, TRUE, 'Đại cương'),
  ('IT1020', 'Cấu trúc dữ liệu & Giải thuật', 3, 2, TRUE, 'Cơ sở ngành'),
  ('MA1020', 'Đại số tuyến tính', 3, 2, TRUE, 'Đại cương'),
  ('IT2010', 'Cơ sở dữ liệu', 3, 3, TRUE, 'Cơ sở ngành'),
  ('IT2020', 'Lập trình hướng đối tượng', 3, 3, TRUE, 'Cơ sở ngành'),
  ('IT3010', 'Công nghệ phần mềm', 3, 4, TRUE, 'Chuyên ngành'),
  ('IT3020', 'Trí tuệ nhân tạo', 3, 4, TRUE, 'Chuyên ngành'),
  ('IT3030', 'Mạng máy tính', 3, 4, TRUE, 'Chuyên ngành'),
  ('IT4010', 'Học máy ứng dụng', 3, 5, FALSE, 'Tự chọn định hướng AI'),
  ('IT4020', 'Phát triển ứng dụng Web nâng cao', 3, 5, FALSE, 'Tự chọn định hướng Web')
) AS c(code, name, credits, sem, req, cat)
WHERE p.code = 'CNTT-K66'
ON CONFLICT (code) DO NOTHING;

-- Quan hệ môn tiên quyết
INSERT INTO course_prerequisites (course_id, prerequisite_course_id)
SELECT c1.id, c2.id
FROM courses c1, courses c2
WHERE (c1.code, c2.code) IN (
  ('IT1020', 'IT1010'),
  ('IT2010', 'IT1020'),
  ('IT2020', 'IT1010'),
  ('IT3010', 'IT2010'),
  ('IT3010', 'IT2020'),
  ('IT3020', 'IT1020'),
  ('IT4010', 'IT3020'),
  ('IT4020', 'IT2010')
)
ON CONFLICT DO NOTHING;

-- Bảng điểm mẫu cho SV 21010001 (nợ IT1020 để minh họa Rule Engine)
INSERT INTO enrollments_grades (student_id, course_id, semester, process_score, final_score, total_score_10, gpa_4, letter_grade, status)
SELECT s.id, c.id, g.sem, g.proc, g.fin, g.tot, g.gpa4, g.letter, g.st
FROM students s
JOIN (VALUES
  ('IT1010', '2024-1', 8.5, 8.0, 8.2, 3.5, 'B+', 'passed'),
  ('MA1010', '2024-1', 7.5, 7.0, 7.2, 3.0, 'B', 'passed'),
  ('IT1020', '2024-2', 5.0, 3.0, 3.6, 0.0, 'F', 'failed'),
  ('MA1020', '2024-2', 8.0, 7.5, 7.7, 3.0, 'B', 'passed'),
  ('IT2020', '2025-1', NULL, NULL, NULL, NULL, NULL, 'in_progress')
) AS g(code, sem, proc, fin, tot, gpa4, letter, st) ON TRUE
JOIN courses c ON c.code = g.code
WHERE s.student_code = '21010001'
ON CONFLICT DO NOTHING;

INSERT INTO schedules (program_id, course_id, semester, schedule_type, day_of_week, period_range, room, lecturer, exam_date)
SELECT p.id, c.id, '2025-1', s.stype, s.dow, s.per, s.room, s.lec, s.edate
FROM programs p
JOIN (VALUES
  ('IT2020', 'class', 'Thứ 2', 'Tiết 1-3 (06:45-09:15)', 'H1-302', 'ThS. Phạm Quang Minh', NULL::date),
  ('IT2020', 'exam', 'Thứ 6', 'Ca 1 (07:30-09:00)', 'H2-204', 'Phòng Khảo thí', DATE '2026-01-16')
) AS s(code, stype, dow, per, room, lec, edate) ON TRUE
JOIN courses c ON c.code = s.code
WHERE p.code = 'CNTT-K66';

INSERT INTO announcements (title, category, content, is_pinned) VALUES
('Kế hoạch đăng ký học phần học kỳ 2 năm học 2025-2026', 'Đào tạo',
 'Sinh viên kiểm tra khung CTĐT, hoàn thành học phí và đăng ký học phần từ 08:00 ngày 15/12/2025 đến 17:00 ngày 22/12/2025.', TRUE),
('Thông báo xét cấp học bổng khuyến khích học tập kỳ 2025-1', 'Công tác sinh viên',
 'Điều kiện xét học bổng: đạt tối thiểu 15 tín chỉ/kỳ, GPA >= 3.2 (Khá) hoặc >= 3.6 (Giỏi), điểm rèn luyện từ Tốt trở lên.', TRUE),
('Lịch thi kết thúc học phần đợt 1 học kỳ 2025-1', 'Khảo thí',
 'Sinh viên xem chi tiết phòng thi và số báo danh tại mục Học tập -> Lịch thi trước ngày thi tối thiểu 7 ngày.', FALSE);

INSERT INTO tuitions (student_id, semester, amount_due, amount_paid, status, due_date)
SELECT id, '2025-1', 8450000, 8450000, 'paid', DATE '2025-10-30'
FROM students WHERE student_code = '21010001';

-- Tài liệu quy chế mẫu cho RAG (có thể sử dụng keyword search fallback hoặc re-index embedding)
INSERT INTO documents (title, source_filename, doc_type, status, chunk_count)
VALUES ('Quy chế đào tạo trình độ đại học theo hệ thống tín chỉ (trích yếu)', 'quy_che_dao_tao_tin_chi.txt', 'Quy chế đào tạo', 'indexed', 2);

INSERT INTO document_chunks (document_id, chunk_index, section_ref, page_number, content)
SELECT d.id, ch.idx, ch.sec, ch.pg, ch.txt
FROM documents d,
(VALUES
  (0, 'Điều 14 - Điều kiện xét học bổng khuyến khích học tập', 8,
   'Sinh viên được xét học bổng khuyến khích học tập khi đăng ký và hoàn thành tối thiểu 15 tín chỉ trong học kỳ chính, không có học phần nào bị điểm F trong kỳ xét, điểm trung bình học kỳ từ 3.20 trở lên (loại Khá) hoặc 3.60 trở lên (loại Giỏi), và điểm rèn luyện đạt từ 80 điểm trở lên.'),
  (1, 'Điều 10 - Đăng ký khối lượng học tập và học phần tiên quyết', 5,
   'Mỗi học kỳ chính sinh viên được đăng ký tối thiểu 14 tín chỉ và tối đa 22 tín chỉ (trừ học kỳ cuối). Sinh viên bắt buộc phải hoàn thành học phần tiên quyết mới được đăng ký học phần tiếp theo, và được ưu tiên đăng ký học lại các học phần điểm F.')
) AS ch(idx, sec, pg, txt)
WHERE d.source_filename = 'quy_che_dao_tao_tin_chi.txt';
