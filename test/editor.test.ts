// The grammar tests prove the tree is right. These prove the things a tree is
// for: that the highlighter attaches tags to it, that the indenter knows where
// a body sits, and that a body folds. A styleTags entry naming a node that does
// not exist fails silently, and the only way to catch it is to highlight a
// document and look at the classes.

import {test} from "node:test"
import assert from "node:assert"
import {pascal, pascalLanguage} from "../dist/index.js"
import {highlightTree, tagHighlighter, tags as t} from "@lezer/highlight"
import {EditorState} from "@codemirror/state"
import {getIndentation, foldable} from "@codemirror/language"

const probe = tagHighlighter([
  {tag: t.annotation, class: "annotation"},
  {tag: t.arithmeticOperator, class: "arithmetic"},
  {tag: t.blockComment, class: "comment"},
  {tag: t.bool, class: "bool"},
  {tag: t.compareOperator, class: "compare"},
  {tag: t.constant(t.variableName), class: "constant"},
  {tag: t.controlKeyword, class: "controlKeyword"},
  {tag: t.definition(t.function(t.variableName)), class: "functionDefinition"},
  {tag: t.definition(t.typeName), class: "typeDefinition"},
  {tag: t.definition(t.variableName), class: "definition"},
  {tag: t.definitionKeyword, class: "definitionKeyword"},
  {tag: t.definitionOperator, class: "assign"},
  {tag: t.derefOperator, class: "deref"},
  {tag: t.escape, class: "escape"},
  {tag: t.function(t.propertyName), class: "methodCall"},
  {tag: t.function(t.variableName), class: "functionCall"},
  {tag: t.labelName, class: "labelName"},
  {tag: t.lineComment, class: "comment"},
  {tag: t.meta, class: "meta"},
  {tag: t.modifier, class: "modifier"},
  {tag: t.moduleKeyword, class: "moduleKeyword"},
  {tag: t.namespace, class: "namespace"},
  {tag: t.null, class: "null"},
  {tag: t.number, class: "number"},
  {tag: t.operatorKeyword, class: "operatorKeyword"},
  {tag: t.propertyName, class: "propertyName"},
  {tag: t.self, class: "self"},
  {tag: t.string, class: "string"},
  {tag: t.typeName, class: "typeName"},
  {tag: t.variableName, class: "variableName"}
])

/// Every classified stretch of the document, as `class:text`.
function classes(doc: string) {
  const tree = pascalLanguage.parser.parse(doc)
  const found: string[] = []
  highlightTree(tree, probe, (from, to, cls) => found.push(`${cls}:${doc.slice(from, to)}`))
  return found
}

function has(doc: string, ...wanted: string[]) {
  const found = classes(doc)
  for (const want of wanted) {
    assert.ok(found.includes(want), `${want} missing from ${JSON.stringify(found)}`)
  }
}

test("keywords are coloured by what they do", () => {
  has(
    "unit Foo;\nbegin\n  if a then b;\nend.\n",
    "moduleKeyword:unit",
    "controlKeyword:begin",
    "controlKeyword:if",
    "controlKeyword:then",
    "controlKeyword:end"
  )
})

test("a declaration keyword is not a control keyword", () => {
  has("type\n  TFoo = Integer;\n", "definitionKeyword:type", "typeDefinition:TFoo")
})

test("word operators are operators", () => {
  has("begin\n  c := a div b and not d;\nend.\n", "operatorKeyword:div", "operatorKeyword:and", "operatorKeyword:not")
})

test("both comment forms and a compiler directive", () => {
  has(
    "{$mode objfpc}\n// line\n{ brace }\n(* paren *)\nbegin end.\n",
    "meta:{$mode objfpc}",
    "comment:// line",
    "comment:{ brace }",
    "comment:(* paren *)"
  )
})

test("a string carries its character codes", () => {
  has("begin\n  s := 'a'#13#10;\nend.\n", "string:'a'", "escape:#13", "escape:#10")
})

test("numbers in every base", () => {
  has("begin\n  a := 42; b := $FF; c := %1010;\nend.\n", "number:42", "number:$FF", "number:%1010")
})

test("a name is coloured by the part it plays", () => {
  has(
    "uses SysUtils;\nvar\n  Total: Integer;\nbegin\n  WriteLn(Total);\nend.\n",
    "namespace:SysUtils",
    "definition:Total",
    "typeName:Integer",
    "functionCall:WriteLn"
  )
})

test("a method call is a call and a field is a property", () => {
  has(
    "begin\n  Self.List.Add(x);\n  y := Rect.Left;\nend.\n",
    "self:Self",
    "methodCall:Add",
    "propertyName:Left"
  )
})

test("a subprogram name is a definition", () => {
  has(
    "function Twice(x: Integer): Integer;\nbegin\nend;\n",
    "functionDefinition:Twice",
    "definition:x"
  )
})

test("directives are modifiers", () => {
  has(
    "type\n  TFoo = class\n  private\n    procedure Go; virtual; abstract;\n  end;\n",
    "modifier:private",
    "modifier:virtual",
    "modifier:abstract"
  )
})

test("nil and the booleans", () => {
  has("begin\n  p := nil;\n  b := True;\nend.\n", "null:nil", "bool:True")
})

test("an attribute is an annotation", () => {
  has("type\n  [Table('rows')]\n  TRow = class end;\n", "annotation functionCall:Table", "annotation string:'rows'")
})

test("operators", () => {
  has(
    "begin\n  a := b + c;\n  if a <> b then d := p^;\nend.\n",
    "assign::=",
    "arithmetic:+",
    "compare:<>",
    "deref:^"
  )
})

test("a body is indented, and its end is not", () => {
  const doc = "procedure Go;\nbegin\n\n"
  const state = EditorState.create({doc, extensions: [pascal()]})
  assert.equal(getIndentation(state, doc.length), 2)

  const closing = "procedure Go;\nbegin\n  x := 1;\nend"
  const closingState = EditorState.create({doc: closing, extensions: [pascal()]})
  assert.equal(getIndentation(closingState, closing.length - 3), 0)
})

test("a block folds from its first line to its end", () => {
  const doc = "procedure Go;\nbegin\n  x := 1;\n  y := 2;\nend;\n"
  const state = EditorState.create({doc, extensions: [pascal()]})
  const range = foldable(state, 0, doc.indexOf("\n"))
  assert.ok(range, "the procedure does not fold")
  assert.equal(doc.slice(range!.from, range!.to), "\nbegin\n  x := 1;\n  y := 2;\n")
})

test("a class folds", () => {
  const doc = "type\n  TFoo = class\n    procedure Go;\n  end;\n"
  const state = EditorState.create({doc, extensions: [pascal()]})
  const line = doc.indexOf("TFoo")
  const range = foldable(state, line, doc.indexOf("\n", line))
  assert.ok(range, "the class does not fold")
})

test("the comment tokens are the ones a Pascal file uses", () => {
  const state = EditorState.create({doc: "", extensions: [pascal()]})
  const data = state.languageDataAt<{line?: string}>("commentTokens", 0)[0]
  assert.equal(data.line, "//")
})
