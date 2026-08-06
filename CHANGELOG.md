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
