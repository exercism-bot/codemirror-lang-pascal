import {ExternalTokenizer, InputStream, Stack} from "@lezer/lr"
import * as terms from "./parser.terms.js"
import {
  AsmBody,
  DirectiveBracket,
  ElseBranch,
  ElseSemi,
  GenericSubprogram,
  LeadingModifier,
  LtOp,
  Modifier,
  PublicExport,
  TypeArgsEnd,
  TypeArgsStart
} from "./parser.terms.js"

const enum Ch {
  EOF = -1,
  Tab = 9,
  Newline = 10,
  Return = 13,
  Space = 32,
  Quote = 39,
  ParenL = 40,
  ParenR = 41,
  Star = 42,
  Comma = 44,
  Dot = 46,
  Slash = 47,
  Digit0 = 48,
  Digit9 = 57,
  Colon = 58,
  Semicolon = 59,
  Lt = 60,
  Eq = 61,
  Gt = 62,
  At = 64,
  UpperA = 65,
  UpperZ = 90,
  BracketL = 91,
  BracketR = 93,
  Caret = 94,
  Underscore = 95,
  LowerA = 97,
  LowerZ = 122,
  BraceL = 123,
  BraceR = 125,
  Amp = 38,
  Dollar = 36,
  DoubleQuote = 34
}

function isLetter(ch: number) {
  return (
    (ch >= Ch.LowerA && ch <= Ch.LowerZ) ||
    (ch >= Ch.UpperA && ch <= Ch.UpperZ) ||
    ch == Ch.Underscore ||
    ch >= 0xa1
  )
}

function isWordChar(ch: number) {
  return isLetter(ch) || (ch >= Ch.Digit0 && ch <= Ch.Digit9)
}

// ── Words ─────────────────────────────────────────────────────────────────────

// Every word the grammar declares, keyed by its lower-case spelling. The
// grammar names the reserved ones `kwSomething` and the directives `dirSomething`,
// so both tables are read off the terms module by that prefix, and adding a word
// means editing the grammar and nothing else.
const reserved: {[word: string]: number} = Object.create(null)
const contextual: {[word: string]: number} = Object.create(null)

for (const name in terms) {
  const id = (terms as any)[name]
  if (name.startsWith("kw")) reserved[name.slice(2).toLowerCase()] = id
  else if (name.startsWith("dir")) contextual[name.slice(3).toLowerCase()] = id
}

// The directives that take no argument and say only how a subprogram is called,
// bound or built. They are one term and one colour, because no reader wants
// `cdecl` and `stdcall` in different ones.
const modifiers = (
  "assembler async cdecl compilerproc cppdecl cvar dynamic extdecl " +
  "extensionmethod far final " +
  "forward hardfloat inline interrupt iocheck local ms_abi_cdecl ms_abi_default " +
  "mwpascal near noinline noreturn nostackframe overload override pascal " +
  "register reintroduce resident rtlproc safecall saveregisters softfloat " +
  "static stdcall sysv_abi_cdecl sysv_abi_default varargs vectorcall virtual " +
  "weakexternal winapi wasmfuncref"
).split(" ")

for (const word of modifiers) contextual[word] = Modifier

const modifierSet = new Set(modifiers)

/// Pascal does not care about case, so `End`, `end` and `END` are one word. The
/// identifier is lower-cased before it is looked up, and anything that is not a
/// reserved word stays an identifier.
export function keywords(value: string) {
  const found = reserved[value.toLowerCase()]
  return found == null ? -1 : found
}

/// The words that are reserved in one position and ordinary names in every
/// other. A unit that declares a field called `Name` and a property that reads
/// it through `read` needs both readings, so these extend the identifier rather
/// than replacing it: the parser takes the keyword where a keyword can stand
/// and the name everywhere else.
export function directives(value: string) {
  const found = contextual[value.toLowerCase()]
  return found == null ? -1 : found
}

// ── Conditional compilation ───────────────────────────────────────────────────

/// The word inside a directive, lower-cased, or `""` if the directive is not
/// one. `pos` points at the `$`.
function directiveWord(input: InputStream, pos: number) {
  let word = ""
  for (let i = pos + 1; ; i++) {
    const ch = input.peek(i)
    if (!isLetter(ch)) break
    word += String.fromCharCode(ch).toLowerCase()
  }
  return word
}

const opensCondition = /^(if|ifdef|ifndef|ifopt|ifc)$/
const closesCondition = /^(endif|ifend|endc)$/
const otherBranch = /^(else|elseif|elsec|elifc)$/

/// Everything from an `{$else}` to the `{$endif}` that closes it, skipped.
///
/// A compiler reads one branch of a conditional and an editor is shown both, so
/// a grammar that reads what is in front of it sees `TSymStr pshortstring`
/// where the file says one type or the other. Reading the first branch and
/// passing over the rest is what the compiler does with the same file, and it
/// is the only reading that yields a tree.
///
/// Conditions nest, so the branches inside this one are counted rather than
/// searched for.
export const elseBranch = new ExternalTokenizer((input: InputStream) => {
  if (input.next != Ch.BraceL || input.peek(1) != Ch.Dollar) return
  if (!otherBranch.test(directiveWord(input, 1))) return

  let depth = 0
  for (;;) {
    const ch = input.next
    if (ch == Ch.EOF) break
    if (ch == Ch.BraceL && input.peek(1) == Ch.Dollar) {
      const word = directiveWord(input, 1)
      if (opensCondition.test(word)) depth++
      else if (closesCondition.test(word)) {
        if (depth == 0) {
          while (input.next != Ch.EOF && input.next != Ch.BraceR) input.advance()
          input.advance()
          break
        }
        depth--
      }
    }
    input.advance()
  }
  input.acceptToken(ElseBranch)
})

/// The `public` that exports a symbol, told from the one that opens a section.
///
/// `procedure Start; public name '_start';` gives a routine a linker name, and
/// `public` inside a class body opens a visibility section. One word of
/// lookahead cannot separate them, because a section may hold a field called
/// `name`. Three can: only the export is followed by a name and then a string.
export const publicExport = new ExternalTokenizer((input: InputStream, stack: Stack) => {
  if (!stack.canShift(PublicExport)) return
  if (readWord(input, 0) != "public") return
  let pos = skipSpace(input, 6)
  const word = readWord(input, pos)
  if (word != "name") return
  pos = skipSpace(input, pos + 4)
  const after = input.peek(pos)
  if (after != Ch.Quote && after != Ch.DoubleQuote && !isLetter(after)) return
  input.acceptToken(PublicExport, 6)
})

// The words that open the older Free Pascal directive list. An attribute is
// the same brackets, so the word after the bracket is what tells them apart.
const bracketWords = /^(alias|cdecl|external|internconst|internproc|iocheck|public)$/

/// The `[` of `procedure Move(...); [public, alias: 'FPC_MOVE'];`, told from
/// the `[` of an attribute by the word it is followed by.
export const directiveBracket = new ExternalTokenizer((input: InputStream, stack: Stack) => {
  if (input.next != Ch.BracketL || !stack.canShift(DirectiveBracket)) return
  if (!bracketWords.test(readWord(input, skipSpace(input, 1)))) return
  input.advance()
  input.acceptToken(DirectiveBracket)
})

// The words a generic subprogram opens with, behind the word `generic`.
const genericHeaderWords = /^(class|constructor|destructor|function|operator|procedure)$/

/// The `generic` of `generic procedure Sort<T>(...)`, told from the one of
/// `generic TList<T> = class`.
///
/// Both stand where a type section is running, and the parser has to close that
/// section before it can read a subprogram. Which it should do lies one word
/// past the word it is looking at, so the grammar cannot say it and a marker
/// does not help: the reading that would have carried the answer is pruned
/// before the answer arrives. A token that has already looked settles it.
export const genericSubprogram = new ExternalTokenizer((input: InputStream, stack: Stack) => {
  if (!stack.canShift(GenericSubprogram)) return
  if (readWord(input, 0) != "generic") return
  if (!genericHeaderWords.test(readWord(input, skipSpace(input, 7)))) return
  input.acceptToken(GenericSubprogram, 7)
})

// The words a header opens with, after the modifiers in front of it.
const headerWords = /^(class|constructor|destructor|function|generic|operator|procedure|property)$/

/// A modifier written in front of what it binds rather than behind it, which is
/// how PascalABC.NET writes `static procedure` and `static count: integer`, and
/// Pascaline `overload procedure`. Behind a header the same word ends with a
/// semicolon, so what follows it is the whole of the difference, and one word
/// of lookahead is not enough to see it.
export const leadingModifier = new ExternalTokenizer((input: InputStream, stack: Stack) => {
  if (!stack.canShift(LeadingModifier)) return
  const word = readWord(input, 0)
  if (!modifierSet.has(word)) return
  // A run of these words leads something only when something they can lead
  // stands at the end of it. `cdecl varargs;` closes the header behind it, and
  // reading its first word as a leading one loses the header and the run both.
  let at = skipSpace(input, word.length)
  for (;;) {
    const next = readWord(input, at)
    if (!next) return
    if (headerWords.test(next)) return input.acceptToken(LeadingModifier, word.length)
    // A field: the name it binds, and then the colon or comma of a declaration.
    const punctuation = input.peek(skipSpace(input, at + next.length))
    if (punctuation == Ch.Colon || punctuation == Ch.Comma)
      return input.acceptToken(LeadingModifier, word.length)
    if (!modifierSet.has(next)) return
    at = skipSpace(input, at + next.length)
  }
})

/// The lower-cased word at `offset`, or `""` where no word begins there.
function readWord(input: InputStream, offset: number) {
  let word = ""
  for (let i = offset; isWordChar(input.peek(i)); i++)
    word += String.fromCharCode(input.peek(i)).toLowerCase()
  return word
}

/// The offset of the first thing at or after `offset` that is not a space.
function skipSpace(input: InputStream, offset: number) {
  let pos = offset
  for (;;) {
    const ch = input.peek(pos)
    if (ch == Ch.Space || ch == Ch.Tab || ch == Ch.Newline || ch == Ch.Return) pos++
    else return pos
  }
}

// ── Assembler ─────────────────────────────────────────────────────────────────

/// The body of an `asm` block, which is not Pascal and is not read as Pascal.
///
/// Inside it `%` marks a register, `[` an effective address and `$` a literal,
/// and a grammar that tried to parse that would spend its time being wrong. The
/// block is taken whole, up to the `end` that closes it.
///
/// Only two things in the body can hide that word: a string and a comment, both
/// of which are Pascal's own, because the assembler is being read by a Pascal
/// compiler. A label like `@@end` is not the word, so a run beginning with `@`
/// is read to its end before the word is looked at.
export const asmBlock = new ExternalTokenizer((input: InputStream, stack: Stack) => {
  if (!stack.canShift(AsmBody)) return
  const start = input.pos
  let end = start
  for (;;) {
    const ch = input.next
    if (ch == Ch.EOF) break
    if (ch == Ch.Quote) {
      input.advance()
      while (input.next != Ch.EOF && input.next != Ch.Quote && input.next != Ch.Newline)
        input.advance()
      input.advance()
      end = input.pos
    } else if (ch == Ch.BraceL) {
      while (input.next != Ch.EOF && input.next != Ch.BraceR) input.advance()
      input.advance()
      end = input.pos
    } else if (ch == Ch.Slash && input.peek(1) == Ch.Slash) {
      while (input.next != Ch.EOF && input.next != Ch.Newline) input.advance()
      end = input.pos
    } else if (ch == Ch.ParenL && input.peek(1) == Ch.Star) {
      input.advance(2)
      while (input.next != Ch.EOF && !(input.next == Ch.Star && input.peek(1) == Ch.ParenR))
        input.advance()
      input.advance(2)
      end = input.pos
    } else if (isWordChar(ch) || ch == Ch.At || ch == Ch.Dot) {
      const wordStart = input.pos
      let word = ""
      while (isWordChar(input.next) || input.next == Ch.At || input.next == Ch.Dot) {
        word += String.fromCharCode(input.next)
        input.advance()
      }
      if (word.toLowerCase() == "end") {
        end = wordStart
        break
      }
      end = input.pos
    } else {
      input.advance()
      end = input.pos
    }
  }
  if (end > start) input.acceptTokenTo(AsmBody, end)
})

// ── Angle brackets ────────────────────────────────────────────────────────────

/// `TList<Integer>` and `a < b` open on the same character, and nothing in the
/// character says which.
///
/// Where a type belongs there is no comparison to be had, and the parser knows
/// it: `canShift` on the comparison operator is false wherever a type parameter
/// list is being read. That settles `type TPair<K, V> = record` and
/// `procedure Sort<T>(...)`.
///
/// Where an expression belongs both are possible, and the answer is further
/// along the line. A closing angle followed by a bracket, a dot or the end of
/// the statement belongs to a type; one followed by a name belongs to a
/// comparison, because `a < b and c > d` closes on a name and is two of them.
/// The scan gives up on the first character a type could not hold, and on the
/// end of the line, so a comparison is never read to the end of the file.
export const angles = new ExternalTokenizer(
  (input: InputStream, stack: Stack) => {
    // PascalABC.NET writes `&<T>` where there is nothing to settle, and the
    // ampersand is what says so.
    if (input.next == Ch.Amp && input.peek(1) == Ch.Lt && stack.canShift(TypeArgsStart)) {
      input.advance(2)
      input.acceptToken(TypeArgsStart)
      return
    }
    if (input.next == Ch.Lt) {
      if (!stack.canShift(TypeArgsStart)) return
      if (!stack.canShift(LtOp) || genericAhead(input)) {
        input.advance()
        input.acceptToken(TypeArgsStart)
      }
      return
    }
    if (input.next == Ch.Gt && stack.canShift(TypeArgsEnd)) {
      input.advance()
      input.acceptToken(TypeArgsEnd)
    }
  },
  {contextual: true}
)

/// Whether the angle bracket at the cursor closes on something only a type
/// argument list is ever followed by.
function genericAhead(input: InputStream) {
  if (input.peek(1) == Ch.Gt || input.peek(1) == Ch.Eq) return false
  let depth = 0
  for (let pos = 0; pos < 200; pos++) {
    const ch = input.peek(pos)
    if (ch == Ch.EOF) return false
    if (ch == Ch.Lt) {
      depth++
    } else if (ch == Ch.Gt) {
      if (--depth == 0) {
        let after = pos + 1
        while (input.peek(after) == Ch.Space || input.peek(after) == Ch.Tab) after++
        if (closesTypeArgs(input.peek(after))) return true
        return followsTypeArgs(wordAt(input, after))
      }
    } else if (!isTypeChar(ch)) {
      return false
    }
  }
  return false
}

/// What may follow a list of type arguments and may not follow a comparison.
/// Every one is punctuation. A name is deliberately left out.
function closesTypeArgs(ch: number) {
  return (
    ch == Ch.ParenL ||
    ch == Ch.ParenR ||
    ch == Ch.BracketL ||
    ch == Ch.BracketR ||
    ch == Ch.Dot ||
    ch == Ch.Comma ||
    ch == Ch.Semicolon ||
    ch == Ch.Colon ||
    ch == Ch.Eq ||
    ch == Ch.Gt ||
    ch == Ch.EOF
  )
}

/// The words that can stand after a list of type arguments and cannot stand
/// after a comparison, because a comparison would have nothing on its right.
/// `if Value.AsType<Boolean> then` is the line they are here for.
function followsTypeArgs(word: string) {
  return (
    word == "then" ||
    word == "do" ||
    word == "else" ||
    word == "end" ||
    word == "to" ||
    word == "downto" ||
    word == "of"
  )
}

/// The semicolon somebody put in front of an `else`.
///
/// `if a then b; else c` is a syntax error to every Pascal compiler there is,
/// and it is written all the same: the semicolon ends a statement everywhere
/// else in the language, and a hand that has typed a hundred of them types one
/// more. An editor that greys out the rest of the file over it is no use to the
/// person about to fix it.
///
/// The grammar cannot ask for the semicolon itself, because the one that
/// separates two statements is the same character in the same place, and a rule
/// that took either would leave every statement list ambiguous. So the question
/// is settled here, where the `else` behind it can be seen, and only where the
/// parser has an `else` still to come.
export const elseSemicolon = new ExternalTokenizer(
  (input: InputStream, stack: Stack) => {
    if (input.next != Ch.Semicolon || !stack.canShift(ElseSemi)) return
    let pos = 1
    for (;;) {
      const ch = input.peek(pos)
      if (ch != Ch.Space && ch != Ch.Tab && ch != Ch.Newline && ch != Ch.Return) break
      pos++
    }
    if (wordAt(input, pos) != "else" || isWordChar(input.peek(pos + 4))) return
    input.advance()
    input.acceptToken(ElseSemi)
  },
  {contextual: true}
)

/// The word at `offset`, lower-cased, or `""` where there is no word there.
function wordAt(input: InputStream, offset: number) {
  let word = ""
  for (let pos = offset; word.length < 8; pos++) {
    const ch = input.peek(pos)
    if (!isWordChar(ch)) break
    word += String.fromCharCode(ch).toLowerCase()
  }
  return word
}

/// What may stand inside a list of type arguments: names, the dots of a
/// qualified one, the commas between them, a nested list and a pointer.
function isTypeChar(ch: number) {
  return (
    isWordChar(ch) ||
    ch == Ch.Space ||
    ch == Ch.Tab ||
    ch == Ch.Comma ||
    ch == Ch.Dot ||
    ch == Ch.Caret ||
    // A constraint on a type parameter: `<T: TMyClass>`.
    ch == Ch.Colon ||
    // Two parameters of one generic, each held to something of its own:
    // `<TResult: class, constructor; TParams: TUrlParam>`. The comma separates
    // what one parameter is held to and the semicolon separates the parameters.
    ch == Ch.Semicolon ||
    ch == Ch.Amp
  )
}
