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
