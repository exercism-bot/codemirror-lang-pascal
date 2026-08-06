# @codincod/codemirror-lang-pascal [![NPM version](https://img.shields.io/npm/v/@codincod/codemirror-lang-pascal.svg)](https://www.npmjs.org/package/@codincod/codemirror-lang-pascal)

[ [**CHANGELOG**](https://codeberg.org/reeven/codemirror-lang-pascal/src/branch/master/CHANGELOG.md) ]

This package implements Pascal language support for the
[CodeMirror](https://codemirror.net/) code editor, using a
[Lezer](https://lezer.codemirror.net/) grammar written for this package.

No Lezer grammar for Pascal existed before this one. A Pascal file in a
CodeMirror 6 editor was read by the stream mode carried over from CodeMirror 5,
which recognises keywords, strings, numbers and comments, and has no tree to
fold, indent or navigate by.

Written in part for [CodinCod](https://codincod.com/), a competitive coding
platform, where it colours the editor people solve puzzles in.

This code is released under an
[MIT license](https://codeberg.org/reeven/codemirror-lang-pascal/src/branch/master/LICENSE).

## Usage

```javascript
import {EditorView, basicSetup} from "codemirror"
import {pascal} from "@codincod/codemirror-lang-pascal"

const view = new EditorView({
  parent: document.body,
  doc: `unit Greeting;

interface

type
  TGreeter = class
  private
    FName: string;
  public
    constructor Create(const AName: string);
    procedure Say;
  end;

implementation

constructor TGreeter.Create(const AName: string);
begin
  FName := AName;
end;

procedure TGreeter.Say;
begin
  WriteLn('hello, ', FName);
end;

end.
`,
  extensions: [basicSetup, pascal()]
})
```

## Coverage

Object Pascal as Free Pascal and Delphi compile it. Units, programs, libraries
and packages; classes, records, interfaces, helpers and metaclasses; properties
with their specifiers; generics on both the Delphi spelling and the Free Pascal
one; variant records; procedural types; RTTI attributes; the whole directive
vocabulary; inline variables; anonymous methods; assembler blocks; and every
number and string spelling the two compilers accept.

The top level is deliberately looser than a compiler's. An editor is shown
fragments as often as whole files, so a bare statement, a lone declaration and a
unit cut off halfway all parse.

Measured against 29054 files of published Pascal, 346 MiB, 77.10% parse with no
error node. By project:

| Project | Files | Clean |
| --- | ---: | ---: |
| Free Pascal | 17280 | 83.89% |
| Lazarus | 4310 | 87.82% |
| PascalABC.NET | 4404 | 43.30% |
| Castle Game Engine | 1429 | 79.22% |
| mORMot | 561 | 80.93% |
| Indy | 556 | 82.55% |
| Pascal-P6 | 514 | 32.68% |

The two at the bottom are the two that are not Object Pascal. PascalABC.NET has
tuples, slices, `if` expressions, triple-quoted strings and parameterless
lambdas of its own. Pascal-P6 is Pascaline, with `module`, `view` and an
overloading syntax no other compiler reads. The five Object Pascal projects
together are 84.21% clean.

The corpus does not ship with this package. Every project in it has its own
licence, so `npm run corpus` takes the path to your own copy.

## What a tokenizer has to settle

Four things about Pascal cannot be written as grammar rules, and they are the
whole of `tokens.ts`.

**Case does not matter.** `BEGIN`, `Begin` and `begin` are one word, and real
code uses all three. The reserved words are therefore recognised by a function
that lowercases a word before looking it up, rather than by a list of literals
in the grammar file.

**Most of the words are not reserved.** `read`, `write`, `name`, `index`,
`message`, `default`, `private` and the calling conventions are directives. They
mean something in one position and are ordinary names everywhere else, and a
single unit will often use one both ways. They come in through
`@external extend`, which offers the parser the keyword and leaves the
identifier standing wherever the keyword cannot go.

**An angle bracket is two different things.** `TList<Integer>` and `a < b` open
on the same character. Where a type belongs there is no comparison to be had and
the parser says so. Where an expression belongs the answer is further along the
line, so the tokenizer reads ahead to find it.

**An assembler block is not Pascal.** `asm ... end` holds another language, with
its own comment characters and its own uses for `[` and `%`. It is taken whole
by a tokenizer that looks only for the `end` that closes it.

## What the tree does not say

**A subprogram body is a sibling of its header, never a child of another
subprogram.** Nothing before the body says whether there will be one: an
interface entry, a `forward`, an `external` and a full definition all open the
same way, and the answer can be thousands of lines off. A parser that goes
looking nests every header in a unit's interface section inside the one above
it, and buries `implementation` at the bottom. So a header ends the moment the
next declaration starts, and a procedure nested in another stands beside it.
Folding, indentation and highlighting want the body, and none of them wants the
nesting.

**A parenthesised list is not read for meaning.** The same brackets spell a
call, an index, an enumeration, a record constant and an array constant, and
which one is meant depends on what the name in front of them refers to. This
grammar knows what no name refers to, so it separates the five by what is inside
the brackets and no further.

**`^A` is a name, not a control character.** Turbo Pascal wrote control
characters as a caret and a letter, and Delphi still accepts `#13^J`. The same
caret spells a pointer dereference, and `PLooper^` and `^ALooper` differ only in
which side of the name it falls on. Real code dereferences constantly and writes
control characters rarely, so the caret is always the operator.

**A few PascalABC.NET spellings are left out.** Tuples, slices, `if` used as an
expression, `'''` strings and parameterless lambdas belong to a dialect the
grammar does not otherwise follow, and each of them collides with something
Object Pascal writes.
