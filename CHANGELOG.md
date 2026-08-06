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
