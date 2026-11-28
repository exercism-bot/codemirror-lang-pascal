import {parser} from "./parser.js"
import {
  LRLanguage,
  LanguageSupport,
  indentNodeProp,
  foldNodeProp,
  foldInside,
  delimitedIndent,
  continuedIndent
} from "@codemirror/language"
import {styleTags, tags as t} from "@lezer/highlight"
import {SyntaxNode} from "@lezer/common"
import {EditorState} from "@codemirror/state"
import {CompletionSource} from "@codemirror/autocomplete"
import {pascalKeywordCompletion, localCompletionSource, snippets} from "./complete.js"

// Everything in Pascal that has a body closes with `end`, and the reader wants
// the fold handle on the line that opened it rather than beside the `begin`
// underneath. So a construct folds from the end of its first line to its own
// `end`, which for a subprogram is a child of the block rather than of the
// declaration.
function foldToEnd(node: SyntaxNode, state: EditorState) {
  let end: SyntaxNode | null = null
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name == "end") end = child
    else if (child.name == "Block" || child.name == "AsmBlock")
      for (let inner = child.firstChild; inner; inner = inner.nextSibling)
        if (inner.name == "end") end = inner
  }
  const first = state.doc.lineAt(node.from)
  return end && end.from > first.to ? {from: first.to, to: end.from} : null
}

const closers = /^\s*(end\b|until\b|except\b|finally\b|else\b|begin\b|var\b|const\b|type\b)/i

/// A language provider based on the Lezer Pascal parser in this package,
/// extended with highlighting, folding and indentation information.
export const pascalLanguage = LRLanguage.define({
  name: "pascal",
  parser: parser.configure({
    props: [
      indentNodeProp.add({
        "Block AsmBlock RepeatStatement TryStatement": continuedIndent({except: closers}),
        "CaseStatement MatchStatement": continuedIndent({except: /^\s*(end\b|else\b)/i}),
        "ClassType RecordType InterfaceType HelperType": continuedIndent({
          except: /^\s*(end\b|private\b|protected\b|public\b|published\b|strict\b)/i
        }),
        "Parameters ArgumentList ParenExpression EnumType": delimitedIndent({closing: ")"}),
        "SetLiteral PropertyParams": delimitedIndent({closing: "]"})
      }),
      foldNodeProp.add({
        "Subprogram ClassType RecordType InterfaceType HelperType": foldToEnd,
        "Block AsmBlock CaseStatement MatchStatement TryStatement MainBlock": foldToEnd,
        "Parameters ArgumentList": foldInside
      }),
      styleTags({
        "if then else case of while do repeat until for to downto": t.controlKeyword,
        "match with when otherwise lock loop yield foreach": t.controlKeyword,
        "begin end asm try except finally raise goto with in": t.controlKeyword,
        "program unit library package uses joins interface implementation": t.moduleKeyword,
        "initialization finalization exports": t.moduleKeyword,
        "type var const threadvar resourcestring label property": t.definitionKeyword,
        "fixed event": t.definitionKeyword,
        "procedure function constructor destructor operator": t.definitionKeyword,
        "class object record file set array string packed bitpacked helper": t.typeName,
        "sequence typeclass": t.typeName,
        "and or xor not div mod shl shr as is": t.operatorKeyword,
        "generic specialize reference absolute inherited": t.modifier,
        "private protected public published strict virtual abstract sealed": t.modifier,
        "external name index message stored default nodefault implements": t.modifier,
        "dispid dispinterface deprecated platform experimental unimplemented": t.modifier,
        "delayed constref out on at alias export requires contains": t.modifier,
        "readonly writeonly required optional objcclass objccategory objcprotocol": t.modifier,
        "read write params where section syscall location": t.modifier,
        "auto partial nested internproc internconst": t.modifier,
        "Modifier LeadingModifier": t.modifier,

        LineComment: t.lineComment,
        BlockComment: t.blockComment,
        CompilerDirective: t.meta,
        // The line an instantfpc script names its interpreter on.
        Shebang: t.comment,
        // The branch of a conditional the compiler would not read. It is code
        // and it is inert, which is what a comment is.
        ElseBranch: t.comment,

        StringLiteral: t.string,
        CharCode: t.escape,
        Number: t.number,
        "nil": t.null,
        "true false": t.bool,
        "self": t.self,

        // A tag on a wrapper is overruled by one on the name inside it, so
        // every one of these names the leaf rather than the node around it.
        Identifier: t.variableName,
        "LabelName/Identifier": t.labelName,
        "PropertyName/Identifier": t.propertyName,

        // The names being introduced, wherever the grammar knew one was.
        "TypeDefName/Identifier": t.definition(t.typeName),
        "DefName/Identifier": t.definition(t.variableName),
        "TypeParam/Identifier": t.definition(t.typeName),
        "EnumMember/Identifier": t.definition(t.constant(t.variableName)),
        "Subprogram/MethodName/Identifier": t.definition(t.function(t.variableName)),
        "MethodDeclaration/MethodName/Identifier": t.definition(t.function(t.variableName)),
        "OperatorName/...": t.definition(t.operatorKeyword),

        // A name in a type is a type, a name being called is a function, and a
        // unit named in a uses clause is a namespace. Everywhere else a name is
        // a variable, which is what the parser can honestly say about it.
        "TypeName/QualifiedName/Identifier": t.typeName,
        "Heritage/QualifiedName/Identifier": t.typeName,
        "ClassOfType/QualifiedName/Identifier": t.typeName,
        "ExceptionHandler/TypeName/QualifiedName/Identifier": t.typeName,
        "UnitRef/QualifiedName/Identifier": t.namespace,
        "RequiresClause/QualifiedName/Identifier": t.namespace,
        "ModuleHeader/QualifiedName/Identifier": t.namespace,
        "CallExpression/Identifier": t.function(t.variableName),
        "CallExpression/MemberExpression/PropertyName/Identifier": t.function(t.propertyName),
        "FieldValue/Identifier": t.propertyName,
        "ArgumentName/Identifier": t.propertyName,
        "Attribute/...": t.annotation,

        "AddOp MulOp PowOp ShiftOp": t.arithmeticOperator,
        "CompareOp LtOp GtOp =": t.compareOperator,
        ":= CompoundAssign": t.definitionOperator,
        "^ .": t.derefOperator,
        "@ ..": t.operator,
        "( )": t.paren,
        "[ ] DirectiveBracket": t.squareBracket,
        ", ; :": t.separator
      })
    ]
  }),
  languageData: {
    commentTokens: {line: "//", block: {open: "{", close: "}"}},
    closeBrackets: {brackets: ["(", "[", "'", "{"]},
    indentOnInput: /^\s*(end|until|except|finally|else|private|protected|public|published)\b$/i
  }
})

/// Autocompletion for Pascal's reserved words and directives, snippets, the
/// predefined types, the common RTL and SysUtils routines and the common units.
/// It offers nothing inside strings and comments.
export const pascalCompletion: CompletionSource = pascalKeywordCompletion

/// Pascal language support, with completion for keywords, snippets, the
/// predefined types, the common routines and units, and the names declared in
/// the file.
export function pascal() {
  return new LanguageSupport(pascalLanguage, [
    pascalLanguage.data.of({autocomplete: pascalCompletion}),
    pascalLanguage.data.of({autocomplete: localCompletionSource})
  ])
}

export {parser, localCompletionSource, snippets}
