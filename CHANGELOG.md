## Unreleased (Exercism fork)

Published as `@exercism/codemirror-lang-pascal`.

### New features

Completion offers the names declared in the file, each only where it is in
scope. A subprogram's parameters, locals and `Result` count inside it,
including inside the subprograms nested in it. Inside a method, the fields,
methods and properties of its class and the classes it inherits from count
too, and so does `Self`. After `name.` it offers the members of the type of
`name`, or the values of an enumeration.

Snippets for `program`, a unit with its interface and implementation,
`procedure`, `function`, `begin`/`end`, `if`, the three `for` loops, `while`,
`repeat`, `case`, `try`, and class and record types.

More routines from SysUtils, StrUtils and Math, and the common exception
types. Keyword completion is turned off inside strings and comments, and
after a dot.

An empty array constant `()`, an array of one record or one array, and the
shift operators `<<` and `>>` parse.

### Bug fixes

`procedure A; inline;` at the top level kept `inline` as a statement after the
header, which left the body loose from its header. The directive now belongs
to the header.

## 0.5.0 (2026-08-15)

Five readings real Pascal has and this did not.

A closure may declare locals of its own between its header and its body, which
is what Delphi's threading and messaging code is written with. A constant may
be declared where a statement belongs, and its value is any expression the
block can work out. A type parameter may be held to `constructor` as well as to
`class`, so `<T: class, constructor>` reads as the one constraint list it is.
An attribute may name what it belongs to, and a run of `[assembly: ...]` on its
own is a declaration. `namespace RemObjects.Calendar;` opens an Oxygene unit.

The angle brackets read one word further: a `>` in front of `then`, `do`,
`else`, `end`, `to`, `downto` or `of` closes a list of type arguments, because
a comparison in front of any of those has nothing on its right.

94.29% of 13111 published files parse with no error node, up from 90.22%.

## 0.4.0 (2026-08-15)

A lock statement, an operator named after the type it belongs to, an extension
method whose body is one statement written behind the header, a choice written
in words where a value belongs, and every reserved word read as a name behind a
dot. The extension list comes from the corpus harness rather than being
repeated here.

## 0.3.0 (2026-08-13)

### Dialects

Free Pascal: the power operator, `extdecl`, an operator whose body names the
type it belongs to, a type parameter held to a constraint, a member of a
generic (`TAVLTree<T>.PNode`), a routine a library exports by number, and the
Amiga bindings' `syscall` with a calling convention in front of the library
base. Free Pascal's own compiler settled two of these: `compiler/tokens.pas`
lists the operators that may be overloaded, which is where `**` came from, and
the absence of `<<` from that table is why the shift written with angle
brackets is still read as an error.

Objective-C: a protocol somebody else owns, written as
`objcprotocol external name 'NSAccessibility' (NSObjectProtocol)`.

PascalABC.NET: a function type written as an arrow (`T -> boolean`,
`(integer, integer) -> real`, `T -> ()`), a choice written in words where a
value belongs, a body of one statement behind the header, extension methods,
`lock`, a conversion operator with type parameters of its own, and an operator
whose type stands in front of the word.

### Reading

An include file that holds a piece of a `var` section, which is how Free
Pascal writes a library's whole function table. A run of modifiers with no
semicolon between them (`cdecl varargs;`), which used to lose the header in
front of it as well. Hint directives on a variable and on a record field, which
only a constant could carry before. A generic subprogram standing after a type
section, told from a generic type by a tokenizer, because the reading that
carries the answer is pruned before the answer arrives. Every reserved word as
a name behind a dot, rather than the handful that had been listed.

### Coverage

36092 files of published Pascal, 433 MiB. 95.02% parse with no error node, up
from 89.90%. Of the five projects written in Object Pascal proper, 96.44%.

The measurement now counts `.inc` and `.dpk` alongside `.pas`, `.pp`, `.dpr`
and `.lpr`. An include file is real Free Pascal and a Delphi package is real
Delphi, and leaving them out flattered every figure this package has published.
Against the narrower list the earlier releases used, 94.78%, up from 92.90%.

Set aside from that: 439 files that are meant to fail, being Pascal-P6's
conformance suite, PascalABC.NET's error tests and Free Pascal's own
must-not-compile tests. Without them, 95.70% of 35653.

## 0.2.0 (2026-08-06)

### Dialects

Free Pascal's older spellings: the bracketed directive list
(`procedure Move(...); [public, alias: 'FPC_MOVE']`), `bitpacked`, a procedural
type that is `nested`, a code page on a string type, `otherwise` in a `case`,
and a modifier that runs on without a semicolon. `object` is no longer reserved,
so standard Pascal may name a variable with it.

PascalABC.NET: `match`, `yield`, `loop`, ranges as values, the conditional
expression, `??`, `?.`, `auto` and `partial` classes, type classes, type
parameters in square brackets, `static` on a field or a method, a variable that
takes its type from its value, patterns that take a value apart, and a method
written out inside the class that declares it.

Pascaline: `joins`, `fixed`, an array written with its length, and an array
constant closed by `end`. Standard Pascal passes a subprogram as a parameter,
which had no rule at all.

### Reading

Reserved words behind a dot (`System.Type`), the shebang of an `instantfpc`
script, a modifier written in front of a header, and an include file that holds
only the values of a table.

### Coverage

Against the same 29054 files, 92.90% parse with no error node, up from 77.10%.
Of the five projects written in Object Pascal proper, 95.16%, up from 84.21%.

## 0.1.0 (2026-08-06)

### First release

Pascal language support: a Lezer grammar covering Object Pascal as Free Pascal
and Delphi compile it, plus highlighting, folding, indentation and completion.

No Lezer grammar for Pascal existed anywhere, so there was nothing to be
compatible with. What a CodeMirror 6 editor fell back on was the stream mode
carried over from CodeMirror 5, which colours keywords, strings, numbers and
comments by reading one line at a time, and leaves no tree behind.

Measured against 29054 files of published Pascal, 346 MiB drawn from Free
Pascal, Lazarus, PascalABC.NET, the Castle Game Engine, mORMot, Indy and
Pascal-P6, 77.10% parse with no error node. Of the five projects written in
Object Pascal proper, 84.21%.
