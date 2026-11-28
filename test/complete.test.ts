// These check which options the completion offers at a given place. The `|`
// in each snippet marks the cursor.

import {test} from "node:test"
import assert from "node:assert"
import {pascal} from "../dist/index.js"
import {EditorState} from "@codemirror/state"
import {ensureSyntaxTree} from "@codemirror/language"
import {CompletionContext} from "@codemirror/autocomplete"
import type {CompletionResult, CompletionSource} from "@codemirror/autocomplete"

function complete(code: string, explicit = false) {
  const pos = code.indexOf("|")
  const doc = code.slice(0, pos) + code.slice(pos + 1)
  let state = EditorState.create({doc, selection: {anchor: pos}, extensions: [pascal()]})
  // EditorState.create only parses for a short time. Finish the parse, then
  // take the state the finished tree belongs to.
  ensureSyntaxTree(state, state.doc.length, 5000)
  state = state.update({}).state
  const context = new CompletionContext(state, pos, explicit)
  const sources = state.languageDataAt<CompletionSource>("autocomplete", pos)
  const labels: string[] = []
  for (const source of sources) {
    const result = source(context) as CompletionResult | null
    if (result) for (const option of result.options) labels.push(option.label)
  }
  return labels
}

function offers(code: string, ...labels: string[]) {
  const found = complete(code)
  for (const label of labels) assert.ok(found.includes(label), `${label} not offered in ${JSON.stringify(code)}: ${found.join(", ")}`)
}

function omits(code: string, ...labels: string[]) {
  const found = complete(code)
  for (const label of labels) assert.ok(!found.includes(label), `${label} offered in ${JSON.stringify(code)}`)
}

const unit = `unit uShapes;

interface

uses SysUtils;

type
  TColor = (Red, Green, Blue);
  TPoint = record
    X, Y: Integer;
  end;
  TShape = class
  private
    FName: string;
  public
    constructor Create(const AName: string);
    function Area: Double; virtual;
    property Name: string read FName;
  end;
  TSquare = class(TShape)
    Side: Double;
    function Area: Double; override;
  end;

const MaxSides = 8;

function Twice(x: Integer): Integer;

implementation

function Twice(x: Integer): Integer;
var
  total: Integer;

  procedure Helper(step: Integer);
  begin
    @1
  end;

begin
  @2
end;

constructor TShape.Create(const AName: string);
begin
  @3
end;

function TSquare.Area: Double;
var p: TPoint;
begin
  @4
end;

end.
`

function at(marker: string, text: string) {
  return unit.replace(marker, text).replace(/@\d/g, "")
}

test("keywords, snippets, types and routines are offered", () => {
  offers("begin wh| end.", "while")
  offers("begin Wri| end.", "WriteLn")
  offers("begin IntTo| end.", "IntToStr")
  offers("var x: Int|", "Integer")
  offers("uses Sys|", "SysUtils")
  const found = complete("begin fo| end.")
  assert.ok(found.filter(l => l == "for").length >= 3, "expected the for keyword and its snippets")
  offers("pro|", "program", "procedure")
  offers("un|", "unit")
})

test("nothing is offered inside strings or comments", () => {
  assert.deepEqual(complete("begin s := 'wh|' end."), [])
  assert.deepEqual(complete("begin // wh|\nend."), [])
  assert.deepEqual(complete("begin { wh| } end."), [])
  assert.deepEqual(complete("begin (* wh| *) end."), [])
})

test("nothing is offered while naming a new variable", () => {
  assert.deepEqual(complete("var wh|"), [])
  assert.deepEqual(complete("procedure P(wh|"), [])
})

test("top-level names are offered after their declaration", () => {
  offers(at("@2", "Ma|"), "MaxSides")
  offers(at("@2", "Tw|"), "Twice")
  offers(at("@2", "TC|"), "TColor")
  offers(at("@2", "Re|"), "Red")
  offers(at("@2", "uS|"), "uShapes")
  omits("begin Ma| end;\nconst MaxSides = 8;", "MaxSides")
})

test("parameters and locals are offered inside their subprogram", () => {
  offers(at("@2", "to|"), "total")
  offers(at("@2", "x|"), "x")
  offers(at("@2", "Res|"), "Result")
  offers(at("@2", "Hel|"), "Helper")
  omits(at("@2", "st|"), "step")
  omits(at("@3", "to|"), "total")
  omits(at("@3", "Res|"), "Result")
})

test("a nested subprogram sees its own names and the outer ones", () => {
  offers(at("@1", "st|"), "step")
  offers(at("@1", "to|"), "total")
  offers(at("@1", "x|"), "x")
})

test("a method sees its class's members and Self", () => {
  offers(at("@3", "FN|"), "FName")
  offers(at("@3", "AN|"), "AName")
  offers(at("@3", "Se|"), "Self")
  offers(at("@4", "Si|"), "Side")
  // TSquare inherits Name from TShape.
  offers(at("@4", "Na|"), "Name")
})

test("members are offered after a dot", () => {
  offers(at("@4", "Self.|"), "Side", "Area", "FName")
  offers(at("@4", "p.|"), "X", "Y")
  offers(at("@2", "TColor.|"), "Red", "Green", "Blue")
  omits(at("@4", "p.|"), "while", "total")
})

test("a block's variable counts to the end of the block", () => {
  offers("begin\n  var count := 0;\n  co|\nend.", "count")
  omits("begin\n  co|;\n  var count := 0;\nend.", "count")
})

test("a for var loop variable counts inside its loop", () => {
  offers("begin\n  for var i := 1 to 3 do\n    Write(i|);\nend.", "i")
  omits("begin\n  for var idx := 1 to 3 do ;\n  id|\nend.", "idx")
})

test("an exception handler names its exception", () => {
  offers("begin\n  try\n  except\n    on Err: Exception do\n      WriteLn(Er|);\n  end;\nend.", "Err")
})

test("names match whatever their case", () => {
  offers(at("@2", "maxs|"), "MaxSides")
})
