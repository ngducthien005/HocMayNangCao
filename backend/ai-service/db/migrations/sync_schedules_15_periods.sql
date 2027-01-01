-- Đồng bộ khung giờ bảng schedules theo chuẩn 15 tiết & ca thi (frontend/src/lib/scheduleUtils.ts)
-- và bổ sung lịch ca chiều/tối (Tiết 10–15), lịch thi CNTT-K67, lịch mẫu CNTT-K68/K69.
--
-- Chạy an toàn (transactional + idempotent, KHÔNG xóa volume pg_data) trên VPS:
--   cd /opt/da_hmnc
--   docker compose -f docker-compose.prod.yml exec -T postgres \
--     psql -v ON_ERROR_STOP=1 -U postgres -d student_portal_ai \
--     < backend/ai-service/db/migrations/sync_schedules_15_periods.sql

BEGIN;

-- 1. Chuẩn hóa các chuỗi period_range cũ sang đúng định dạng của scheduleUtils.ts
UPDATE schedules
SET period_range = CASE TRIM(period_range)
    WHEN 'Tiết 1-3 (06:45-09:15)' THEN 'Tiết 1 - 3 (06:30 - 09:10)'
    WHEN 'Tiết 1-3 (06:30-09:10)' THEN 'Tiết 1 - 3 (06:30 - 09:10)'
    WHEN 'Tiết 4-6 (09:25-11:55)' THEN 'Tiết 4 - 6 (09:20 - 12:00)'
    WHEN 'Tiết 4-6 (09:20-12:00)' THEN 'Tiết 4 - 6 (09:20 - 12:00)'
    WHEN 'Tiết 7-9 (12:30-15:00)' THEN 'Tiết 7 - 9 (12:30 - 15:10)'
    WHEN 'Tiết 7-9 (12:30-15:10)' THEN 'Tiết 7 - 9 (12:30 - 15:10)'
    WHEN 'Tiết 10-12 (15:10-17:40)' THEN 'Tiết 10 - 12 (15:20 - 18:00)'
    WHEN 'Tiết 10-12 (15:20-18:00)' THEN 'Tiết 10 - 12 (15:20 - 18:00)'
    WHEN 'Tiết 13-15 (18:15-20:55)' THEN 'Tiết 13 - 15 (18:15 - 20:55)'
    WHEN 'Ca 1 (07:30-09:00)' THEN 'Ca 1 (07:30 - 09:00)'
    WHEN 'Ca 2 (09:30-11:00)' THEN 'Ca 2 (09:30 - 11:00)'
    WHEN 'Ca 3 (13:00-14:30)' THEN 'Ca 3 (13:00 - 14:30)'
    WHEN 'Ca 4 (15:00-16:30)' THEN 'Ca 4 (15:00 - 16:30)'
    WHEN 'Ca 5 (18:15-19:45)' THEN 'Ca 5 (18:15 - 19:45)'
    ELSE period_range
END
WHERE TRIM(period_range) IN (
    'Tiết 1-3 (06:45-09:15)',
    'Tiết 1-3 (06:30-09:10)',
    'Tiết 4-6 (09:25-11:55)',
    'Tiết 4-6 (09:20-12:00)',
    'Tiết 7-9 (12:30-15:00)',
    'Tiết 7-9 (12:30-15:10)',
    'Tiết 10-12 (15:10-17:40)',
    'Tiết 10-12 (15:20-18:00)',
    'Tiết 13-15 (18:15-20:55)',
    'Ca 1 (07:30-09:00)',
    'Ca 2 (09:30-11:00)',
    'Ca 3 (13:00-14:30)',
    'Ca 4 (15:00-16:30)',
    'Ca 5 (18:15-19:45)'
);

-- 2. Bổ sung các bản ghi lịch học ca chiều/tối, lịch thi CNTT-K67 và lịch mẫu CNTT-K68/K69 (idempotent)
--    Khớp hoàn toàn với seed trong backend/ai-service/db/init.sql
INSERT INTO schedules (program_id, course_id, semester, schedule_type, day_of_week, period_range, room, lecturer, exam_date)
SELECT p.id, c.id, s.semester, s.stype, s.dow, s.per, s.room, s.lec, s.edate
FROM (VALUES
    -- CNTT-K66: bổ sung ca chiều (Tiết 10–12) & ca tối (Tiết 13–15)
    ('CNTT-K66', '468804', '2025-1', 'class', 'Thứ 6', 'Tiết 10 - 12 (15:20 - 18:00)', 'H2-204', 'TS. Trần Văn Hùng', NULL::date),
    ('CNTT-K66', '608806', '2025-1', 'class', 'Thứ 3', 'Tiết 13 - 15 (18:15 - 20:55)', 'H1-306', 'Nguyễn Đình Quý', NULL::date),
    -- CNTT-K67: bổ sung lịch thi mẫu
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

COMMIT;

-- Kiểm tra lại sau khi chạy:
-- SELECT p.code, c.code AS course_code, s.semester, s.schedule_type, s.day_of_week, s.period_range, s.room, s.lecturer, s.exam_date
-- FROM schedules s
-- JOIN programs p ON p.id = s.program_id
-- JOIN courses c ON c.id = s.course_id
-- ORDER BY p.code, s.semester, s.schedule_type, s.id;

