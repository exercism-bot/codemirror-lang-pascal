import {syntaxTree} from "@codemirror/language"
import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  completeFromList,
  ifNotIn,
  snippetCompletion
} from "@codemirror/autocomplete"
import {SyntaxNode, Tree} from "@lezer/common"
import {EditorState} from "@codemirror/state"

/// Snippets for the constructs people type most: a program, a unit, the two
/// kinds of subprogram, blocks, conditionals, loops, `case`, exceptions, and
/// class and record types.
export const snippets: readonly Completion[] = [
  snippetCompletion("program ${Name};\n\nbegin\n\t${}\nend.", {
    label: "program", detail: "definition", type: "keyword"
  }),
  snippetCompletion(
    "unit ${Name};\n\ninterface\n\n${}\n\nimplementation\n\nend.",
    {label: "unit", detail: "interface / implementation", type: "keyword"}
  ),
  snippetCompletion("procedure ${Name}(${params});\nbegin\n\t${}\nend;", {
    label: "procedure", detail: "definition", type: "keyword"
  }),
  snippetCompletion("function ${Name}(${params}): ${Integer};\nbegin\n\t${}\nend;", {
    label: "function", detail: "definition", type: "keyword"
  }),
  snippetCompletion("begin\n\t${}\nend;", {label: "begin", detail: "block", type: "keyword"}),
  snippetCompletion("if ${condition} then\n\t${}", {label: "if", detail: "then", type: "keyword"}),
  snippetCompletion("if ${condition} then\nbegin\n\t${}\nend\nelse\nbegin\n\t${}\nend;", {
    label: "if", detail: "then / else", type: "keyword"
  }),
  snippetCompletion("for ${i} := ${1} to ${n} do\nbegin\n\t${}\nend;", {
    label: "for", detail: "to loop", type: "keyword"
  }),
  snippetCompletion("for ${i} := ${n} downto ${1} do\nbegin\n\t${}\nend;", {
    label: "for", detail: "downto loop", type: "keyword"
  }),
  snippetCompletion("for ${item} in ${items} do\nbegin\n\t${}\nend;", {
    label: "for", detail: "in loop", type: "keyword"
  }),
  snippetCompletion("while ${condition} do\nbegin\n\t${}\nend;", {
    label: "while", detail: "loop", type: "keyword"
  }),
  snippetCompletion("repeat\n\t${}\nuntil ${condition};", {
    label: "repeat", detail: "loop", type: "keyword"
  }),
  snippetCompletion("case ${value} of\n\t${1}: ${};\nelse\n\t${}\nend;", {
    label: "case", detail: "statement", type: "keyword"
  }),
  snippetCompletion("try\n\t${}\nexcept\n\ton ${E}: ${Exception} do\n\t\t${}\nend;", {
    label: "try", detail: "except", type: "keyword"
  }),
  snippetCompletion("try\n\t${}\nfinally\n\t${}\nend;", {
    label: "try", detail: "finally", type: "keyword"
  }),
  snippetCompletion(
    "${TName} = class\nprivate\n\t${}\npublic\n\tconstructor Create;\nend;",
    {label: "class", detail: "type", type: "keyword"}
  ),
  snippetCompletion("${TName} = record\n\t${}\nend;", {label: "record", detail: "type", type: "keyword"})
]

const keywords = (
  "and array as asm begin case class const constructor destructor div do downto " +
  "else end except exports file finalization finally for function goto if " +
  "implementation in inherited initialization interface is label library mod " +
  "nil not object of operator or out packed procedure program property raise " +
  "record repeat resourcestring set shl shr string then threadvar to try type " +
  "unit until uses var while with xor"
)
  .split(" ")
  .map(label => ({label, type: "keyword"}))

const directives = (
  "abstract assembler cdecl default deprecated dynamic experimental export " +
  "external forward generic helper index inline message name nodefault " +
  "overload override platform private protected public published read " +
  "reference register reintroduce safecall sealed specialize static stdcall " +
  "stored strict varargs virtual write"
)
  .split(" ")
  .map(label => ({label, type: "keyword"}))

const constants = ["True", "False", "MaxInt", "Pi"].map(label => ({label, type: "constant"}))

// The types a program has without using anything, and the ones SysUtils,
// Classes and Generics.Collections add that Exercism solutions reach for.
const types = [
  "AnsiChar", "AnsiString", "Boolean", "Byte", "Cardinal", "Char", "Comp",
  "Currency", "Double", "Extended", "Int64", "Integer", "LongInt", "LongWord",
  "NativeInt", "NativeUInt", "Pointer", "PChar", "Real", "ShortInt",
  "ShortString", "Single", "SmallInt", "String", "TDateTime", "TObject",
  "UInt64", "UnicodeString", "Variant", "WideChar", "WideString", "Word",
  "TArray", "TStringList", "TStrings", "TList", "TObjectList", "TDictionary",
  "TStringDynArray", "TIntegerDynArray", "TBytes", "TStringArray",
  "Exception", "EArgumentException", "EArgumentOutOfRangeException",
  "EConvertError", "EInvalidOp", "ERangeError", "EInvalidArgument"
].map(label => ({label, type: "type"}))

// The routines of the System unit, which a program has without naming it, and
// the common ones from SysUtils, StrUtils and Math.
const builtins = [
  // System
  "Abs", "Append", "ArcTan", "Assert", "Assign", "Assigned", "AssignFile",
  "Break", "Chr", "Close", "CloseFile", "Concat", "Continue", "Copy", "Cos",
  "Dec", "Delete", "Dispose", "Eof", "Eoln", "Exclude", "Exit", "Exp",
  "FillChar", "Frac", "FreeMem", "GetMem", "Halt", "High", "Inc", "Include",
  "Insert", "Int", "Length", "Ln", "Low", "LowerCase", "New", "Odd", "Ord",
  "Pos", "Pred", "Random", "Randomize", "Read", "ReadLn", "Reset", "Rewrite",
  "Round", "SetLength", "Sin", "SizeOf", "Sqr", "Sqrt", "Str", "StringOfChar",
  "Succ", "Trunc", "UpCase", "Val", "Write", "WriteLn",
  // SysUtils
  "AnsiLowerCase", "AnsiUpperCase", "BoolToStr", "CompareStr", "CompareText",
  "Date", "DateToStr", "FloatToStr", "Format", "FormatFloat", "FreeAndNil",
  "IntToHex", "IntToStr", "IsLeapYear", "Now", "QuotedStr", "SameText",
  "StrToBool", "StrToFloat", "StrToInt", "StrToIntDef", "StringReplace",
  "Trim", "TrimLeft", "TrimRight", "TryStrToInt", "UpperCase",
  // StrUtils
  "ContainsStr", "ContainsText", "DupeString", "EndsStr", "LeftStr", "MidStr",
  "PosEx", "ReverseString", "RightStr", "SplitString", "StartsStr",
  // Math
  "Ceil", "EnsureRange", "Floor", "InRange", "Log10", "Log2", "Max", "Min",
  "Power", "Sign", "Sum"
].map(label => ({label, type: "function"}))

// The units a program reaches for first.
const units = [
  "Classes", "Contnrs", "Dos", "DateUtils", "FGL", "Generics.Collections",
  "Generics.Defaults", "Math", "RegularExpressions", "StrUtils", "SysUtils",
  "System.SysUtils", "System.Math", "System.StrUtils", "System.Generics.Collections",
  "Types", "Variants"
].map(label => ({label, type: "namespace"}))

// Nothing is offered inside these nodes. A string or a comment is prose, and
// a DefName or TypeDefName is a new name being typed.
const dontComplete = [
  "StringLiteral", "LineComment", "BlockComment", "CompilerDirective", "ElseBranch",
  "DefName", "TypeDefName", "LabelName", "EnumMember", "MethodName", "PropertyName"
]

const fromList = ifNotIn(
  dontComplete,
  completeFromList([...snippets, ...keywords, ...directives, ...constants, ...types, ...builtins, ...units])
)

/// Keywords, snippets, the predefined types, the common RTL and SysUtils
/// routines, and the common units. Nothing is offered inside strings and
/// comments, or while a new name is being typed.
/// After a dot only the members of what is in front of it make sense, and
/// localCompletionSource offers those.
export const pascalKeywordCompletion: CompletionSource = context =>
  context.matchBefore(/\.\s*\w*$/) ? null : fromList(context)

interface Definition {
  label: string
  type: string
  // Where the name is written, so the word being typed is not offered as a
  // completion of itself.
  at: number
  // The name can be used from `from` up to `to`.
  from: number
  to: number
}

interface TypeInfo {
  // Fields, methods and properties, or the values of an enumeration.
  members: Map<string, Completion>
  // The parent class, lower-cased, for a class that names one.
  parent: string | null
}

interface FileNames {
  definitions: Definition[]
  // Every type declared in the file, keyed by its lower-cased name.
  types: Map<string, TypeInfo>
  // The declared type of each variable, parameter and field, lower-cased,
  // for the ones declared with a plain type name.
  typeOf: Map<string, string>
  // The range of each subprogram, from the end of its header to the end of
  // its body, and the class a method belongs to.
  subprograms: {from: number, to: number, owner: string | null}[]
}

const cache = new WeakMap<Tree, FileNames>()

const typeNodes = new Set(["ClassType", "RecordType", "InterfaceType", "HelperType"])

function text(state: EditorState, node: SyntaxNode) {
  return state.sliceDoc(node.from, node.to)
}

function key(name: string) {
  return name.toLowerCase()
}

// A subprogram's body is usually its last child. A subprogram that holds other
// subprograms is the exception: the grammar keeps those nested ones as its
// siblings, so the outer one ends after its local sections and its body is a
// bare Block that comes after the nested ones. Pairing each bare Block with the
// last subprogram still waiting for a body puts every subprogram's scope back
// together.
function subprogramRanges(parent: SyntaxNode) {
  const ranges = new Map<number, number>()
  const waiting: SyntaxNode[] = []
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    if (child.name == "Subprogram") {
      const body = child.getChild("Block") || child.getChild("AsmBlock") || child.getChild("MainBlock")
      if (body) ranges.set(child.from, child.to)
      else waiting.push(child)
    } else if ((child.name == "Block" || child.name == "AsmBlock") && waiting.length) {
      ranges.set(waiting.pop()!.from, child.to)
    }
  }
  return ranges
}

// The end of the header, which is where parameters and locals start to count.
function headerEnd(sub: SyntaxNode) {
  const params = sub.getChild("Parameters")
  if (params) return params.to
  const name = sub.getChild("MethodName")
  return name ? name.to : sub.from
}

function typeInfo(names: FileNames, name: string) {
  let info = names.types.get(key(name))
  if (!info) names.types.set(key(name), (info = {members: new Map(), parent: null}))
  return info
}

function addMember(info: TypeInfo, label: string, type: string) {
  if (!info.members.has(key(label))) info.members.set(key(label), {label, type})
}

// Records the declared type of each name in `x, y: TFoo`.
function recordTypes(names: FileNames, state: EditorState, node: SyntaxNode) {
  const typeName = node.getChild("TypeName")
  if (!typeName) return
  const declared = key(text(state, typeName.getChild("QualifiedName") || typeName))
  for (const def of node.getChildren("DefName")) names.typeOf.set(key(text(state, def)), declared)
}

function gatherType(names: FileNames, state: EditorState, decl: SyntaxNode) {
  const nameNode = decl.getChild("TypeDefName")
  if (!nameNode) return
  const info = typeInfo(names, text(state, nameNode))
  const body = decl.getChild("EnumType")
  if (body) {
    for (const member of body.getChildren("EnumMember")) {
      const id = member.getChild("Identifier")
      if (id) addMember(info, text(state, id), "enum")
    }
    return
  }
  let shape: SyntaxNode | null = null
  for (let child = decl.firstChild; child; child = child.nextSibling)
    if (typeNodes.has(child.name)) shape = child
  if (!shape) return
  const heritage = shape.getChild("Heritage")
  const parent = heritage?.getChild("TypeName")
  if (parent) info.parent = key(text(state, parent))
  const walk = (node: SyntaxNode) => {
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.name == "FieldDeclaration" || child.name == "VarDeclaration") {
        for (const def of child.getChildren("DefName")) addMember(info, text(state, def), "property")
        recordTypes(names, state, child)
      } else if (child.name == "PropertyDeclaration") {
        const def = child.getChild("DefName")
        if (def) addMember(info, text(state, def), "property")
      } else if (child.name == "MethodDeclaration") {
        const method = child.getChild("MethodName")?.getChild("Identifier")
        if (method) addMember(info, text(state, method), "method")
      } else if (child.name == "VarSection" || child.name == "ConstSection") {
        walk(child)
      } else if (child.name == "ConstDeclaration") {
        const def = child.getChild("DefName")
        if (def) addMember(info, text(state, def), "constant")
      }
    }
  }
  walk(shape)
}

// The range a declaration counts in: the subprogram or block around it, or
// the rest of the file.
function scopeOf(ranges: Map<number, number>, state: EditorState, node: SyntaxNode) {
  for (let up = node.parent; up; up = up.parent) {
    if (up.name == "Subprogram" && ranges.has(up.from)) return {from: headerEnd(up), to: ranges.get(up.from)!}
    if (up.name == "Subprogram" || up.name == "MethodDeclaration") return null
    if (typeNodes.has(up.name)) return null
    if (up.name == "Block") return {from: node.to, to: up.to}
  }
  return {from: node.from, to: state.doc.length}
}

function gather(state: EditorState, tree: Tree): FileNames {
  const cached = cache.get(tree)
  if (cached) return cached
  const names: FileNames = {definitions: [], types: new Map(), typeOf: new Map(), subprograms: []}
  const ranges = new Map<number, number>()
  const seenParents = new Set<number>()
  const end = state.doc.length

  const def = (node: SyntaxNode, type: string, from: number, to: number) =>
    names.definitions.push({label: text(state, node), type, at: node.from, from, to})
  const defIn = (node: SyntaxNode, type: string, scopeNode = node) => {
    const scope = scopeOf(ranges, state, scopeNode)
    if (scope) def(node, type, scope.from, scope.to)
  }

  tree.iterate({
    enter: ref => {
      const node = ref.node
      if (node.name == "Subprogram" && node.parent && !seenParents.has(node.parent.from)) {
        seenParents.add(node.parent.from)
        for (const [from, to] of subprogramRanges(node.parent)) ranges.set(from, to)
      }
      switch (node.name) {
        case "ModuleHeader": {
          const name = node.getChild("QualifiedName")
          if (name) def(name, "namespace", 0, end)
          break
        }
        case "UnitRef": {
          const name = node.getChild("QualifiedName")
          if (name) def(name, "namespace", node.to, end)
          break
        }
        case "TypeDeclaration": {
          gatherType(names, state, node)
          const name = node.getChild("TypeDefName")
          if (name) defIn(name, "type", node)
          // An enumeration's values are names in their own right.
          const values = node.getChild("EnumType")
          if (values) for (const member of values.getChildren("EnumMember")) {
            const id = member.getChild("Identifier")
            if (id) defIn(id, "enum", node)
          }
          return false
        }
        case "VarDeclaration":
        case "ConstDeclaration":
        case "VarStatement":
        case "ConstStatement": {
          const type = node.name.startsWith("Const") ? "constant" : "variable"
          for (const name of node.getChildren("DefName")) defIn(name, type, node)
          const group = node.getChild("DefNames")
          if (group) for (const name of group.getChildren("DefName")) defIn(name, type, node)
          recordTypes(names, state, node)
          return false
        }
        case "Subprogram": {
          const methodName = node.getChild("MethodName")
          const ids = methodName?.getChildren("Identifier") ?? []
          const to = ranges.get(node.from)
          const from = headerEnd(node)
          const owner = ids.length > 1 ? key(text(state, ids[ids.length - 2])) : null
          if (to != null) names.subprograms.push({from, to, owner})
          // A method's name belongs to its class. A plain subprogram's name
          // counts from its header, in whatever holds it, so it can call itself.
          if (ids.length == 1) {
            const outer = scopeOf(ranges, state, node)
            if (outer) def(ids[0], "function", ids[0].from, outer.to)
          }
          if (to != null) {
            const isFunction = node.getChild("function") || node.getChild("operator")
            if (isFunction) names.definitions.push({label: "Result", type: "variable", at: -1, from, to})
            if (owner) names.definitions.push({label: "Self", type: "variable", at: -1, from, to})
          }
          break
        }
        case "Parameter": {
          const sub = node.parent?.parent
          if (!sub || sub.name != "Subprogram") break
          const to = ranges.get(sub.from)
          if (to == null) break
          for (const name of node.getChildren("DefName")) def(name, "variable", headerEnd(sub), to)
          recordTypes(names, state, node)
          break
        }
        case "ForStatement": {
          // `for var i := 1 to n` declares i for the loop. Without `var` the
          // loop uses a variable declared elsewhere.
          const declares = node.getChild("var") || node.getChild("const")
          const name = declares?.nextSibling
          const doKeyword = node.getChild("do")
          if (name?.name == "Identifier" && doKeyword) def(name, "variable", doKeyword.to, node.to)
          break
        }
        case "ExceptionHandler": {
          const name = node.getChild("Identifier")
          const doKeyword = node.getChild("do")
          if (name && doKeyword) {
            def(name, "variable", doKeyword.to, node.to)
            const typeName = node.getChild("TypeName")
            if (typeName) names.typeOf.set(key(text(state, name)), key(text(state, typeName)))
          }
          break
        }
      }
    }
  })
  cache.set(tree, names)
  return names
}

const identifier = /^[a-zA-Z_][\w]*$/

function inStringOrComment(node: SyntaxNode | null) {
  for (; node; node = node.parent)
    if (["StringLiteral", "LineComment", "BlockComment", "CompilerDirective", "ElseBranch"].includes(node.name)) return true
  return false
}

// The class of the method the cursor is in, if it is in one.
function ownerAt(names: FileNames, pos: number) {
  let best: {from: number, to: number, owner: string | null} | null = null
  for (const sub of names.subprograms)
    if (sub.from <= pos && sub.to >= pos && (!best || sub.from > best.from)) best = sub
  return best?.owner ?? null
}

// The members of a type and of the classes it inherits from.
function membersOf(names: FileNames, typeName: string) {
  const out: Completion[] = []
  const seen = new Set<string>()
  for (let name: string | null = typeName, depth = 0; name && depth < 10; depth++) {
    const info = names.types.get(name)
    if (!info) break
    for (const [k, option] of info.members) if (!seen.has(k)) {
      seen.add(k)
      out.push(option)
    }
    name = info.parent
  }
  return out
}

const reservedBeforeDot = /^(end|begin|then|else|do|of|to|downto)$/i

function completeMember(context: CompletionContext, names: FileNames, inner: SyntaxNode): CompletionResult | null {
  const match = context.matchBefore(/([a-zA-Z_]\w*)\s*\.\s*\w*$/)
  if (!match) return null
  const receiver = /([a-zA-Z_]\w*)\s*\.\s*\w*$/.exec(match.text)![1]
  const word = context.matchBefore(/\w*$/)!
  if (reservedBeforeDot.test(receiver)) return null
  let typeName: string | null
  if (key(receiver) == "self") typeName = ownerAt(names, context.pos)
  else if (names.types.has(key(receiver))) typeName = key(receiver)
  else typeName = names.typeOf.get(key(receiver)) ?? null
  // In `function TFoo.` only the methods are worth offering.
  const inHeader = inner.name == "MethodName" || inner.parent?.name == "MethodName"
  let options = typeName ? membersOf(names, typeName) : []
  if (inHeader) options = options.filter(o => o.type == "method")
  return {from: word.from, options, validFor: /^\w*$/}
}

/// Completes the names declared in the file, each where it is in scope. A
/// subprogram's parameters, locals and `Result` count inside it, a variable
/// declared in a block counts to the end of the block, and a loop variable
/// declared with `for var` counts in its loop. Names declared at the top of
/// the file count from their declaration on. Inside a method, the class's
/// fields, methods and properties count too, and so does `Self`. After
/// `name.` it offers the members of the type of `name`, when the file
/// declares that type.
export const localCompletionSource: CompletionSource = context => {
  const tree = syntaxTree(context.state)
  const inner = tree.resolveInner(context.pos, -1)
  if (inStringOrComment(inner)) return null
  const names = gather(context.state, tree)

  const member = completeMember(context, names, inner)
  if (member) return member.options.length ? member : null
  if (context.matchBefore(/\.\s*\w*$/)) return null
  if (dontComplete.indexOf(inner.name) > -1 || dontComplete.indexOf(inner.parent?.name ?? "") > -1) return null

  const word = context.matchBefore(/[a-zA-Z_]\w*$/)
  if (!word && !context.explicit) return null

  const options: Completion[] = []
  const seen = new Set<string>()
  const add = (option: Completion) => {
    if (seen.has(key(option.label))) return
    seen.add(key(option.label))
    options.push(option)
  }
  // Later definitions are closer to the cursor, so they win on a name clash.
  for (let i = names.definitions.length - 1; i >= 0; i--) {
    const d = names.definitions[i]
    if (d.from > context.pos || d.to < context.pos) continue
    if (word && d.at == word.from) continue
    add({label: d.label, type: d.type})
  }
  const owner = ownerAt(names, context.pos)
  if (owner) for (const option of membersOf(names, owner)) add(option)
  return {from: word ? word.from : context.pos, options, validFor: identifier}
}
