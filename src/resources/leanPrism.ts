/**
 * Lean 4 syntax highlighting for the blog's code blocks.
 *
 * Posts use `react-syntax-highlighter`'s Prism build, which is backed by
 * `refractor`. Refractor ships no Lean grammar, so `language="lean"` blocks
 * used to render as plain grey text. Registering this grammar on the shared
 * refractor instance (imported once in src/index.tsx) gives every Lean block
 * on the site color, using the same theme (vscDarkPlus) as the other languages.
 */
import refractor from 'refractor';

// Words that start declarations, commands and terms.
const KEYWORDS = [
    'theorem', 'lemma', 'def', 'example', 'abbrev', 'instance', 'structure',
    'class', 'inductive', 'axiom', 'opaque', 'where', 'deriving', 'extends',
    'namespace', 'section', 'end', 'open', 'export', 'import', 'variable',
    'universe', 'noncomputable', 'private', 'protected', 'partial', 'unsafe',
    'mutual', 'macro', 'syntax', 'macro_rules', 'notation', 'infix', 'infixl',
    'infixr', 'prefix', 'postfix', 'set_option', 'attribute', 'fun', 'by',
    'do', 'let', 'have', 'show', 'from', 'at', 'with', 'match', 'if', 'then',
    'else', 'for', 'in', 'return', 'mut', 'calc', 'termination_by',
    'decreasing_by',
];

// Common tactics (shown like function names).
const TACTICS = [
    'intro', 'intros', 'rintro', 'constructor', 'exact', 'apply', 'refine',
    'rfl', 'simp', 'simp_all', 'simpa', 'dsimp', 'grind', 'cases', 'rcases',
    'obtain', 'induction', 'omega', 'decide', 'linarith', 'nlinarith', 'ring',
    'norm_num', 'use', 'exists', 'exfalso', 'contradiction', 'assumption',
    'trivial', 'unfold', 'rw', 'rewrite', 'aesop', 'tauto', 'left', 'right',
    'split', 'specialize', 'generalize', 'subst', 'congr', 'ext', 'funext',
    'positivity', 'gcongr', 'sorry', 'repeat', 'first', 'try', 'all_goals',
    'any_goals', 'next', 'case',
];

const words = (list: string[]) =>
    new RegExp(`(^|[^\\w'.])(?:${list.join('|')})(?![\\w'!?])`);

function lean(Prism: any) {
    Prism.languages.lean = {
        comment: [
            { pattern: /\/-[\s\S]*?-\//, greedy: true },
            { pattern: /--.*/, greedy: true },
        ],
        string: { pattern: /"(?:\\.|[^\\"])*"/, greedy: true },
        char: { pattern: /'(?:\\.|[^\\'])'/, alias: 'string' },
        attribute: { pattern: /@\[[^\]]*\]/, alias: 'attr-name' },
        // The name right after `theorem`, `def`, ... is shown as a function name.
        'decl-name': {
            pattern:
                /(\b(?:theorem|lemma|def|abbrev|instance|structure|class|inductive|axiom|opaque)\s+)[^\s:({[⦃]+/,
            lookbehind: true,
            alias: 'function',
        },
        keyword: [
            { pattern: words(KEYWORDS), lookbehind: true },
            /[∀∃λΠΣ]/,
        ],
        tactic: { pattern: words(TACTICS), lookbehind: true, alias: 'function' },
        builtin: {
            pattern: /(^|[^\w'.])(?:Prop|Type|Sort|True|False)(?![\w'])/,
            lookbehind: true,
        },
        // Capitalized names like `Nat`, `And.symm`, `List.map`.
        'class-name': /@?\b[A-Z][\w']*(?:\.[\w'!?]+)*/,
        number: /\b\d+(?:\.\d+)?\b/,
        operator: /:=|=>|<-|->|[→←↔∧∨¬≠≤≥×∘⁻¹•∣]|[+\-*/%^=<>|&!$]+/,
        punctuation: /[⟨⟩()[\]{}⦃⦄,;:.·]/,
    };
}
lean.displayName = 'lean';
lean.aliases = ['lean4'];

if (!refractor.registered('lean')) {
    refractor.register(lean);
}

export {};
