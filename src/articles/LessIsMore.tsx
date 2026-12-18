import { ArticleProps } from '../resources/interfaces/ArticleProps';
import { Tags } from '../resources/enums/Tags';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

// "Big Proof and the Age of AI-Generated Mathematics" — blog version of my
// December 2026 paper "Less is More" on compressing Lean proofs.
// The opening sections (Introduction, Background) are from my first draft;
// everything from the running example on follows the final paper.

const handProof = `theorem and_commutativity_by_hand : ∀ p q : Prop, p ∧ q → q ∧ p := by {
  intro p q h1
  constructor
  have h2 := h1.right
  exact h2
  have h3 := h1.left
  exact h3
}`;

const codeBlockStyle = {
    minWidth: 0,
    fontSize: '0.875rem',
    padding: '0 6%',
    margin: 0,
    boxSizing: 'border-box' as const,
    width: '100%',
    maxWidth: '90vw',
    overflowX: 'auto' as const,
};

// Figures are drawn on white, so they get a white card in dark mode too.
const figureStyle = {
    margin: '2rem 0',
    textAlign: 'center' as const,
};

const figureImgStyle = {
    width: '100%',
    height: 'auto',
    background: '#ffffff',
    borderRadius: '8px',
    border: '1px solid var(--border-subtle)',
};

const figCaptionStyle = {
    fontSize: '0.8rem',
    color: 'var(--text-muted)',
    fontStyle: 'italic' as const,
    marginTop: '0.6rem',
    lineHeight: 1.5,
};

const tableWrapStyle = {
    overflowX: 'auto' as const,
    margin: '1.5rem 0 2rem',
};

const tableStyle = {
    borderCollapse: 'collapse' as const,
    width: '100%',
    fontSize: '0.85rem',
    color: 'var(--text-body)',
};

const thStyle = {
    textAlign: 'left' as const,
    padding: '0.45rem 0.6rem',
    borderBottom: '2px solid var(--border)',
    color: 'var(--text-bright)',
    fontWeight: 600,
    whiteSpace: 'nowrap' as const,
};

const tdStyle = {
    padding: '0.4rem 0.6rem',
    borderBottom: '1px solid var(--border-subtle)',
    verticalAlign: 'top' as const,
};

const numStyle = { ...tdStyle, textAlign: 'right' as const };
const numHeadStyle = { ...thStyle, textAlign: 'right' as const };

const refListStyle = {
    fontSize: '0.85rem',
    lineHeight: 1.6,
};

// Numbered citation that jumps to the reference list at the bottom.
const Cite = ({ n }: { n: number[] }) => (
    <>
        [
        {n.map((k, i) => (
            <span key={k}>
                {i > 0 && ', '}
                <a href={`#ref-${k}`}>{k}</a>
            </span>
        ))}
        ]
    </>
);

const proofs: [string, string, string, number, number, number, string][] = [
    ['11', '@And.symm', 'Library reuse', 1, 9, 1, '0.110'],
    ['10', 'fun _ _ => And.symm', 'Library reuse', 1, 15, 9, '0.151'],
    ['8', 'fun _ _ h => ⟨h.2, h.1⟩', 'Direct', 1, 17, 31, '0.204'],
    ['7', 'fun p q h => And.intro h.right h.left', 'Direct', 1, 30, 31, '0.213'],
    ['1', 'by hand (Figure 2)', 'Direct', 8, 65, 37, '0.319'],
    ['5', 'intro p q h; obtain ⟨hp, hq⟩ := h; …', 'Destructuring', 7, 51, 43, '0.254'],
    ['2', 'intro p q h1; cases h1 with …', 'Destructuring', 7, 51, 85, '0.330'],
    ['9', 'fun _ _ ⟨hp, hq⟩ => ⟨hq, hp⟩', 'Destructuring', 1, 21, 141, '0.428'],
    ['6', 'intro p q ⟨hp, hq⟩; exact ⟨hq, hp⟩', 'Destructuring', 4, 26, 142, '0.495'],
    ['4', 'grind', 'Automation', 3, 5, 207, '0.394'],
    ['3', 'simp_all', 'Automation', 3, 8, 265, '0.507'],
];

const references: JSX.Element[] = [
    <>
        OpenAI.{' '}
        <a href="https://openai.com/index/navier-stokes-solution/" target="_blank" rel="noreferrer">
            On the Navier–Stokes Millennium Prize Problem
        </a>
        . September 8, 2026.
    </>,
    <>
        K. Buzzard.{' '}
        <a href="https://xenaproject.wordpress.com/2026/11/12/and-the-proof-is-checked-in-lean/" target="_blank" rel="noreferrer">
            "…and the proof is checked in Lean."
        </a>{' '}
        <em>Xena Project</em> blog, November 12, 2026.
    </>,
    <>
        L. Alpöge.{' '}
        <a href="https://alpo.ge/remark.pdf" target="_blank" rel="noreferrer">
            Remark
        </a>
        . Note and Lean archive, November 20, 2026.
    </>,
    <>
        W. D. Banks.{' '}
        <a href="https://arxiv.org/abs/2612.09198" target="_blank" rel="noreferrer">
            The Alpöge–Claude proof of the Riemann hypothesis
        </a>
        . arXiv:2612.09198, 2026.
    </>,
    <>
        Axiom.{' '}
        <a href="https://axiommath.ai/research/the-enormous-theorem-formalized/" target="_blank" rel="noreferrer">
            Formalizing the Enormous Theorem
        </a>
        . October 26, 2026.
    </>,
    <>
        Anthropic.{' '}
        <a href="https://www.anthropic.com/research/formalizing-fermats-last-theorem" target="_blank" rel="noreferrer">
            Formalizing Fermat's Last Theorem
        </a>
        . September 4, 2026.
    </>,
    <>
        OpenAI.{' '}
        <a href="https://openai.com/index/sharing-ai-progress-in-mathematics/" target="_blank" rel="noreferrer">
            Sharing AI progress in mathematics
        </a>
        . October 6, 2026.
    </>,
    <>
        N. Dubois.{' '}
        <a href="https://tech-insider.org/openai-722-math-manuscripts-unreleased-model-2026/" target="_blank" rel="noreferrer">
            OpenAI's unreleased-model math repository: 722 manuscripts at launch, 721 on November 13, and what backs them
        </a>
        . <em>Tech Insider</em>, October 7, 2026.
    </>,
    <>
        Lean FRO.{' '}
        <a href="https://lean-lang.org/use-cases/mathlib/" target="_blank" rel="noreferrer">
            Mathlib: a foundation for formal mathematics research and verification
        </a>
        . <em>Lean Use Cases</em>. Accessed December 17, 2026.
    </>,
    <>
        Mathlib Initiative.{' '}
        <a href="https://mathlib-initiative.org/roadmap/" target="_blank" rel="noreferrer">
            Roadmap
        </a>
        . Accessed December 17, 2026.
    </>,
    <>
        L. de Moura and S. Ullrich.{' '}
        <a href="https://doi.org/10.1007/978-3-030-79876-5_37" target="_blank" rel="noreferrer">
            The Lean 4 theorem prover and programming language
        </a>
        . In <em>Automated Deduction – CADE 28</em>, LNCS vol. 12699, pp. 625–635. Springer, 2021.
    </>,
    <>
        J. Avigad, L. de Moura, S. Kong, and S. Ullrich.{' '}
        <a href="https://lean-lang.org/theorem_proving_in_lean4/" target="_blank" rel="noreferrer">
            <em>Theorem Proving in Lean 4</em>
        </a>
        . Online textbook.
    </>,
    <>
        J. Rissanen.{' '}
        <a href="https://doi.org/10.1016/0005-1098(78)90005-5" target="_blank" rel="noreferrer">
            Modeling by shortest data description
        </a>
        . <em>Automatica</em>, 14(5):465–471, 1978.
    </>,
    <>
        P. Grünwald.{' '}
        <a href="https://arxiv.org/abs/math/0406077" target="_blank" rel="noreferrer">
            A tutorial introduction to the minimum description length principle
        </a>
        . arXiv:math/0406077, 2004.
    </>,
    <>
        P.-N. Tan, M. Steinbach, A. Karpatne, and V. Kumar.{' '}
        <a href="https://www-users.cse.umn.edu/~kumar001/dmbook/ch3_classification.pdf" target="_blank" rel="noreferrer">
            <em>Introduction to Data Mining</em>
        </a>
        , 2nd ed., Chapter 3, p. 161. Pearson, 2018.
    </>,
    <>
        Lean FRO.{' '}
        <a href="https://lean-lang.org/doc/reference/latest/The--grind--tactic/" target="_blank" rel="noreferrer">
            The <code>grind</code> tactic
        </a>
        . In <em>The Lean Language Reference</em>.
    </>,
    <>
        T. Zhu, J. Clune, J. Avigad, A. Q. Jiang, and S. Welleck.{' '}
        <a href="https://arxiv.org/abs/2506.07477" target="_blank" rel="noreferrer">
            Premise selection for a Lean hammer
        </a>
        . In <em>ICLR</em>, 2026. arXiv:2506.07477.
    </>,
    <>
        J. L. Massey.{' '}
        <a href="https://doi.org/10.1109/ISIT.1994.394764" target="_blank" rel="noreferrer">
            Guessing and entropy
        </a>
        . In <em>Proc. IEEE International Symposium on Information Theory</em>, 1994.
    </>,
    <>
        E. Arıkan.{' '}
        <a href="https://doi.org/10.1109/18.481781" target="_blank" rel="noreferrer">
            An inequality on guessing and its application to sequential decoding
        </a>
        . <em>IEEE Transactions on Information Theory</em>, 42(1):99–105, 1996.
    </>,
    <>
        K. Rögnvaldsson, N. Mündler-Sasahara, J. Dekoninck, and M. Vechev.{' '}
        <a href="https://www.alphaxiv.org/abs/2611.leanlean" target="_blank" rel="noreferrer">
            LeanLean: benchmarking repository-scale Lean proof compression
        </a>
        . Preprint, 2026.
    </>,
    <>
        K. Zheng, J. M. Han, and S. Polu.{' '}
        <a href="https://arxiv.org/abs/2109.00110" target="_blank" rel="noreferrer">
            miniF2F: a cross-system benchmark for formal Olympiad-level mathematics
        </a>
        . In <em>ICLR</em>, 2022.
    </>,
    <>
        A. Gu, B. Piotrowski, F. Gloeckle, K. Yang, and A. H. Markosyan.{' '}
        <a href="https://arxiv.org/abs/2510.15700" target="_blank" rel="noreferrer">
            ProofOptimizer: training language models to simplify proofs without human demonstrations
        </a>
        . arXiv:2510.15700, 2025.
    </>,
    <>
        S. Rao, A. Gupta, A. K. Nair, and M. Tayal.{' '}
        <a href="https://arxiv.org/abs/2611.36985" target="_blank" rel="noreferrer">
            Par for the proof: agentic compression of Lean 4 proofs under exact compiler feedback
        </a>
        . arXiv:2611.36985, 2026.
    </>,
    <>
        V. Aksenov, E. Bodnia, M. H. Freedman, and M. Mulligan.{' '}
        <a href="https://arxiv.org/abs/2603.20396" target="_blank" rel="noreferrer">
            Compression is all you need: modeling mathematics
        </a>
        . arXiv:2603.20396, 2026.
    </>,
    <>
        N. Nikolaou.{' '}
        <a href="https://arxiv.org/abs/2611.31811" target="_blank" rel="noreferrer">
            How far apart are two proofs? Measuring proof dissimilarity in a proof kernel and in Lean/Mathlib
        </a>
        . arXiv:2611.31811, 2026.
    </>,
    <>
        T. Tao.{' '}
        <a href="https://teorth.github.io/tao-web/slides/math-2-0-caltech-2026.pdf" target="_blank" rel="noreferrer">
            Math 2.0
        </a>
        . Slides, October 2026.
    </>,
];

const LessIsMore: ArticleProps = {
    route: '/big-proof',
    title: 'Big Proof and the Age of AI-Generated Mathematics',
    pics: ['astElevenProofsGrid.gif'],
    caption: 'What should Big Proof compress? Not lines of code.',
    createdDate: '2026-12-17',
    ogImage: 'bigProofOg.png',
    termName: 'Big Proof',
    termDescription:
        'The corporations seeking mathematically super-intelligent models, such as Anthropic, OpenAI, DeepMind and Axiom Math, that produce AI-generated, provably correct mathematics at scale in Lean.',
    tags: [Tags.Computation, Tags.Math],
    content: [
        <p>
            <em>
                Prefer a paper?{' '}
                <a href="/papers/less-is-more.pdf" target="_blank" rel="noreferrer">
                    Read the PDF version.
                </a>
            </em>
        </p>,
        <h2>Introduction</h2>,
        <p>
            The year 2026 will go down in history as the year that Large Language
            Models completely transformed the disciplines of mathematics and
            theoretical computer science. AI research labs used their vast resources
            to find novel solutions to longstanding mathematical problems or their
            formalizations. On September 8, an internal OpenAI system found a
            proposed solution to the Navier-Stokes Millennium Prize problem, for the
            version where an outside force drives the fluid <Cite n={[1]} />, with
            the accompanying Lean proof totaling 640,000+ lines of code (LoC){' '}
            <Cite n={[2]} />. Levent Alpöge used Anthropic's Claude to find a proof
            of the Riemann Hypothesis, which he released in November without a
            research paper <Cite n={[3]} />, and instead produced a total of
            17,000,000+ lines of Lean code <Cite n={[4]} />. The largest of these
            math drops came from AI start-up Axiom Math in late October, which
            formalized the Classification of Finite Simple Groups, totaling 43,100,000+ lines of code in Lean <Cite n={[5]} />.
        </p>,
        <p>
            When large technology companies began dominating the news media in the
            2010s, the term "Big Tech" was coined. I would like to distinguish
            between the companies working on the proofs mentioned above and "Big
            Tech" giants like Meta, Amazon, or Apple. The corporations capable of
            and motivated enough to endeavor into AI-generated, provably correct
            mathematics at scale are not the "Big Tech" of old. Instead, these
            newcomers are interested in making smarter AIs by training them to
            reason like humans through the language of mathematics. This
            mathematical training has given rise to models capable of reasoning at
            levels no human is capable of. This, in turn, led to the avalanche of
            mathematical progress that has dominated the second half of 2026{' '}
            <Cite n={[6, 7, 8]} />. For this reason, I believe a new term is needed
            to describe the corporations seeking mathematically super-intelligent
            models, and I have coined the term <strong>"Big Proof"</strong> to refer
            to Anthropic, OpenAI, DeepMind, Axiom Math, and more.
        </p>,
        <p>
            The scale of Big Proof's mathematical achievements in 2026 cannot be
            overstated, and neither can the sheer size of the verifiably correct
            Lean code that accompanied each achievement. To put size in perspective,
            the largest human-made Lean project is the community-driven formalized
            mathematics library "Mathlib", which "follows rigorous design principles
            that prioritize abstraction, generality, and composability"{' '}
            <Cite n={[9]} />. Mathlib is 2,000,000+ lines of Lean code written by
            750+ contributors over many years <Cite n={[10]} />. Like any computer
            program, every additional line of Lean code written along the way to
            formally proving a theorem uses up precious storage, memory, networking,
            and compute. Even with the Lean ecosystem being as efficient as it is
            today (and it is very efficient), a Lean proof in the tens of millions
            of lines requires a nontrivial amount of resources just to compile and
            certify through the Lean checker.
        </p>,
        <p>
            In addition to resource consumption, the substantial size of the proofs
            hinders any true attempt at human understanding. Human understanding of
            AI-generated proofs is a much larger topic outside of the scope of this
            post, but in an effort to contribute towards a future of human-centered
            mathematics, I claim without evidence that proofs made by Big Proof
            should be smaller than they are today if humans intend to extract
            utility and insights from their contributions. So if Big Proof were to
            try to compress their proofs, what should they be minimizing? Lines of
            Code? Characters typed? Compiled output checked by Lean's kernel? This
            is my attempt at answering this question using information theory's
            Minimum Description Length principle. At the end, you should be
            convinced that any attempt at minimizing proof size should be aiming to
            compress the elaborated Expression Abstract Syntax Tree (AST) as much as
            possible. This is because the time it takes for Lean to elaborate and
            certify a proof is directly correlated with the size of the Expression
            AST of said proof (Spearman correlation of +0.96).
        </p>,
        <hr />,
        <h2>Background</h2>,
        <h3>How Lean checks a proof</h3>,
        <p>
            Lean's creator Leonardo de Moura rewrote Lean three times, and Lean's
            4th iteration was made with extensibility and customization as
            first-class principles during its research and development. Lean now
            unifies various steps of the "proof development life cycle," previously
            handled by separate technologies, in a single language and ecosystem:
            writing formal specifications, building production-ready
            implementations, and proving that the implementations satisfy the
            specifications <Cite n={[11]} />. Leonardo's emphasis on rebuilding Lean
            to be a self-contained ecosystem for formal verification is why Big
            Proof has chosen it as the substrate with which to build their
            mathematically super-intelligent models. So how does it work?
        </p>,
        <figure style={figureStyle}>
            <img
                src={require(`../articles/pics/lessIsMorePipeline.png`)}
                style={figureImgStyle}
                alt="A proof as a message: you or an AI write tactics, the Elaborator turns them into an Expr AST, and Lean accepts or rejects it"
            />
            <figcaption style={figCaptionStyle}>
                Figure 1. A proof as a message from a sender to a receiver. The
                question marks are the three ways I measure its length.
            </figcaption>
        </figure>,
        <p>
            Before Lean can certify anything, you must formally state what you are
            trying to prove, usually referred to as a formal statement, claim, or
            theorem (if it's already known to be true). Formal statements are proven
            by finding the correct sequence of transformations (called "tactics" in
            Lean <Cite n={[12]} />), which break the proof goal into smaller and
            smaller goals until there is nothing left to prove. Like writing software, there are many different
            sequences of tactics that prove a statement to be True, but there are
            usually many orders of magnitude more ways to get the tactics wrong and
            fail to prove the truthfulness of a True statement. So finding the right
            sequence of tactics is "the name of the game" when it comes to building
            formal proofs. Once the proof is written, Lean passes the sequence of
            tactics to its Elaborator, which converts the tactics into an Expression
            AST the Lean kernel can understand.
        </p>,
        <p>
            The Lean Kernel is able to check proofs of formal statements through the
            formal logical system of Dependent Type Theory, which is directly
            related to the Curry-Howard Correspondence between proofs and programs.
            Repeated expressions in the Expression AST can be shared instead of
            stored twice, which turns the tree into an Expression Directed Acyclic
            Graph (DAG). The proof is then passed to the Lean Kernel checker and
            certified to be True, or the Kernel throws a compilation error. So to reiterate, the human or AI writing the proof sends a
            message to the Lean Kernel checker, which produces a boolean result that
            we are interested in. What does this sound like?
        </p>,
        <h3>Proofs as messages (MDL)</h3>,
        <p>
            The Minimum Description Length principle <Cite n={[13, 14]} /> is an
            information theoretic approach to the sharing of information between a
            Sender and a Receiver. It states that a good encoding model of a message
            must have a total description length less than the number of bits
            required to encode the entire information. This implies that a message
            between two parties should use an encoding that minimizes the amount of
            information used to wholly describe the message <Cite n={[15]} />. If we
            model the proof certification process in an information theoretic
            framing, humans and AIs (Senders) write proofs (Messages) for the Lean
            Kernel (Receiver) to check. The MDL principle states a good encoding of
            the proof should minimize the quantity of the information used to
            describe the same message. With this application of MDL on the proof
            engineering process, the question becomes: what encoding of our proof
            message should humans/AI minimize, to describe the same message to the
            Kernel? In this experiment, I compared three ways of measuring the size
            of a proof: the number of lines of code, the number of characters typed,
            and the number of nodes in the Expression AST generated by Lean's
            elaborator. Which one is the best encoding model that compresses the
            total description length of a proof, therefore minimizing resource use
            during the certification process and potentially reducing proof
            complexity in an effort to extract human insights from a new proof?
        </p>,
        <hr />,
        <h2>
            Running Example: <code>and_commutativity</code>
        </h2>,
        <p>
            Let's make the above clear with a small example: the commutativity of
            the logical operator AND (∧). It says that if "p and q" is true, then "q
            and p" is also true. In Lean, this is written as{' '}
            <code>∀ p q : Prop, p ∧ q → q ∧ p</code>, which reads as "for all
            propositions p and q, p and q implies q and p". There are many ways to
            prove this theorem, and Figure 2 shows the one I wrote by hand. It has
            three parts:
        </p>,
        <ol>
            <li>
                <strong>Assume what we are given.</strong> <code>intro p q h1</code>{' '}
                names the two propositions, assumes that <code>p ∧ q</code> is true,
                and calls that assumption <code>h1</code>. What is left to prove is{' '}
                <code>q ∧ p</code>.
            </li>
            <li>
                <strong>Split the goal.</strong> <code>constructor</code> breaks{' '}
                <code>q ∧ p</code> into two smaller goals: first prove{' '}
                <code>q</code>, then prove <code>p</code>.
            </li>
            <li>
                <strong>Close each goal.</strong> We already have both halves,
                because they are inside of <code>h1</code>. <code>h1.right</code> is
                a proof of <code>q</code>, and <code>h1.left</code> is a proof of{' '}
                <code>p</code>. For each half, <code>have</code> gives it a name (
                <code>h2</code> and <code>h3</code>), and <code>exact</code> hands it
                to Lean as the answer.
            </li>
        </ol>,
        <p>With both goals closed, the proof is complete in six tactics. QED.</p>,
        <SyntaxHighlighter
            language="lean"
            style={vscDarkPlus}
            wrapLongLines={true}
            customStyle={codeBlockStyle}
        >
            {handProof}
        </SyntaxHighlighter>,
        <p style={figCaptionStyle}>
            Figure 2. My handwritten proof of <code>and_commutativity</code> in Lean
            (Proof 1).
        </p>,
        <p>
            But that is just one option. Table 1 lists 11 valid Lean proofs of the
            same theorem: the one I wrote by hand, and ten more that I had Claude
            generate. Proofs 1 to 6 are built with tactics, and Proofs 7 to 11 write
            the proof term directly. Two of them are a single word of automation (
            <code>simp_all</code> and <code>grind</code>), and the shortest-looking
            term, <code>@And.symm</code>, just points at a lemma that already exists
            in Lean's core library. All 11 convince the kernel of the exact same
            statement. The tempting conclusion is that the shortest proof on the
            page is the best one. But don't assume the shortest ones are "clearer",
            "faster", or "more efficient".
        </p>,
        <div style={tableWrapStyle}>
            <table style={tableStyle}>
                <thead>
                    <tr>
                        <th style={numHeadStyle}>#</th>
                        <th style={thStyle}>Proof</th>
                        <th style={thStyle}>Strategy</th>
                        <th style={numHeadStyle}>LoC</th>
                        <th style={numHeadStyle}>Chars</th>
                        <th style={numHeadStyle}>Nodes</th>
                        <th style={numHeadStyle}>ms</th>
                    </tr>
                </thead>
                <tbody>
                    {proofs.map(([n, proof, strategy, loc, chars, nodes, ms]) => (
                        <tr key={n}>
                            <td style={numStyle}>{n}</td>
                            <td style={tdStyle}>
                                {n === '1' ? proof : <code>{proof}</code>}
                            </td>
                            <td style={tdStyle}>{strategy}</td>
                            <td style={numStyle}>{loc}</td>
                            <td style={numStyle}>{chars}</td>
                            <td style={numStyle}>{nodes}</td>
                            <td style={numStyle}>{ms}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p style={figCaptionStyle}>
                Table 1. 11 valid Lean proofs of <code>and_commutativity</code>,
                sorted by AST size. Semicolons mark line breaks. "Nodes" is the Expr
                AST size, and "ms" is the median time of 50 runs for elaboration plus
                the kernel check.
            </p>
        </div>,
        <hr />,
        <h2>Measures</h2>,
        <p>
            So what does it mean for a proof to be small? MDL is a way to choose
            between different descriptions of the same thing. It says the best
            description is the one with the shortest total length, and that total
            has two parts <Cite n={[14]} />. The first part is the length of the
            description itself. The second part is the length of whatever the
            description leaves out or gets wrong, since that has to be sent too. A
            short description that misses a lot is not really short, because the
            corrections add to the total.
        </p>,
        <p>
            In our case, the description is a proof <em>P</em>, and it describes
            why a theorem <em>T</em> is true. The total length is{' '}
            <em>L</em>(<em>P</em>) + <em>L</em>(<em>T</em> | <em>P</em>), where{' '}
            <em>L</em>(<em>P</em>) is the length of the proof, and <em>L</em>(
            <em>T</em> | <em>P</em>) is the length of whatever Lean still needs to
            be told, after reading <em>P</em>, to accept <em>T</em>. Lean's kernel
            either accepts a proof or rejects it, so a proof that compiles leaves
            nothing out and has nothing to correct. This means <em>L</em>(
            <em>T</em> | <em>P</em>) = 0, and the total length is just <em>L</em>(
            <em>P</em>). So how should we measure <em>L</em>(<em>P</em>)? I
            compared three ways:
        </p>,
        <ul>
            <li>
                <strong>Lines of code (LoC)</strong>: the number of lines in the
                proof as written, including the lines that hold <code>by {'{'}</code>{' '}
                and <code>{'}'}</code>.
            </li>
            <li>
                <strong>Characters typed</strong>: the number of characters in the
                proof, without whitespace and without the <code>by {'{}'}</code>{' '}
                wrapper.
            </li>
            <li>
                <strong>Expr AST size</strong>: the number of nodes in the
                Expression AST that the Elaborator hands to the kernel. I count every
                occurrence of a repeated expression, and I also count any auxiliary
                definitions Lean generates along the way, because they are part of
                the message too.
            </li>
        </ul>,
        <p>
            None of these are measured in bits. They are stand-ins for description
            length, and what I am testing is which one tracks the cost of checking a
            proof.
        </p>,
        <p>
            Why not just count lines? Because LoC hides what proof tactics do. My
            handwritten proof has six tactics and becomes a tree with 37 nodes.{' '}
            <code>simp_all</code> is one tactic, and the tree it generates has 265
            nodes (Figure 3, and the trees at the top of this post). The sender typed
            less, but the receiver got a message about seven times larger.
        </p>,
        <figure style={figureStyle}>
            <img
                src={require(`../articles/pics/astElevenProofsBars.gif`)}
                style={figureImgStyle}
                alt="Animated bar chart of the Expr AST size of all 11 proofs, from 1 node for @And.symm to 265 nodes for simp_all"
            />
            <figcaption style={figCaptionStyle}>
                Figure 3. Same claim, different proof sizes: the number of nodes in
                each proof's Expr AST, auxiliary declarations included.
            </figcaption>
        </figure>,
        <p>
            This raises a fair question, and I was asked it when I presented this
            work: what do <code>simp</code> and <code>grind</code> actually do, if
            they don't look like they "produce" a proof? They do produce one. A
            tactic is a program that writes a proof term for you <Cite n={[12]} />.{' '}
            <code>simp_all</code> keeps simplifying the goal and the hypotheses
            until there is nothing left to prove. <code>grind</code> collects facts
            and searches for a contradiction, with techniques inspired by SMT
            solvers <Cite n={[16]} />. Both end with an ordinary Lean proof term that
            the kernel checks like any other, but that term never shows up in the
            source code. <code>grind</code> hides it especially well: the theorem's
            own term is a single node that points to an auxiliary definition, and
            the other 206 nodes live inside that definition.
        </p>,
        <hr />,
        <h2>Method</h2>,
        <p>
            <strong>Collecting the proofs.</strong> I wrote Proof 1 by hand, and then
            had Claude generate as many other valid proofs of the theorem as it
            could, which gave me ten more. I grouped the 11 proofs by strategy:{' '}
            <em>library reuse</em> points at an existing lemma,{' '}
            <em>direct construction</em> builds the pair from its two halves,{' '}
            <em>destructuring</em> uses pattern matching to take the hypothesis
            apart, and <em>automation</em> lets a tactic search for the proof.
        </p>,
        <p>
            <strong>Measuring size.</strong> A Lean metaprogram walks the elaborated
            Expr of each proof and counts one node per constructor. LoC and
            characters come from a script that reads the source code.
        </p>,
        <p>
            <strong>Measuring time.</strong> I timed Lean's <code>elabCommand</code>
            , the function that elaborates a theorem and sends it to the kernel, with
            a nanosecond clock. I turned off asynchronous elaboration so the kernel
            check happens inside of the timed window. After one warm-up round, I ran
            50 rounds of all 11 proofs in the same Lean process, and I report the
            median for each proof along with the 10th and 90th percentiles. This
            means my timer covers elaboration <em>and</em> the kernel check, so when
            I say "checking time" in this post, I mean both together.
        </p>,
        <p>
            <strong>Setup.</strong> Everything ran in Lean 4.35.0 <Cite n={[11]} />{' '}
            without Mathlib, on a 14-inch MacBook Pro with an Apple M5 Pro chip and
            24 GB of memory, running macOS Tahoe.
        </p>,
        <p>
            <strong>Comparing the measures.</strong> For each measure of size, I
            computed the Spearman rank correlation ρ against the median checking
            time:
        </p>,
        <figure style={{ ...figureStyle, margin: '1rem auto 1.25rem', maxWidth: '420px' }}>
            <img
                src={require(`../articles/pics/lessIsMoreSpearman.png`)}
                style={{ ...figureImgStyle, border: 'none' }}
                alt="Spearman rank correlation formula"
            />
        </figure>,
        <p>
            where <em>n</em> = 11 is the number of proofs, <em>R</em>(<em>x</em>
            <sub>i</sub>) is the rank of proof <em>i</em> by size, <em>R</em>(
            <em>t</em>
            <sub>i</sub>) is its rank by checking time, and <em>R̄</em> is the
            average rank. A ρ of 1 means both rankings are in the same order, and a ρ
            near 0 means they are unrelated. Tied proofs share their average rank.
        </p>,
        <hr />,
        <h2>Results</h2>,
        <p>
            Does a shorter proof check faster? It depends on how you measure it.
            Figure 4 plots all three measures against checking time, and Table 2 has
            the correlations.
        </p>,
        <figure style={figureStyle}>
            <img
                src={require(`../articles/pics/lessIsMoreResults.png`)}
                style={figureImgStyle}
                alt="Three scatter plots of checking time against lines of code, characters typed, and Expr AST size"
            />
            <figcaption style={figCaptionStyle}>
                Figure 4. Checking time against lines of code (left), characters
                typed (middle), and Expr AST size (right). Each dot is one of the 11
                proofs, numbered as in Table 1. Its height is the median of 50 runs,
                and the bar goes from the 10th to the 90th percentile. The shading on
                the right is illustrative only: it follows a power-law trend through
                the 11 proofs to show the general direction, and is not a statistical
                prediction.
            </figcaption>
        </figure>,
        <div style={tableWrapStyle}>
            <table style={tableStyle}>
                <thead>
                    <tr>
                        <th style={thStyle}>Measure</th>
                        <th style={numHeadStyle}>ρ</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style={tdStyle}>Lines of code</td>
                        <td style={numStyle}>0.43</td>
                    </tr>
                    <tr>
                        <td style={tdStyle}>Characters typed</td>
                        <td style={numStyle}>−0.04</td>
                    </tr>
                    <tr>
                        <td style={tdStyle}>Expr AST nodes</td>
                        <td style={numStyle}>
                            <strong>0.96</strong>
                        </td>
                    </tr>
                    <tr>
                        <td style={tdStyle}>
                            Expr AST nodes, repeated expressions counted once (DAG)
                        </td>
                        <td style={numStyle}>0.93</td>
                    </tr>
                </tbody>
            </table>
            <p style={figCaptionStyle}>
                Table 2. Spearman correlation between each measure and the median
                checking time, over 11 proofs.
            </p>
        </div>,
        <p>
            <strong>Lines of code barely predict checking time</strong> (ρ = 0.43).
            Proofs 7 to 11 are all exactly one line, and they range from 0.110 to
            0.428 ms. LoC cannot tell them apart. The number also depends on
            formatting: if I leave out the lines that only hold{' '}
            <code>by {'{'}</code> and <code>{'}'}</code>, the correlation drops to
            0.17.
        </p>,
        <p>
            <strong>Characters are even worse</strong> (ρ = −0.04).{' '}
            <code>grind</code> is shorter than <code>@And.symm</code>, 5 characters
            versus 9, but it takes about 3.6 times as long. My handwritten proof is
            the longest of them all at 65 characters, and it lands right in the
            middle of the pack.
        </p>,
        <p>
            <strong>Expr AST size does predict checking time</strong> (ρ = 0.96).
            The smallest tree is the fastest (<code>@And.symm</code>, 1 node, 0.110
            ms) and the largest tree is the slowest (<code>simp_all</code>, 265
            nodes, 0.507 ms). It is not a perfect match. My handwritten proof has a
            smaller tree than Proof 5 (37 nodes versus 43) and is slower, and{' '}
            <code>grind</code> has a larger tree than Proofs 6 and 9 and is faster.
            Counting repeated expressions only once, which is closer to the DAG
            described in the Background, gives almost the same answer (ρ = 0.93).
        </p>,
        <p>
            <strong>The proofs cluster by strategy.</strong> Sorted by AST size, the
            four groups do not overlap at all: library reuse (1 to 9 nodes) &lt;
            direct construction (31 to 37) &lt; destructuring (43 to 142) &lt;
            automation (207 to 265). Checking time follows the same order as a
            tendency, but there the groups do overlap.
        </p>,
        <hr />,
        <h2>Discussion</h2>,
        <p>
            So what should the sender optimize for? If you want to compress a proof,
            minimize its Expr AST. When choosing between various valid proofs of the
            same theorem, this experiment suggests the following order:
        </p>,
        <ol>
            <li>
                <strong>Reuse the library</strong>: symmetries and theorems that
                already exist in Lean's core library or Mathlib.
            </li>
            <li>
                <strong>Construct directly</strong>: build the object from its parts,
                like <code>⟨h.2, h.1⟩</code> or <code>And.intro</code>.
            </li>
            <li>
                <strong>Destructure</strong>: pattern matching with{' '}
                <code>obtain</code>, <code>cases</code>, or <code>⟨hp, hq⟩</code>,
                which adds match terms to the tree.
            </li>
            <li>
                <strong>Automate</strong>: tactics like <code>simp_all</code> and{' '}
                <code>grind</code>, or hammers that search the library for you{' '}
                <Cite n={[17]} />. The two I tested are short to type and generated
                the largest trees here.
            </li>
        </ol>,
        <p>
            Automating last does not mean never automating. Automation is how a lot
            of proofs get found in the first place. A tactic that searches is, in a
            way, guessing until something works, and guessing has an information
            theory of its own <Cite n={[18, 19]} />. My point is about what you send
            after the search is over: once <code>grind</code> has found a proof, the
            kernel should not have to pay for how it was found.
        </p>,
        <p>
            This matters for Big Proof. An AI that is rewarded for writing fewer
            characters has every reason to type <code>grind</code> everywhere, and
            its proofs will look compressed without being any cheaper to check.
            There are already signs of this. In a recent proof compression
            benchmark, one model wrote a one-character macro that tries a list of
            automation tactics, and used it to finish proofs in 1,494 places. The
            repository shrank by 6.4% in source tokens, while the work Lean had to do
            (measured in heartbeats) went up by 38% <Cite n={[20]} />. The message
            got shorter for the sender and more expensive for the receiver.
        </p>,
        <hr />,
        <h2>Limitations and Future Work</h2>,
        <p>
            <strong>One theorem, 11 proofs.</strong> This is a single, tiny theorem
            in propositional logic, and every proof of it checks in under a
            millisecond. These results are tendencies, not laws. The next step is to
            repeat the experiment on many theorems, including lemmas taken from the
            AI-generated proofs that motivated this post.
        </p>,
        <p>
            <strong>The kernel is a small part of the time.</strong> To separate the
            two costs, I timed each proof again with the kernel check switched on
            and off. The kernel accounted for only 7.3% of the total. AST size still
            tracks the time spent on elaboration alone (ρ = 0.92), but the
            correlation with the kernel alone is much weaker (ρ = 0.52). At this
            scale the kernel check is close to the noise of my timer (for{' '}
            <code>grind</code>, the difference even came out negative), so my claim
            is about the total time, and not about the kernel by itself.
        </p>,
        <p>
            <strong>The proofs are a convenience sample.</strong> Ten of the 11
            proofs are the ones Claude found when I asked it for as many as it
            could, so they are not an exhaustive or representative set of all valid
            proofs of this theorem.
        </p>,
        <p>
            <strong>Correlation is not causation.</strong> The Elaborator builds the
            AST, so a tactic that does more work will often leave behind a bigger
            tree. A large AST can be a symptom of an expensive proof as well as a
            cause.
        </p>,
        <p>
            <strong>One setup.</strong> I used one machine and one version of Lean,
            and the proofs ran in the same order in every round. Lean's heartbeats,
            which count the work done instead of the time elapsed, would be a
            steadier measure than a clock.
        </p>,
        <hr />,
        <h2>Related Work</h2>,
        <p>
            <strong>Compressing Lean proofs.</strong> Making AI-generated proofs
            shorter is a very active area, and the usual measure is the number of
            tokens in the source code. ProofOptimizer shortens proofs by 87% on the
            miniF2F benchmark <Cite n={[21, 22]} />, but some of its shorter proofs
            ran slower, and those cases went away when the authors optimized for
            heartbeats instead. LeanLean asks AI agents to compress whole
            repositories, and the best model removes 48.3% of the tokens{' '}
            <Cite n={[20]} />. The Lean Refactor Arena scores proofs on length and
            heartbeats together, and one entry points out that a two-token{' '}
            <code>by grind</code> that triples the elaboration cost scores worse
            than the original <Cite n={[23]} />. My result points to one reason for
            what these papers ran into: the source code is not the message the
            kernel receives.
        </p>,
        <p>
            <strong>Compression and mathematics.</strong> Aksenov et al. argue that
            compression is what separates the mathematics humans care about from
            everything else <Cite n={[24]} />. One of their examples is my running
            example at a larger scale: a two-token <code>by simp</code> in Mathlib
            becomes a proof with 164 references after elaboration.
        </p>,
        <p>
            <strong>Measuring proofs.</strong> Nikolaou compares many ways of
            measuring the distance between two proofs of the same theorem, and finds
            that measures based on the proof term beat measures based on the source
            code <Cite n={[25]} />. He measures distance and I measure size, but we
            both point past the source code and into the term.
        </p>,
        <hr />,
        <h2>Conclusion</h2>,
        <p>
            World-renowned mathematician Terence Tao claims that AI has pushed the
            profession of mathematics from an era of proof scarcity, to an era of
            proof abundance, which he calls Math 2.0 <Cite n={[26]} />. This era of
            proof abundance will have profound implications on the world, and it
            will not just stop at mathematics. I believe computer science,
            theoretical physics, virtual biology, economics, law, and much more will
            also be impacted by this seismic shift from scarcity to abundance. This
            report was birthed from the old adage "too much of anything is not good
            for you". As humanity propels through this period of rapid change, I
            wanted to know how we could measure and compress the size of proofs,
            hopefully enabling human understanding of their implications and
            insights of these new discoveries. In this new era, less really is more.
        </p>,
        <hr />,
        <h2>References</h2>,
        <ol style={refListStyle}>
            {references.map((ref, i) => (
                <li key={i} id={`ref-${i + 1}`}>
                    {ref}
                </li>
            ))}
        </ol>,
    ],
};

export default LessIsMore;
