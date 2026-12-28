-- Thay thế toàn bộ môn học mẫu bằng 68 học phần thật (180 tín chỉ tích lũy, bỏ 7 môn GDTC/GDQP dấu *)
-- cho 4 chương trình đào tạo: CNTT-K66, CNTT-K67, CNTT-K68, CNTT-K69.
--
-- Chạy an toàn (transactional + idempotent) trên VPS:
--   docker compose -f docker-compose.prod.yml exec -T postgres \
--     psql -v ON_ERROR_STOP=1 -U postgres -d student_portal_ai < replace_courses_cntt_k66_k69.sql

BEGIN;

-- 1. Chuyển ràng buộc UNIQUE từ courses(code) sang courses(program_id, code)
DO $$
DECLARE
    con_name TEXT;
    idx_name TEXT;
BEGIN
    -- Xóa mọi UNIQUE constraint chỉ gồm cột code trên bảng courses
    FOR con_name IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = current_schema()
          AND t.relname = 'courses'
          AND c.contype = 'u'
          AND array_length(c.conkey, 1) = 1
          AND (
              SELECT a.attname
              FROM pg_attribute a
              WHERE a.attrelid = t.oid AND a.attnum = c.conkey[1]
          ) = 'code'
    LOOP
        EXECUTE format('ALTER TABLE courses DROP CONSTRAINT %I', con_name);
    END LOOP;

    -- Xóa mọi UNIQUE index độc lập (không gắn constraint) chỉ gồm cột code trên bảng courses
    FOR idx_name IN
        SELECT ic.relname
        FROM pg_index ix
        JOIN pg_class t ON t.oid = ix.indrelid
        JOIN pg_class ic ON ic.oid = ix.indexrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = current_schema()
          AND t.relname = 'courses'
          AND ix.indisunique
          AND NOT ix.indisprimary
          AND ix.indnatts = 1
          AND (
              SELECT a.attname
              FROM pg_attribute a
              WHERE a.attrelid = t.oid AND a.attnum = ix.indkey[0]
          ) = 'code'
          AND NOT EXISTS (
              SELECT 1 FROM pg_constraint c WHERE c.conindid = ic.oid
          )
    LOOP
        EXECUTE format('DROP INDEX IF EXISTS %I', idx_name);
    END LOOP;

    -- Thêm constraint composite UNIQUE (program_id, code) nếu chưa có
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = current_schema()
          AND t.relname = 'courses'
          AND c.conname = 'uq_courses_program_code'
    ) THEN
        ALTER TABLE courses
            ADD CONSTRAINT uq_courses_program_code UNIQUE (program_id, code);
    END IF;
END $$;

-- 2. Đảm bảo đủ 4 CTĐT CNTT-K66, CNTT-K67, CNTT-K68, CNTT-K69 (180 tín chỉ tích lũy)
INSERT INTO programs (code, name, total_required_credits, max_credits_per_term, min_credits_per_term) VALUES
('CNTT-K66', 'Công nghệ thông tin - Khoa học máy tính (K66)', 180, 22, 14),
('CNTT-K67', 'Công nghệ thông tin - Khoa học máy tính (K67)', 180, 22, 14),
('CNTT-K68', 'Công nghệ thông tin - Khoa học máy tính (K68)', 180, 22, 14),
('CNTT-K69', 'Công nghệ thông tin - Khoa học máy tính (K69)', 180, 22, 14)
ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    total_required_credits = EXCLUDED.total_required_credits,
    max_credits_per_term = EXCLUDED.max_credits_per_term,
    min_credits_per_term = EXCLUDED.min_credits_per_term;

-- 3. Xóa toàn bộ môn cũ của 4 CTĐT CNTT-K66..K69 (tự cascade tiên quyết, điểm & lịch cũ của các môn này)
DELETE FROM courses
WHERE program_id IN (
    SELECT id FROM programs WHERE code IN ('CNTT-K66', 'CNTT-K67', 'CNTT-K68', 'CNTT-K69')
);

-- 4. Nạp đầy đủ 68 học phần thật (180 TC) cho cả 4 khóa CNTT-K66, CNTT-K67, CNTT-K68, CNTT-K69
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

-- 5. Nạp đồ thị môn tiên quyết (DAG thuần tiến theo học kỳ) riêng cho từng CTĐT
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

-- 6. Chuyển sinh viên demo K67 (22010118) sang CNTT-K67 nếu tồn tại
UPDATE students
SET program_id = (SELECT id FROM programs WHERE code = 'CNTT-K67')
WHERE student_code = '22010118'
  AND EXISTS (SELECT 1 FROM programs WHERE code = 'CNTT-K67');

-- 7. Nạp lại bảng điểm mẫu theo mã môn thật cho các tài khoản demo (nếu tồn tại)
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

-- 8. Nạp lại thời khóa biểu & lịch thi mẫu theo mã môn thật
INSERT INTO schedules (program_id, course_id, semester, schedule_type, day_of_week, period_range, room, lecturer, exam_date)
SELECT p.id, c.id, s.semester, s.stype, s.dow, s.per, s.room, s.lec, s.edate
FROM (VALUES
  ('CNTT-K66', '478802', '2025-1', 'class', 'Thứ 2', 'Tiết 1-3 (06:45-09:15)', 'H1-302', 'ThS. Phạm Quang Minh', NULL::date),
  ('CNTT-K66', '538803', '2025-1', 'class', 'Thứ 4', 'Tiết 4-6 (09:25-11:55)', 'H1-405', 'TS. Nguyễn Thu Hà', NULL::date),
  ('CNTT-K66', '478803', '2025-1', 'class', 'Thứ 5', 'Tiết 7-9 (12:30-15:00)', 'H2-102', 'ThS. Đỗ Văn Long', NULL::date),
  ('CNTT-K66', '468804', '2025-1', 'exam', 'Thứ 6', 'Ca 1 (07:30-09:00)', 'H2-204', 'Phòng Khảo thí', DATE '2026-01-16'),
  ('CNTT-K66', '478803', '2025-1', 'exam', 'Thứ 3', 'Ca 2 (09:30-11:00)', 'H2-301', 'Phòng Khảo thí', DATE '2026-01-20'),
  ('CNTT-K67', '468802', '2025-1', 'class', 'Thứ 3', 'Tiết 1-3 (06:45-09:15)', 'H1-204', 'ThS. Phạm Quang Minh', NULL::date),
  ('CNTT-K67', '608804', '2025-1', 'class', 'Thứ 6', 'Tiết 4-6 (09:25-11:55)', 'H1-306', 'TS. Trần Văn Hùng', NULL::date)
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

COMMIT;

-- Kiểm chứng kết quả sau migration (kỳ vọng mỗi khóa 68 môn, 180 TC, 47 cạnh tiên quyết)
SELECT
    p.code AS program_code,
    p.total_required_credits,
    COUNT(c.id) AS course_count,
    COALESCE(SUM(c.credits), 0) AS total_credits,
    (
        SELECT COUNT(*)
        FROM course_prerequisites cp
        JOIN courses cc ON cc.id = cp.course_id
        WHERE cc.program_id = p.id
    ) AS prereq_count
FROM programs p
LEFT JOIN courses c ON c.program_id = p.id
WHERE p.code IN ('CNTT-K66', 'CNTT-K67', 'CNTT-K68', 'CNTT-K69')
GROUP BY p.id, p.code, p.total_required_credits
ORDER BY p.code;
