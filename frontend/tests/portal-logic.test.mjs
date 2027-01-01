import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(__dirname, "../src");

function loadTsModule(relPath, stubs = {}) {
  const fullPath = path.resolve(srcRoot, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });

  const exportsObj = {};
  const moduleObj = { exports: exportsObj };
  const customRequire = (specifier) => (specifier in stubs ? stubs[specifier] : {});
  const fn = new Function("module", "exports", "require", outputText);
  fn(moduleObj, exportsObj, customRequire);
  return moduleObj.exports;
}

test("processSseEventBlock parses meta, tool, token, done, and throws ApiHttpError on error event", () => {
  const api = loadTsModule("lib/api.ts");
  const received = { meta: null, tools: [], tokens: "", done: null };

  const handlers = {
    onMeta: (m) => {
      received.meta = m;
    },
    onTool: (t) => {
      received.tools.push(t);
    },
    onToken: (chunk) => {
      received.tokens += chunk;
    },
    onDone: (d) => {
      received.done = d;
    },
  };

  api.processSseEventBlock(
    'data: {"type":"meta","session_id":42,"citations":[]}\r\ndata: {"type":"tool","name":"get_my_academic_transcript","label":"Bảng điểm"}',
    handlers
  );
  api.processSseEventBlock(
    'data: {"type":"token","text":"CPA của bạn là "}\ndata: {"type":"token","text":"**3.50**."}\ndata: [DONE]',
    handlers
  );
  api.processSseEventBlock(
    'data: {"type":"done","message_id":108,"used_tools":["Bảng điểm"]}',
    handlers
  );

  assert.equal(received.meta.session_id, 42);
  assert.equal(received.tools.length, 1);
  assert.equal(received.tools[0].name, "get_my_academic_transcript");
  assert.equal(received.tokens, "CPA của bạn là **3.50**.");
  assert.equal(received.done.message_id, 108);

  assert.throws(
    () =>
      api.processSseEventBlock(
        'data: {"type":"error","detail":"Vượt quota Gemini","status_code":429}',
        handlers
      ),
    (err) => err.status === 429 && err.message.includes("Vượt quota")
  );
});

test("rebuildDemoTranscript deduplicates retakes by highest Gpa4 and clears null final_score to in_progress", () => {
  const gradesTab = loadTsModule("components/admin/GradesManagementTab.tsx");

  const inProg = gradesTab.computeDemoGradeMetrics(8.5, null);
  assert.equal(inProg.status, "in_progress");
  assert.equal(inProg.total_score_10, null);
  assert.equal(inProg.gpa_4, null);

  const bPlus = gradesTab.computeDemoGradeMetrics(8.0, 8.0);
  assert.equal(bPlus.letter_grade, "B+");
  assert.equal(bPlus.gpa_4, 3.5);

  const baseTranscript = {
    student_code: "21010001",
    full_name: "SV Test",
    program_id: 1,
    program_code: "CNTT-K66",
    cpa: 0,
    earned_credits: 0,
    total_required_credits: 150,
    passed_codes: [],
    failed_codes: [],
    in_progress_codes: [],
    grades: [],
  };

  const rebuilt = gradesTab.rebuildDemoTranscript(baseTranscript, [
    {
      course_id: 1,
      course_code: "IT1010",
      course_name: "Nhập môn LT",
      credits: 3,
      semester: "2024-1",
      gpa_4: 4.0,
      status: "passed",
    },
    {
      course_id: 2,
      course_code: "IT1020",
      course_name: "CTDL",
      credits: 3,
      semester: "2024-2",
      gpa_4: 0.0,
      status: "failed",
    },
    {
      course_id: 2,
      course_code: "IT1020",
      course_name: "CTDL",
      credits: 3,
      semester: "2025-1",
      gpa_4: 3.0,
      status: "passed",
    },
  ]);

  // (4.0*3 + 3.0*3) / 6 = 3.50 (không bị tính đôi lần trượt 0.0)
  assert.equal(rebuilt.cpa, 3.5);
  assert.equal(rebuilt.earned_credits, 6);
  assert.deepEqual(rebuilt.failed_codes, []);
  assert.deepEqual(rebuilt.passed_codes, ["IT1010", "IT1020"]);
});

test("scheduleUtils builds exact 15-period times, parses legacy/new formats, and computes weekly dates", () => {
  const utils = loadTsModule("lib/scheduleUtils.ts");

  assert.equal(utils.PERIOD_TIMES.length, 15);
  assert.equal(utils.buildPeriodRange(1, 3), "Tiết 1 - 3 (06:30 - 09:10)");
  assert.equal(utils.buildPeriodRange(4, 6), "Tiết 4 - 6 (09:20 - 12:00)");
  assert.equal(utils.buildPeriodRange(7, 9), "Tiết 7 - 9 (12:30 - 15:10)");
  assert.equal(utils.buildPeriodRange(10, 12), "Tiết 10 - 12 (15:20 - 18:00)");
  assert.equal(utils.buildPeriodRange(13, 15), "Tiết 13 - 15 (18:15 - 20:55)");
  assert.equal(utils.buildPeriodRange(5, 5), "Tiết 5 (10:15 - 11:05)");

  const parsedNew = utils.parsePeriodInfo("Tiết 4 - 6 (09:20 - 12:00)");
  assert.equal(parsedNew.session, "morning");
  assert.equal(parsedNew.periodLabel, "4 - 6");
  assert.equal(parsedNew.timeLabel, "09:20 - 12:00");
  assert.equal(parsedNew.startPeriod, 4);

  const parsedLegacy = utils.parsePeriodInfo("Tiết 1-3 (06:45-09:15)");
  assert.equal(parsedLegacy.session, "morning");
  assert.equal(parsedLegacy.periodLabel, "1 - 3");
  assert.equal(parsedLegacy.timeLabel, "06:45 - 09:15");

  const parsedAfternoon = utils.parsePeriodInfo("Tiết 7-9 (12:30-15:00)");
  assert.equal(parsedAfternoon.session, "afternoon");
  assert.equal(parsedAfternoon.startPeriod, 7);

  const parsedEvening = utils.parsePeriodInfo("Tiết 13 - 15 (18:15 - 20:55)");
  assert.equal(parsedEvening.session, "evening");
  assert.equal(parsedEvening.startPeriod, 13);

  const parsedExam = utils.parsePeriodInfo("Ca 2 (09:30-11:00)");
  assert.equal(parsedExam.session, "morning");
  assert.equal(parsedExam.periodLabel, "Ca 2");
  assert.equal(parsedExam.timeLabel, "09:30 - 11:00");

  assert.equal(utils.normalizeDayIndex("Thứ 2"), 0);
  assert.equal(utils.normalizeDayIndex("Thứ 6"), 4);
  assert.equal(utils.normalizeDayIndex("Chủ nhật"), 6);
  assert.equal(utils.normalizeDayIndex("CN"), 6);

  // 2027-01-11 is Monday
  assert.equal(utils.dateToDayLabel("2027-01-11"), "Thứ 2");
  assert.equal(utils.dateToDayLabel("2027-01-16"), "Thứ 7");
  assert.equal(utils.dateToDayLabel("2027-01-17"), "Chủ nhật");

  const monday = utils.getWeekStartMonday(new Date(2027, 0, 14)); // Thu 14/01/2027
  const week = utils.getWeekDates(monday);
  assert.equal(week.length, 7);
  assert.equal(week[0].dayLabel, "Thứ 2");
  assert.equal(week[0].dateStr, "11/01/2027");
  assert.equal(week[6].dayLabel, "Chủ nhật");
  assert.equal(week[6].dateStr, "17/01/2027");
});


test("validateTuitionEdit rejects negative/empty amounts and normalises payload; computeTuitionStatus covers 3 states", () => {
  const utils = loadTsModule("lib/scheduleUtils.ts");

  const ok = utils.validateTuitionEdit({
    amountDue: "9120000",
    amountPaid: "4000000",
    dueDate: "2027-01-25",
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.payload, {
    amount_due: 9120000,
    amount_paid: 4000000,
    due_date: "2027-01-25",
  });

  const noDate = utils.validateTuitionEdit({ amountDue: "0", amountPaid: "0", dueDate: "" });
  assert.equal(noDate.ok, true);
  assert.equal(noDate.payload.due_date, null);

  assert.equal(utils.validateTuitionEdit({ amountDue: "-1", amountPaid: "0", dueDate: "" }).ok, false);
  assert.equal(utils.validateTuitionEdit({ amountDue: "100", amountPaid: "-5", dueDate: "" }).ok, false);
  assert.equal(utils.validateTuitionEdit({ amountDue: "", amountPaid: "0", dueDate: "" }).ok, false);
  assert.equal(utils.validateTuitionEdit({ amountDue: "abc", amountPaid: "0", dueDate: "" }).ok, false);

  assert.equal(utils.computeTuitionStatus(100, 100), "paid");
  assert.equal(utils.computeTuitionStatus(100, 150), "paid");
  assert.equal(utils.computeTuitionStatus(100, 40), "partial");
  assert.equal(utils.computeTuitionStatus(100, 0), "unpaid");
});

test("buildScheduleUpdatePayload validates required fields and supports optional date for class schedules", () => {
  const utils = loadTsModule("lib/scheduleUtils.ts");
  const base = {
    semester: " 2025-2 ",
    scheduleType: "class",
    dayOfWeek: "Thứ 3",
    periodRange: "Tiết 1 - 3 (06:30 - 09:10)",
    room: " 110.H1 ",
    lecturer: " TS. Nguyễn Văn A ",
    examDate: "2027-01-11",
  };

  const cls = utils.buildScheduleUpdatePayload(base);
  assert.equal(cls.ok, true);
  assert.equal(cls.payload.semester, "2025-2");
  assert.equal(cls.payload.room, "110.H1");
  assert.equal(cls.payload.lecturer, "TS. Nguyễn Văn A");
  assert.equal(cls.payload.exam_date, "2027-01-11");

  const clsNoDate = utils.buildScheduleUpdatePayload({ ...base, examDate: "" });
  assert.equal(clsNoDate.ok, true);
  assert.equal(clsNoDate.payload.exam_date, null);

  const exam = utils.buildScheduleUpdatePayload({ ...base, scheduleType: "exam" });
  assert.equal(exam.ok, true);
  assert.equal(exam.payload.exam_date, "2027-01-11");

  assert.equal(utils.buildScheduleUpdatePayload({ ...base, scheduleType: "exam", examDate: "" }).ok, false);
  assert.equal(utils.buildScheduleUpdatePayload({ ...base, room: "  " }).ok, false);
  assert.equal(utils.buildScheduleUpdatePayload({ ...base, lecturer: "" }).ok, false);
  assert.equal(utils.buildScheduleUpdatePayload({ ...base, semester: "" }).ok, false);
  assert.equal(utils.buildScheduleUpdatePayload({ ...base, periodRange: "" }).ok, false);
});