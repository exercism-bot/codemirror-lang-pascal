// lezer-generator writes parser.terms.js next to the parser it generates. Only
// the terms the external tokenizers produce are declared here; the rest of the
// file is the parser's own business.
//
// The words are not listed. They are all named `kwSomething`, `dirSomething` or
// `atomSomething`, and tokens.ts reads them off the module by those prefixes so
// that adding a word means editing the grammar and nothing else.
export declare const AsmBody: number
export declare const LtOp: number
export declare const Modifier: number
export declare const TypeArgsEnd: number
export declare const TypeArgsStart: number
