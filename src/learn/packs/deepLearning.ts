// ── Course pack: Deep Learning, from tensors to large language models ───────
//
// Follows two free, current textbooks:
//   • Dive into Deep Learning (Zhang, Lipton, Li, Smola), the 2026
//     refurbished PyTorch edition: d2l.ai (text CC BY-SA 4.0).
//   • Speech and Language Processing, 3rd ed. draft (Jurafsky & Martin),
//     Volume I: Large Language Models: web.stanford.edu/~jurafsky/slp3.
// The exercises are original; each links to the section it practises.

import { Pack } from '../engine/types';

const D2L = 'https://d2l.ai';
const d2l = (label: string, path: string) => ({ label: `D2L · ${label}`, url: `${D2L}/${path}` });
const SLP3 = { label: 'SLP3 · Vol. I: Large Language Models', url: 'https://web.stanford.edu/~jurafsky/slp3/' };

const ndarray = d2l('Data Manipulation', 'chapter_preliminaries/ndarray.html');
const linalg = d2l('Linear Algebra', 'chapter_preliminaries/linear-algebra.html');
const calculus = d2l('Calculus', 'chapter_preliminaries/calculus.html');
const autograd = d2l('Automatic Differentiation', 'chapter_preliminaries/autograd.html');
const linreg = d2l('Linear Regression', 'chapter_linear-regression/index.html');
const softmax = d2l('Softmax Regression', 'chapter_linear-classification/softmax-regression.html');

// The exact subsection each card practises. D2L allows its pages to be
// embedded, so the session shows the section itself next to the problem.
const sec = (path: string, anchor: string, num: string, title: string) => ({
    label: `D2L §${num} ${title}`,
    url: `${D2L}/${path}#${anchor}`,
    embed: true,
});
const s_shape = sec('chapter_preliminaries/ndarray.html', 'shape', '1.1.1.1', 'Shape');
const s_red = sec('chapter_preliminaries/linear-algebra.html', 'sec-lin-alg-reduction', '1.3.2.2', 'Reductions Along Axes');
const s_keep = sec('chapter_preliminaries/linear-algebra.html', 'sec-lin-alg-non-reduction', '1.3.2.3', 'Keeping the Reduced Axis');
const s_bc = sec('chapter_preliminaries/ndarray.html', 'sec-broadcasting', '1.1.3.2', 'Broadcasting');
const s_mm = sec('chapter_preliminaries/linear-algebra.html', 'matrixmatrix-products', '1.3.3.3', 'Matrix–Matrix Products');
const s_reshape = sec('chapter_preliminaries/ndarray.html', 'reshaping', '1.1.2.1', 'Reshaping');
const s_index = sec('chapter_preliminaries/ndarray.html', 'indexing-and-slicing', '1.1.2.2', 'Indexing and Slicing');
const s_rules = sec('chapter_preliminaries/calculus.html', 'rules-of-differentiation', '1.4.1.2', 'Rules of Differentiation');
const s_chain = sec('chapter_preliminaries/calculus.html', 'sec-calculus-chain-rule', '1.4.3', 'The Chain Rule');
const s_partial = sec('chapter_preliminaries/calculus.html', 'partial-derivatives', '1.4.2.1', 'Partial Derivatives');
const s_fd = sec('chapter_preliminaries/calculus.html', 'numerical-precision-limits-of-finite-differences', '1.4.2.2', 'Limits of Finite Differences');
const s_back = sec('chapter_preliminaries/autograd.html', 'the-backward-pass', '1.5.1.2', 'The Backward Pass');
const s_repeat = sec('chapter_preliminaries/autograd.html', 'repeated-backward-passes', '1.5.1.3', 'Repeated Backward Passes');
const s_nograd = sec('chapter_preliminaries/autograd.html', 'disabling-gradient-tracking', '1.5.2.2', 'Disabling Gradient Tracking');
const s_fwdrev = sec('chapter_preliminaries/autograd.html', 'sec-autograd-fwd-rev', '1.5.4', 'Forward and Reverse Mode');
const s_sqloss = sec('chapter_linear-regression/linear-regression.html', 'sec-linear-regression-loss-function', '2.1.1.3', 'The Squared Loss');
const s_normal = sec('chapter_linear-regression/linear-regression.html', 'sec-linear-regression-analytic-solution', '2.1.2.1', 'The Normal Equations');
const s_msgd = sec('chapter_linear-regression/linear-regression.html', 'sec-linear-regression-minibatch-sgd', '2.1.2.3', 'Minibatch SGD');
const s_grad = sec('chapter_linear-regression/linear-regression-scratch.html', 'the-gradient', '2.3.1.4', 'The Gradient');
const s_update = sec('chapter_linear-regression/linear-regression-scratch.html', 'the-update', '2.3.2.1', 'The Update');
const s_minib = sec('chapter_linear-regression/linear-regression-scratch.html', 'minibatches', '2.3.2.2', 'Minibatches');
const s_loop = sec('chapter_linear-regression/linear-regression-scratch.html', 'the-training-loop', '2.3.2.3', 'The Training Loop');
const s_fc = sec('chapter_linear-regression/linear-regression-concise.html', 'the-fully-connected-layer', '2.5.1', 'The Fully Connected Layer');
const s_fwloop = sec('chapter_linear-regression/linear-regression-concise.html', 'training-with-framework-components', '2.5.4', 'Training with Framework Components');
const s_softmax = sec('chapter_linear-classification/softmax-regression.html', 'sec-softmax-operation', '3.1.1.3', 'The Softmax');
const s_overflow = sec('chapter_linear-classification/softmax-regression-concise.html', 'overflow', '3.3.1.2', 'Overflow');
const s_ce = sec('chapter_linear-classification/softmax-regression.html', 'sec-softmax-regression-loss-func', '3.1.2', 'The Cross-Entropy Loss');
const s_cegrad = sec('chapter_linear-classification/softmax-regression.html', 'sec-softmax-and-derivatives', '3.1.2.2', 'The Gradient');
const s_entropy = sec('chapter_linear-classification/softmax-regression.html', 'sec-info-theory-basics', '3.1.2.3', 'Entropy and Cross-Entropy');
const s_logits = sec('chapter_linear-classification/softmax-regression-concise.html', 'two-uses-of-the-logits', '3.3.2.1', 'Two Uses of the Logits');
const s_celoss = sec('chapter_linear-classification/softmax-regression-concise.html', 'the-cross-entropy-loss', '3.3.3.2', 'The Cross-Entropy Loss');
const s_stable = sec('chapter_linear-classification/softmax-regression-concise.html', 'sec-softmax-implementation-revisited', '3.3.5.2', 'A Stable Cross-Entropy Loss');

export const deepLearning: Pack = {
    id: 'deep-learning',
    title: 'Deep Learning',
    tagline: 'From tensors to large language models, in PyTorch.',
    sources: [
        { label: 'Dive into Deep Learning (2026 PyTorch edition)', url: D2L },
        SLP3,
    ],
    units: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: 'tensors',
            title: 'Tensors and shapes',
            summary: 'Every bug in deep learning is a shape bug first. Predict shapes before you run anything.',
            readings: [ndarray, linalg],
            topics: [
                {
                    id: 'shapes',
                    title: 'Shapes and reductions',
                    cards: [
                        {
                            id: 't-numel',
                            kind: 'numeric',
                            prompt: 'How many numbers does this tensor hold?',
                            code: 'x = torch.zeros(2, 3, 4)\nx.numel()',
                            answer: 24,
                            tolerance: 0,
                            hints: ['Multiply the sizes of the dimensions.'],
                            explanation: 'numel() is the product of the shape: 2 × 3 × 4 = 24.',
                            source: s_shape,
                        },
                        {
                            id: 't-sum-dim1',
                            kind: 'shape',
                            prompt: 'What is the shape of the result?',
                            code: 'x = torch.zeros(2, 3, 4)\nx.sum(dim=1).shape',
                            answer: [2, 4],
                            hints: ['Summing over a dimension removes it.', 'Dimension 1 is the one of size 3.'],
                            explanation: 'Reducing over dim=1 collapses the size-3 axis: (2, 3, 4) → (2, 4).',
                            source: s_red,
                        },
                        {
                            id: 't-sum-keepdim',
                            kind: 'shape',
                            prompt: 'And with keepdim=True on the last axis?',
                            code: 'x = torch.zeros(2, 3, 4)\nx.sum(dim=-1, keepdim=True).shape',
                            answer: [2, 3, 1],
                            hints: ['dim=-1 is the last axis.', 'keepdim keeps the reduced axis with size 1.'],
                            explanation:
                                'keepdim=True keeps the summed axis as size 1, so the result still broadcasts against x: (2, 3, 1).',
                            source: s_keep,
                        },
                        {
                            id: 't-sum-values',
                            kind: 'text',
                            prompt: 'Write the values of the result, like [a, b].',
                            code: 'x = torch.arange(6).reshape(2, 3)   # [[0, 1, 2], [3, 4, 5]]\nx.sum(dim=1)',
                            answers: ['[3, 12]', '3, 12', 'tensor([3, 12])', '(3, 12)'],
                            hints: ['dim=1 sums across each row.'],
                            explanation: 'Each row is summed: 0+1+2 = 3 and 3+4+5 = 12.',
                            source: s_red,
                        },
                    ],
                },
                {
                    id: 'broadcasting',
                    title: 'Broadcasting',
                    cards: [
                        {
                            id: 't-bc-1',
                            kind: 'shape',
                            prompt: 'Shape of the sum?',
                            code: 'a = torch.ones(3, 1)\nb = torch.ones(1, 4)\n(a + b).shape',
                            answer: [3, 4],
                            hints: ['Size-1 axes stretch to match the other tensor.'],
                            explanation: 'Each size-1 axis stretches: (3, 1) and (1, 4) broadcast to (3, 4).',
                            source: s_bc,
                        },
                        {
                            id: 't-bc-2',
                            kind: 'shape',
                            prompt: 'Shape of the sum?',
                            code: 'a = torch.ones(8, 1, 6)\nb = torch.ones(7, 1)\n(a + b).shape',
                            answer: [8, 7, 6],
                            hints: [
                                'Line the shapes up from the right.',
                                'b is treated as (1, 7, 1).',
                            ],
                            explanation:
                                'Aligned from the right, b is (1, 7, 1). Every axis is equal or 1, so the result takes the larger size in each: (8, 7, 6).',
                            source: s_bc,
                        },
                        {
                            id: 't-bc-error',
                            kind: 'text',
                            prompt: 'Does this run? Write the result shape like (3, 4), or write error.',
                            code: 'a = torch.ones(3, 4)\nb = torch.ones(3)\n(a + b).shape',
                            answers: ['error', 'it errors', 'runtimeerror'],
                            hints: ['Line up the shapes from the right: 4 against 3.'],
                            explanation:
                                'From the right, 4 meets 3: they differ and neither is 1, so PyTorch raises a RuntimeError. b.unsqueeze(1), shape (3, 1), would broadcast.',
                            source: s_bc,
                        },
                        {
                            id: 't-bc-explain',
                            kind: 'explain',
                            prompt: 'In your own words: when can two tensor shapes be broadcast together, and what is the result shape?',
                            modelAnswer:
                                'Line the shapes up from the right. Missing leading axes count as size 1. In each position the sizes must be equal, or one of them must be 1. The result takes the larger size in every position.',
                            rubric: [
                                'Shapes are compared from the right (trailing axes first)',
                                'Missing axes are treated as size 1',
                                'Each pair must be equal or contain a 1',
                                'The result takes the larger size per axis',
                            ],
                            explanation: 'This rule is the same in NumPy and PyTorch.',
                            source: s_bc,
                        },
                        {
                            id: 't-bc-code',
                            kind: 'code',
                            prompt:
                                'Write pairwise_sq_dists(X, Y) that returns the (n, m) matrix of squared distances between the rows of X (n, d) and Y (m, d). No Python loops: use broadcasting.',
                            starter:
                                'import numpy as np\n\ndef pairwise_sq_dists(X, Y):\n    # X: (n, d), Y: (m, d)  ->  (n, m)\n    ...\n',
                            tests:
                                'rng = np.random.default_rng(0)\nX = rng.normal(size=(4, 3)); Y = rng.normal(size=(5, 3))\nD = pairwise_sq_dists(X, Y)\nassert D is not None, "the function returns nothing yet"\nassert D.shape == (4, 5), f"shape is {D.shape}, expected (4, 5)"\nref = np.array([[((x - y) ** 2).sum() for y in Y] for x in X])\nassert np.allclose(D, ref), "values are off"\nprint("All tests passed.")',
                            solution:
                                'def pairwise_sq_dists(X, Y):\n    diff = X[:, None, :] - Y[None, :, :]   # (n, m, d)\n    return (diff ** 2).sum(axis=-1)',
                            hints: [
                                'Give X a new axis so it is (n, 1, d), and Y so it is (1, m, d).',
                                'X[:, None, :] - Y[None, :, :] is (n, m, d). Then sum the last axis.',
                            ],
                            explanation:
                                'Inserting size-1 axes lets broadcasting form every pair at once. The same trick, in PyTorch, is how attention scores and k-nearest-neighbour searches are computed.',
                            source: s_bc,
                        },
                    ],
                },
                {
                    id: 'matmul',
                    title: 'Matrix multiplication and reshaping',
                    cards: [
                        {
                            id: 't-mm-1',
                            kind: 'shape',
                            prompt: 'Shape of the product?',
                            code: 'A = torch.ones(5, 3)\nB = torch.ones(3, 7)\n(A @ B).shape',
                            answer: [5, 7],
                            hints: ['(n, k) @ (k, m) → (n, m).'],
                            explanation: 'The inner sizes (3) must match and disappear: (5, 3) @ (3, 7) → (5, 7).',
                            source: s_mm,
                        },
                        {
                            id: 't-mm-batch',
                            kind: 'shape',
                            prompt: 'A batch of 10 matrices times one matrix. Shape?',
                            code: 'X = torch.ones(10, 5, 3)\nW = torch.ones(3, 7)\n(X @ W).shape',
                            answer: [10, 5, 7],
                            hints: ['@ multiplies the last two axes and broadcasts the rest.'],
                            explanation:
                                'matmul treats leading axes as a batch and broadcasts W across it: (10, 5, 3) @ (3, 7) → (10, 5, 7). This is exactly what nn.Linear does to a (batch, sequence, features) tensor.',
                            source: s_mm,
                        },
                        {
                            id: 't-mm-bmm',
                            kind: 'shape',
                            prompt: 'Two batches of matrices. Shape?',
                            code: 'Q = torch.ones(10, 5, 3)\nK = torch.ones(10, 3, 2)\n(Q @ K).shape',
                            answer: [10, 5, 2],
                            hints: ['The batch axis (10) matches, so each pair is multiplied.'],
                            explanation: 'Pairwise over the batch: (5, 3) @ (3, 2) = (5, 2), ten times → (10, 5, 2).',
                            source: s_mm,
                        },
                        {
                            id: 't-reshape',
                            kind: 'shape',
                            prompt: 'What does -1 become here?',
                            code: 'x = torch.arange(24).reshape(2, 3, 4)\nx.reshape(4, -1).shape',
                            answer: [4, 6],
                            hints: ['-1 means "whatever makes the count work". There are 24 numbers.'],
                            explanation: '24 numbers split into 4 rows leaves 6 per row: (4, 6).',
                            source: s_reshape,
                        },
                        {
                            id: 't-permute',
                            kind: 'shape',
                            prompt: 'Shape after permute?',
                            code: 'x = torch.zeros(2, 3, 4)\nx.permute(2, 0, 1).shape',
                            answer: [4, 2, 3],
                            hints: ['The new axis i is the old axis permute[i].'],
                            explanation: 'New order: old axis 2 (size 4), then 0 (size 2), then 1 (size 3) → (4, 2, 3).',
                            source: s_reshape,
                        },
                        {
                            id: 't-index',
                            kind: 'shape',
                            prompt: 'Shape after indexing?',
                            code: 'x = torch.zeros(2, 3, 4)\nx[:, 1].shape',
                            answer: [2, 4],
                            hints: ['An integer index removes that axis; a slice keeps it.'],
                            explanation: 'x[:, 1] keeps axis 0, picks one entry of axis 1 (removing it), and keeps axis 2 → (2, 4).',
                            source: s_index,
                        },
                        {
                            id: 't-unsqueeze',
                            kind: 'shape',
                            prompt: 'Shape after unsqueeze?',
                            code: 'x = torch.zeros(3, 4)\nx.unsqueeze(0).shape',
                            answer: [1, 3, 4],
                            hints: ['unsqueeze(i) inserts a size-1 axis at position i.'],
                            explanation: 'A new size-1 axis at the front: (1, 3, 4). This is how a single example becomes a batch of one.',
                            source: s_reshape,
                        },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: 'autograd',
            title: 'Derivatives and autograd',
            summary: 'Training is following gradients downhill. Compute a few by hand, then let PyTorch do it.',
            readings: [calculus, autograd],
            topics: [
                {
                    id: 'derivatives',
                    title: 'Derivatives by hand',
                    cards: [
                        {
                            id: 'a-poly',
                            kind: 'numeric',
                            prompt: 'f(x) = 3x² + 2x. What is f′(2)?',
                            answer: 14,
                            hints: ['f′(x) = 6x + 2.'],
                            explanation: 'f′(x) = 6x + 2, so f′(2) = 14.',
                            source: s_rules,
                        },
                        {
                            id: 'a-chain',
                            kind: 'numeric',
                            prompt: 'f(x) = (2x + 1)³. What is f′(1)? Use the chain rule.',
                            answer: 54,
                            hints: ['Outer: 3u², inner: u = 2x + 1 with u′ = 2.', 'At x = 1, u = 3.'],
                            explanation: 'f′(x) = 3(2x + 1)² · 2. At x = 1: 3 · 9 · 2 = 54.',
                            source: s_chain,
                        },
                        {
                            id: 'a-sigmoid',
                            kind: 'numeric',
                            prompt: 'σ(x) = 1 / (1 + e⁻ˣ). What is σ′(0)?',
                            answer: 0.25,
                            hints: ['σ′(x) = σ(x)(1 − σ(x)).', 'σ(0) = 0.5.'],
                            explanation:
                                'σ′(x) = σ(x)(1 − σ(x)) = 0.5 · 0.5 = 0.25 at 0. That is its largest value, which is why deep stacks of sigmoids make gradients vanish.',
                            source: s_rules,
                        },
                        {
                            id: 'a-partial',
                            kind: 'numeric',
                            prompt: 'f(x, y) = xy + y². What is ∂f/∂y at (x, y) = (2, 3)?',
                            answer: 8,
                            hints: ['Treat x as a constant.'],
                            explanation: '∂f/∂y = x + 2y = 2 + 6 = 8.',
                            source: s_partial,
                        },
                        {
                            id: 'a-backprop-1',
                            kind: 'numeric',
                            prompt:
                                'z = w·x + b and L = z². With w = 2, x = 3, b = 1, what is ∂L/∂w?',
                            answer: 42,
                            hints: ['∂L/∂w = ∂L/∂z · ∂z/∂w.', 'z = 7, ∂L/∂z = 2z, ∂z/∂w = x.'],
                            explanation: 'z = 7. ∂L/∂z = 2z = 14 and ∂z/∂w = x = 3, so ∂L/∂w = 42. That multiplication is backpropagation.',
                            source: s_chain,
                        },
                    ],
                },
                {
                    id: 'autograd-api',
                    title: 'Autograd in PyTorch',
                    cards: [
                        {
                            id: 'a-grad-vec',
                            kind: 'text',
                            prompt: 'What is x.grad? Write it like [a, b, c].',
                            code: 'x = torch.tensor([1., 2., 3.], requires_grad=True)\ny = (x * x).sum()\ny.backward()\nx.grad',
                            answers: ['[2, 4, 6]', '[2., 4., 6.]', 'tensor([2., 4., 6.])', '2, 4, 6', '[2.0, 4.0, 6.0]'],
                            hints: ['y = Σ xᵢ², so ∂y/∂xᵢ = 2xᵢ.'],
                            explanation: 'The gradient of Σ xᵢ² is 2x = [2, 4, 6].',
                            source: s_back,
                        },
                        {
                            id: 'a-accumulate',
                            kind: 'numeric',
                            prompt: 'backward() is called twice without clearing. What is x.grad?',
                            code: 'x = torch.tensor(3.0, requires_grad=True)\n(x ** 2).backward()\n(x ** 2).backward()\nx.grad',
                            answer: 12,
                            hints: ['d(x²)/dx = 2x = 6 each time.', 'PyTorch adds new gradients to .grad.'],
                            explanation:
                                'Gradients accumulate: 6 + 6 = 12. That is why every training step starts by zeroing them.',
                            source: s_repeat,
                        },
                        {
                            id: 'a-zero-grad',
                            kind: 'text',
                            prompt: 'Which call clears the gradients at the start of each step, given an optimizer named opt?',
                            answers: ['opt.zero_grad()', 'opt.zero_grad(set_to_none=True)'],
                            hints: ['It is a method of the optimizer.'],
                            explanation: 'opt.zero_grad() resets .grad for every parameter the optimizer holds (to None by default).',
                            source: s_repeat,
                        },
                        {
                            id: 'a-shape-grad',
                            kind: 'shape',
                            prompt: 'W has shape (64, 10) and the loss is a scalar. Shape of W.grad after loss.backward()?',
                            answer: [64, 10],
                            hints: ['A gradient has one entry per parameter.'],
                            explanation: 'The gradient of a scalar with respect to W has W’s shape: (64, 10).',
                            source: s_back,
                        },
                        {
                            id: 'a-no-grad',
                            kind: 'text',
                            prompt: 'Complete the line that turns off gradient tracking for evaluation:  ____:',
                            code: '____:\n    preds = model(X_test)',
                            answers: ['with torch.no_grad()', 'with torch.inference_mode()'],
                            hints: ['It is a context manager in the torch module.'],
                            explanation:
                                'with torch.no_grad(): (or torch.inference_mode()) skips building the graph, saving memory and time when you only need outputs.',
                            source: s_nograd,
                        },
                        {
                            id: 'a-numgrad-code',
                            kind: 'code',
                            prompt:
                                'Write num_grad(f, x, h=1e-5): the gradient of a scalar function f at the vector x, by central differences. This is how you check an autograd result.',
                            starter:
                                'import numpy as np\n\ndef num_grad(f, x, h=1e-5):\n    g = np.zeros_like(x, dtype=float)\n    # for each coordinate i: (f(x + h e_i) - f(x - h e_i)) / (2h)\n    ...\n    return g\n',
                            tests:
                                'f = lambda v: (v ** 2).sum() + 3 * v[0] * v[1]\nx = np.array([1.0, 2.0, -1.0])\ng = num_grad(f, x)\nexact = np.array([2 * 1 + 3 * 2, 2 * 2 + 3 * 1, 2 * -1])\nassert g is not None and g.shape == x.shape, "return an array shaped like x"\nassert np.allclose(g, exact, atol=1e-4), f"got {g}, expected {exact}"\nprint("All tests passed.")',
                            solution:
                                'def num_grad(f, x, h=1e-5):\n    g = np.zeros_like(x, dtype=float)\n    for i in range(len(x)):\n        e = np.zeros_like(x, dtype=float); e[i] = h\n        g[i] = (f(x + e) - f(x - e)) / (2 * h)\n    return g',
                            hints: ['Build a vector e that is h in position i and 0 elsewhere.'],
                            explanation:
                                'Central differences are accurate to O(h²). Comparing them with autograd is the standard "gradient check" when you write a custom layer.',
                            source: s_fd,
                        },
                        {
                            id: 'a-explain',
                            kind: 'explain',
                            prompt: 'Why does backpropagation (reverse mode) suit neural networks better than computing each derivative separately?',
                            modelAnswer:
                                'A network has millions of parameters but one scalar loss. Reverse mode makes one forward pass and one backward pass that reuses intermediate results via the chain rule, giving the gradient for every parameter at roughly the cost of one extra forward pass. Computing each derivative separately would cost a pass per parameter.',
                            rubric: [
                                'Many inputs (parameters), one output (the loss)',
                                'One backward pass gives all the gradients',
                                'Reuses intermediate values via the chain rule',
                                'Cost is about that of a forward pass, not one pass per parameter',
                            ],
                            explanation: 'Forward mode wins in the opposite case: few inputs, many outputs.',
                            source: s_fwdrev,
                        },
                    ],
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: 'linear-regression',
            title: 'Linear regression and the training loop',
            summary: 'The smallest model that has everything: parameters, a loss, gradients and minibatch SGD.',
            readings: [linreg],
            topics: [
                {
                    id: 'loss-and-sgd',
                    title: 'Loss and gradient steps',
                    cards: [
                        {
                            id: 'l-mse',
                            kind: 'numeric',
                            prompt: 'Predictions [2, 4], targets [1, 1]. What is the mean squared error?',
                            answer: 5,
                            hints: ['Errors are 1 and 3.'],
                            explanation: '(1² + 3²) / 2 = 5.',
                            source: s_sqloss,
                        },
                        {
                            id: 'l-grad',
                            kind: 'numeric',
                            prompt: 'L = ½(w·x − y)². With w = 2, x = 3, y = 5, what is ∂L/∂w?',
                            answer: 3,
                            hints: ['∂L/∂w = (w·x − y) · x.'],
                            explanation: 'The error is 6 − 5 = 1, times x = 3, gives 3. The ½ cancels the 2 from the square.',
                            source: s_grad,
                        },
                        {
                            id: 'l-step',
                            kind: 'numeric',
                            prompt: 'One SGD step: w = 2, gradient = 3, learning rate 0.1. New w?',
                            answer: 1.7,
                            hints: ['w ← w − lr · grad.'],
                            explanation: '2 − 0.1 · 3 = 1.7. You step against the gradient.',
                            source: s_update,
                        },
                        {
                            id: 'l-closed-form',
                            kind: 'numeric',
                            prompt: 'Fit y = w·x (no bias) by least squares to x = [1, 2, 3], y = [2, 4, 6]. What is w?',
                            answer: 2,
                            hints: ['w = Σxy / Σx².'],
                            explanation: 'Σxy = 28 and Σx² = 14, so w = 2. The data lie exactly on y = 2x.',
                            source: s_normal,
                        },
                        {
                            id: 'l-steps-per-epoch',
                            kind: 'numeric',
                            prompt: '50,000 training examples, batch size 100. How many optimizer steps in one epoch?',
                            answer: 500,
                            tolerance: 0,
                            hints: ['One step per minibatch.'],
                            explanation: '50,000 / 100 = 500 minibatches, so 500 steps.',
                            source: s_minib,
                        },
                    ],
                },
                {
                    id: 'layers-and-loop',
                    title: 'nn.Linear and the training loop',
                    cards: [
                        {
                            id: 'l-linear-shape',
                            kind: 'shape',
                            prompt: 'Shape of the output?',
                            code: 'net = nn.Linear(5, 1)\nX = torch.randn(32, 5)\nnet(X).shape',
                            answer: [32, 1],
                            hints: ['nn.Linear(in, out) maps the last axis from in to out.'],
                            explanation: 'Each of the 32 rows goes from 5 features to 1 output: (32, 1).',
                            source: s_fc,
                        },
                        {
                            id: 'l-params-small',
                            kind: 'numeric',
                            prompt: 'How many trainable parameters does nn.Linear(5, 1) have?',
                            answer: 6,
                            tolerance: 0,
                            hints: ['Weights plus biases.'],
                            explanation: '5 weights + 1 bias = 6.',
                            source: s_fc,
                        },
                        {
                            id: 'l-params-mnist',
                            kind: 'numeric',
                            prompt: 'How many trainable parameters does nn.Linear(784, 10) have?',
                            answer: 7850,
                            tolerance: 0,
                            hints: ['784 × 10 weights, plus one bias per output.'],
                            explanation: '784 · 10 + 10 = 7,850. That is a softmax classifier for 28×28 images.',
                            source: s_fc,
                        },
                        {
                            id: 'l-loop-order',
                            kind: 'text',
                            prompt:
                                'Order these steps of one training iteration. Write the letters in order, e.g. ABCD.\nA: loss.backward()   B: opt.step()   C: opt.zero_grad()   D: loss = loss_fn(model(X), y)',
                            answers: ['CDAB', 'C D A B', 'C,D,A,B', 'DCAB', 'D C A B', 'D,C,A,B'],
                            hints: ['Gradients must be cleared before backward() fills them.', 'step() uses the gradients.'],
                            explanation:
                                'Clear gradients, compute the loss, backpropagate, update: C D A B. (Zeroing just before backward, D C A B, also works.)',
                            source: s_fwloop,
                        },
                        {
                            id: 'l-sgd-code',
                            kind: 'code',
                            prompt:
                                'Fit y ≈ X @ w + b with minibatch SGD on mean squared error. Fill in the update inside the loop. Reach a loss below 0.01.',
                            starter:
                                'import numpy as np\nrng = np.random.default_rng(0)\nX = rng.normal(size=(1000, 2))\ny = X @ np.array([2.0, -3.4]) + 4.2 + 0.01 * rng.normal(size=1000)\n\nw = np.zeros(2); b = 0.0; lr = 0.1\nfor epoch in range(5):\n    idx = rng.permutation(len(X))\n    for start in range(0, len(X), 32):\n        j = idx[start:start + 32]\n        Xb, yb = X[j], y[j]\n        err = Xb @ w + b - yb          # (batch,)\n        # gradients of mean(err**2) / 2  with respect to w and b, then the update\n        ...\n\nloss = ((X @ w + b - y) ** 2).mean()\nprint("w =", w.round(3), " b =", round(b, 3), " loss =", round(loss, 5))\n',
                            tests:
                                'assert loss < 0.01, f"loss {loss:.4f} is not below 0.01"\nassert np.allclose(w, [2.0, -3.4], atol=0.05) and abs(b - 4.2) < 0.05, "w or b is off"\nprint("All tests passed.")',
                            solution:
                                '        grad_w = Xb.T @ err / len(j)\n        grad_b = err.mean()\n        w -= lr * grad_w\n        b -= lr * grad_b',
                            hints: [
                                'For L = mean(err²)/2, the gradient for w is Xbᵀ · err / batch_size.',
                                'The gradient for b is err.mean(). Then step: w -= lr * grad_w.',
                            ],
                            explanation:
                                'This is D2L’s first model, end to end, without a framework. In PyTorch, loss.backward() computes grad_w and grad_b, and opt.step() does the two update lines.',
                            source: s_loop,
                        },
                        {
                            id: 'l-minibatch-explain',
                            kind: 'explain',
                            prompt: 'Why train on minibatches instead of the whole dataset at once, or one example at a time?',
                            modelAnswer:
                                'A full pass per step is slow and memory-hungry for big data. Single examples give very noisy gradients and waste the parallelism of GPUs. Minibatches give a cheap, reasonably accurate gradient estimate, use vectorised hardware well, and their noise even helps escape poor regions.',
                            rubric: [
                                'Full batch: too slow / too much memory per step',
                                'Single example: noisy gradient, poor hardware use',
                                'Minibatch: good gradient estimate at low cost, parallel on GPUs',
                                'Some gradient noise can help generalisation or escape bad regions',
                            ],
                            explanation: 'Shuffle each epoch so the batches are unbiased samples of the data.',
                            source: s_msgd,
                        },
                    ],
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: 'classification',
            title: 'Softmax and cross-entropy',
            summary: 'How a network turns scores into probabilities, and the loss every language model is trained with.',
            readings: [softmax],
            topics: [
                {
                    id: 'softmax',
                    title: 'Softmax',
                    cards: [
                        {
                            id: 'c-softmax-equal',
                            kind: 'numeric',
                            prompt: 'softmax([0, 0]). What is the first probability?',
                            answer: 0.5,
                            hints: ['Equal logits give equal probabilities.'],
                            explanation: 'e⁰ / (e⁰ + e⁰) = 1/2.',
                            source: s_softmax,
                        },
                        {
                            id: 'c-softmax-3',
                            kind: 'numeric',
                            prompt: 'softmax([1, 2, 3]). What is the last probability? (3 decimals)',
                            answer: 0.6652,
                            tolerance: 0.001,
                            hints: ['e³ / (e¹ + e² + e³).'],
                            explanation: 'e³ / (e + e² + e³) ≈ 20.09 / 30.19 ≈ 0.665.',
                            source: s_softmax,
                        },
                        {
                            id: 'c-softmax-shift',
                            kind: 'numeric',
                            prompt: 'softmax([101, 102, 103]). What is the last probability?',
                            answer: 0.6652,
                            tolerance: 0.001,
                            hints: ['Adding the same number to every logit…'],
                            explanation:
                                'Softmax ignores a constant added to every logit (it cancels in the ratio), so it is the same 0.665. Implementations subtract the max for exactly this reason: e¹⁰³ would overflow in float16.',
                            source: s_overflow,
                        },
                        {
                            id: 'c-softmax-code',
                            kind: 'code',
                            prompt:
                                'Write a numerically stable softmax over the last axis. It must work for logits like [1000, 1001].',
                            starter: 'import numpy as np\n\ndef softmax(z):\n    ...\n',
                            tests:
                                'p = softmax(np.array([1000.0, 1001.0]))\nassert p is not None, "softmax returns nothing yet: finish the function"\nassert np.all(np.isfinite(p)), "overflow: got inf or nan"\nassert np.allclose(p, [0.26894142, 0.73105858]), f"got {p}"\nP = softmax(np.array([[1.0, 2.0, 3.0], [0.0, 0.0, 0.0]]))\nassert np.allclose(P.sum(axis=-1), 1), "rows must sum to 1"\nassert np.allclose(P[1], 1 / 3)\nprint("All tests passed.")',
                            solution:
                                'def softmax(z):\n    z = z - z.max(axis=-1, keepdims=True)\n    e = np.exp(z)\n    return e / e.sum(axis=-1, keepdims=True)',
                            hints: ['Subtract the max of each row before exponentiating.', 'Use keepdims=True so the shapes broadcast.'],
                            explanation: 'Subtracting the row max makes the largest exponent e⁰ = 1, so nothing overflows, and the result is unchanged.',
                            source: s_overflow,
                        },
                    ],
                },
                {
                    id: 'cross-entropy',
                    title: 'Cross-entropy loss',
                    cards: [
                        {
                            id: 'c-ce-probs',
                            kind: 'numeric',
                            prompt: 'The model gives probabilities [0.7, 0.2, 0.1] and the true class is 0. Cross-entropy loss (natural log)?',
                            answer: 0.3567,
                            tolerance: 0.001,
                            hints: ['Loss = −log(probability of the true class).'],
                            explanation: '−ln 0.7 ≈ 0.357. Only the probability of the true class matters.',
                            source: s_ce,
                        },
                        {
                            id: 'c-ce-uniform',
                            kind: 'numeric',
                            prompt: 'A fresh 10-class classifier guesses uniformly. What loss should the first step print?',
                            answer: 2.3026,
                            tolerance: 0.001,
                            hints: ['Each class gets probability 1/10.'],
                            explanation:
                                '−ln(1/10) = ln 10 ≈ 2.303. A useful sanity check: a new model whose first loss is far from ln(classes) has a bug. For a language model with a 50,000-token vocabulary it is ln 50000 ≈ 10.8.',
                            source: s_ce,
                        },
                        {
                            id: 'c-ce-logits',
                            kind: 'numeric',
                            prompt: 'Logits [2, 1, 0], true class 0. Cross-entropy loss? (3 decimals)',
                            answer: 0.4076,
                            tolerance: 0.001,
                            hints: ['Loss = log(Σ eᶻ) − z_true.', 'log(e² + e + 1) − 2.'],
                            explanation: 'log(e² + e¹ + e⁰) − 2 = log(11.107) − 2 ≈ 0.408.',
                            source: s_stable,
                        },
                        {
                            id: 'c-ce-grad',
                            kind: 'numeric',
                            prompt: 'Same logits [2, 1, 0], true class 0. What is ∂loss/∂z₀? (3 decimals)',
                            answer: -0.3348,
                            tolerance: 0.001,
                            hints: ['The gradient with respect to the logits is softmax(z) − onehot(y).', 'softmax(z)₀ ≈ 0.665.'],
                            explanation:
                                'softmax(z) − y: 0.665 − 1 ≈ −0.335. This clean form is why softmax and cross-entropy are always fused (nn.CrossEntropyLoss).',
                            source: s_cegrad,
                        },
                        {
                            id: 'c-ce-input',
                            kind: 'text',
                            prompt: 'nn.CrossEntropyLoss takes the raw scores of the model. One word: logits or probabilities?',
                            answers: ['logits', 'raw logits', 'the logits'],
                            hints: ['It applies log-softmax itself.'],
                            explanation:
                                'It applies log-softmax internally (stably). Passing probabilities applies softmax twice and quietly hurts training.',
                            source: s_logits,
                        },
                        {
                            id: 'c-ce-shape',
                            kind: 'shape',
                            prompt: 'Shape of the loss?',
                            code: 'logits = torch.randn(64, 10)\ny = torch.randint(0, 10, (64,))\nF.cross_entropy(logits, y).shape',
                            answer: [],
                            hints: ['The default reduction is "mean". A scalar is written ().'],
                            explanation: 'It averages over the batch and returns a scalar: torch.Size([]), written ().',
                            source: s_celoss,
                        },
                        {
                            id: 'c-ce-lm-shape',
                            kind: 'shape',
                            prompt:
                                'A language model outputs logits of shape (batch=8, seq=128, vocab=50000). F.cross_entropy wants (N, classes). What shape do you reshape the logits to?',
                            answer: [1024, 50000],
                            hints: ['Every position in every sequence is one classification.'],
                            explanation:
                                'logits.view(-1, 50000) gives (1024, 50000), with targets.view(-1) of shape (1024,). Next-token prediction is just this classification, at every position.',
                            source: s_celoss,
                        },
                        {
                            id: 'c-explain-lse',
                            kind: 'explain',
                            prompt: 'Why is cross-entropy the natural loss for a classifier that outputs probabilities?',
                            modelAnswer:
                                'Minimising cross-entropy is maximising the likelihood the model assigns to the true labels. It is the negative log-probability of the right answer, so it punishes confident mistakes heavily and gives the simple gradient softmax(z) − y. It is also the expected code length, in nats, of the data under the model.',
                            rubric: [
                                'It is the negative log-likelihood of the true class',
                                'Minimising it = maximum likelihood',
                                'Confident wrong answers are punished heavily (−log of a small number)',
                                'Gradient with softmax is simply p − y',
                            ],
                            explanation: 'The information-theory view (bits or nats to encode the label) connects straight to perplexity for language models.',
                            source: s_entropy,
                        },
                    ],
                },
            ],
        },

        // ── Planned units: the rest of the road to LLMs ──────────────────────
        {
            id: 'mlp',
            title: 'Multilayer perceptrons',
            summary: 'Hidden layers, activations (ReLU, GELU), and why depth needs nonlinearity.',
            readings: [d2l('Multilayer Perceptrons', 'chapter_multilayer-perceptrons/index.html')],
            topics: [],
        },
        {
            id: 'building',
            title: 'Building models in PyTorch',
            summary: 'nn.Module, parameters, initialisation, saving and loading, GPUs.',
            readings: [d2l("Builders' Guide", 'chapter_builders-guide/index.html')],
            topics: [],
        },
        {
            id: 'optimization',
            title: 'Optimization',
            summary: 'Momentum, Adam and AdamW, learning-rate schedules and warmup, and Muon.',
            readings: [d2l('Optimization Algorithms', 'chapter_optimization/index.html')],
            topics: [],
        },
        {
            id: 'cnn',
            title: 'Convolutional networks',
            summary: 'Convolutions, padding and stride, pooling, ResNets and ConvNeXt.',
            readings: [
                d2l('Convolutional Neural Networks', 'chapter_convolutional-neural-networks/index.html'),
                d2l('Modern CNNs', 'chapter_convolutional-modern/index.html'),
            ],
            topics: [],
        },
        {
            id: 'sequences',
            title: 'Sequence models',
            summary: 'Language modelling, RNNs, LSTMs and GRUs, and why they were replaced.',
            readings: [
                d2l('Recurrent Neural Networks', 'chapter_recurrent-neural-networks/index.html'),
                d2l('Modern RNNs', 'chapter_recurrent-modern/index.html'),
            ],
            topics: [],
        },
        {
            id: 'attention',
            title: 'Attention',
            summary: 'Queries, keys and values; scaled dot-product and multi-head attention; masking.',
            readings: [d2l('Attention', 'chapter_attention/index.html')],
            topics: [],
        },
        {
            id: 'transformers',
            title: 'Transformers',
            summary: 'The decoder-only GPT block, positional encodings, the KV cache, mixture of experts, scaling laws.',
            readings: [d2l('Transformers', 'chapter_transformers/index.html'), SLP3],
            topics: [],
        },
        {
            id: 'tokens',
            title: 'Tokens and embeddings',
            summary: 'Byte-pair encoding, vocabularies, embeddings and the output layer.',
            readings: [SLP3],
            topics: [],
        },
        {
            id: 'pretraining',
            title: 'Pretraining large language models',
            summary: 'Next-token prediction at scale, perplexity, data, compute and scaling laws.',
            readings: [SLP3, d2l('NLP Pretraining', 'chapter_natural-language-processing-pretraining/index.html')],
            topics: [],
        },
        {
            id: 'post-training',
            title: 'Post-training',
            summary: 'Instruction tuning, preference learning (RLHF and DPO), and decoding.',
            readings: [SLP3],
            topics: [],
        },
        {
            id: 'efficiency',
            title: 'Training and serving efficiently',
            summary: 'Mixed precision, multi-GPU and sharding, quantisation, and fast inference.',
            readings: [d2l('Computational Performance', 'chapter_computational-performance/index.html')],
            topics: [],
        },
    ],
};
