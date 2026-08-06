import {ExternalTokenizer, InputStream, Stack} from "@lezer/lr"
import * as terms from "./parser.terms.js"
import {AsmBody, LtOp, Modifier, TypeArgsEnd, TypeArgsStart} from "./parser.terms.js"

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
  Dollar = 36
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
  "assembler cdecl compilerproc cppdecl cvar dynamic far final forward " +
  "hardfloat inline interrupt iocheck local ms_abi_cdecl ms_abi_default " +
  "mwpascal near noinline noreturn nostackframe overload override pascal " +
  "register reintroduce resident rtlproc safecall saveregisters softfloat " +
  "static stdcall sysv_abi_cdecl sysv_abi_default varargs vectorcall virtual " +
  "weakexternal winapi"
).split(" ")

for (const word of modifiers) contextual[word] = Modifier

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
        return closesTypeArgs(input.peek(after))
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
    ch == Ch.Amp
  )
}
