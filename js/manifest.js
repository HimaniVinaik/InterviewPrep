/* Content manifest. Each article lives at content/<section>/<id>.md
 * Each problem pattern lives at content/problems/<id>.md
 * `focus: true` marks the topics flagged as current weak areas (shown on the home page).
 */
window.MANIFEST = {
  patterns: {
    // Roadmap levels, top to bottom (like a skill tree). Learn earlier levels first.
    levels: [
      ['arrays-hashing'],
      ['two-pointers', 'stack'],
      ['binary-search', 'sliding-window', 'linked-list'],
      ['trees'],
      ['tries', 'heap', 'backtracking'],
      ['graphs', 'intervals', 'greedy', 'dp-1d'],
      ['advanced-graphs', 'dp-2d', 'bit-manipulation', 'math-geometry'],
      ['c-embedded'],
    ],
    // Standalone paths shown separately from the tree
    extra: ['classics'],
    meta: {
      'arrays-hashing': { title: 'Arrays & Hashing', blurb: 'Hash maps/sets, counting, prefix products — the foundation of everything else.' },
      'two-pointers': { title: 'Two Pointers', blurb: 'Converging or same-direction pointers over sorted / symmetric data.' },
      'stack': { title: 'Stack', blurb: 'LIFO matching, monotonic stacks, expression evaluation.' },
      'binary-search': { title: 'Binary Search', blurb: 'Search sorted spaces — including searching on the answer.' },
      'sliding-window': { title: 'Sliding Window', blurb: 'Grow/shrink a window to maintain an invariant over a subarray.' },
      'linked-list': { title: 'Linked List', blurb: 'Pointer manipulation, fast/slow pointers, dummy heads.' },
      'trees': { title: 'Trees', blurb: 'DFS/BFS recursion on binary trees and BSTs.' },
      'tries': { title: 'Tries', blurb: 'Prefix trees for word/prefix queries.' },
      'heap': { title: 'Heap / Priority Queue', blurb: 'Top-K, streaming medians, scheduling.' },
      'backtracking': { title: 'Backtracking', blurb: 'Choose → explore → un-choose over a decision tree.' },
      'graphs': { title: 'Graphs', blurb: 'Grid/graph BFS & DFS, topological sort, union-find.' },
      'intervals': { title: 'Intervals', blurb: 'Sort by start/end, merge, sweep line.' },
      'greedy': { title: 'Greedy', blurb: 'Locally optimal choices with a proof of correctness.' },
      'dp-1d': { title: '1-D Dynamic Programming', blurb: 'State over a single index; recurrence + memo/tabulation.' },
      'advanced-graphs': { title: 'Advanced Graphs', blurb: 'Dijkstra, MST (Prim/Kruskal), Bellman-Ford, Euler paths.' },
      'dp-2d': { title: '2-D Dynamic Programming', blurb: 'Grids, two strings, knapsack, interval DP.' },
      'bit-manipulation': { title: 'Bit Manipulation', blurb: 'XOR tricks, masks, counting bits — embedded favourite.' },
      'math-geometry': { title: 'Math & Geometry', blurb: 'Matrix traversal, fast power, digit manipulation.' },
      'classics': { title: 'Classics', blurb: 'The timeless warm-ups: FizzBuzz, Two Sum, palindromes, Fibonacci, Roman numerals, primes and friends — each with several solutions.' },
      'c-embedded': { title: 'C & Embedded Classics', blurb: 'memcpy/memmove, atoi, ring buffers, bit macros, endianness — asked in C/firmware loops.' },
    },
  },

  // Concept primers: short courses on the data structures and techniques the problems rely on.
  // Each lives at content/primers/<id>.md and is opened from a problem's "Before you solve" (ⓘ) button.
  primers: {
    groups: [
      { name: 'Foundations', items: [
        { id: 'big-o', title: 'Big-O & Complexity Analysis', desc: 'Count the work, recognise the common growth rates, amortised cost, and read the target complexity off the input size.' },
        { id: 'cpp-stl', title: 'The C++ STL Toolbox', desc: 'vector, string, pair, iterators, <algorithm>, lambdas and references — the everyday interview kit.' },
        { id: 'arrays-strings', title: 'Arrays & Strings', desc: 'Indexing, in-place edits, characters as numbers, building strings efficiently.' },
        { id: 'hashing', title: 'Hash Maps & Sets', desc: 'How hashing gives O(1) lookups, counting with maps, choosing keys, and the pitfalls.' },
        { id: 'sorting', title: 'Sorting & Comparators', desc: 'std::sort, custom comparators, stability, and counting/bucket sort for small key ranges.' },
        { id: 'recursion', title: 'Recursion & the Call Stack', desc: 'Base cases, trusting the recursive call, recursion trees and stack depth.' },
        { id: 'number-math', title: 'Integer Math & Overflow', desc: 'Division and modulo, digits, overflow checks, gcd, primes and fast exponentiation.' },
        { id: 'bits', title: 'Bit Manipulation', desc: 'Binary representation, two\'s complement, masks, shifts and the XOR tricks.' },
      ] },
      { name: 'Linear Techniques', items: [
        { id: 'two-pointers', title: 'Two Pointers', desc: 'Converging and same-direction pointers, and why each step can discard a candidate.' },
        { id: 'sliding-window', title: 'Sliding Windows', desc: 'Grow and shrink a window while maintaining an invariant; fixed vs variable windows.' },
        { id: 'prefix-sums', title: 'Prefix Sums & Products', desc: 'Precompute running totals to answer range questions in O(1).' },
        { id: 'binary-search', title: 'Binary Search', desc: 'Invariants, off-by-one-proof templates, and binary search on the answer.' },
        { id: 'kadane', title: 'Running State & Kadane\'s Algorithm', desc: 'Carry the best answer ending here through one pass: max subarray, stock profit, products.' },
        { id: 'matrices', title: '2-D Grids & Matrices', desc: 'Row/column indexing, neighbours, layer-by-layer traversal, transposes and rotations.' },
        { id: 'string-parsing', title: 'String Parsing & Matching', desc: 'Scanning with an index, tokenising, length-prefix encoding and substring search.' },
      ] },
      { name: 'Linear Data Structures', items: [
        { id: 'stack', title: 'Stacks', desc: 'LIFO, matching brackets, evaluating expressions, undo history.' },
        { id: 'monotonic-stack', title: 'Monotonic Stacks', desc: 'Next greater/smaller element in O(n) and the histogram family.' },
        { id: 'queue-deque', title: 'Queues & Deques', desc: 'FIFO processing, std::deque, and the monotonic deque for window maxima.' },
        { id: 'linked-list', title: 'Linked Lists', desc: 'Nodes and pointers, dummy heads, reversal, fast/slow pointers and cycle detection.' },
        { id: 'class-design', title: 'Designing Data-Structure Classes', desc: 'Turn an API spec into members and invariants by combining containers (LRU, min-stack, …).' },
        { id: 'ordered-containers', title: 'Ordered Maps & Sets', desc: 'std::map / std::set / multiset, lower_bound and upper_bound, and when ordering matters.' },
      ] },
      { name: 'Trees & Heaps', items: [
        { id: 'binary-trees', title: 'Binary Trees & DFS', desc: 'Tree structure, pre/in/post-order, returning values up the tree, and height.' },
        { id: 'bfs', title: 'Breadth-First Search', desc: 'Level-order traversal, shortest paths in unweighted graphs, multi-source BFS on grids.' },
        { id: 'bst', title: 'Binary Search Trees', desc: 'The ordering invariant, in-order = sorted, searching and validating with bounds.' },
        { id: 'heap', title: 'Heaps & Priority Queues', desc: 'std::priority_queue, min vs max heaps, top-K and the two-heap median.' },
        { id: 'trie', title: 'Tries (Prefix Trees)', desc: 'Nodes with children per character, insert/search/startsWith, and DFS over a trie.' },
      ] },
      { name: 'Graphs', items: [
        { id: 'graphs', title: 'Graph Representations & DFS', desc: 'Adjacency lists, grids as graphs, visited sets, connected components.' },
        { id: 'topo-sort', title: 'Topological Sort & Cycle Detection', desc: 'Dependencies as DAGs: Kahn\'s algorithm and DFS colouring.' },
        { id: 'union-find', title: 'Union-Find (Disjoint Sets)', desc: 'find/union with path compression and union by rank; connectivity on the fly.' },
        { id: 'shortest-paths', title: 'Shortest Paths: Dijkstra & Bellman-Ford', desc: 'Weighted shortest paths, the priority-queue pattern, and limited-edge relaxation.' },
        { id: 'mst', title: 'Minimum Spanning Trees', desc: 'Prim\'s and Kruskal\'s algorithms and why the greedy choice is safe.' },
        { id: 'euler-path', title: 'Eulerian Paths', desc: 'Using every edge exactly once: degree conditions and Hierholzer\'s algorithm.' },
      ] },
      { name: 'Search & Optimisation', items: [
        { id: 'backtracking', title: 'Backtracking', desc: 'Choose, explore, un-choose: subsets, permutations, pruning and skipping duplicates.' },
        { id: 'dp-intro', title: 'Dynamic Programming Fundamentals', desc: 'States, transitions, base cases; memoisation vs tabulation on 1-D problems.' },
        { id: 'dp-2d', title: '2-D DP: Grids & Two Sequences', desc: 'Tables indexed by (i, j): grid paths, LCS, edit distance, and space optimisation.' },
        { id: 'knapsack', title: 'Knapsack Patterns', desc: '0/1 vs unbounded knapsack, counting vs optimising, and loop order.' },
        { id: 'interval-dp', title: 'Palindromes & Interval DP', desc: 'Expand around centres, dp over substrings [i..j], and "last action" interval DP.' },
        { id: 'greedy', title: 'Greedy Algorithms', desc: 'Making a locally best choice and proving it with exchange arguments.' },
        { id: 'intervals', title: 'Intervals & Sweep Lines', desc: 'Sort by start or end, overlap tests, merging, and counting overlaps with events.' },
      ] },
      { name: 'C & Embedded', items: [
        { id: 'c-memory', title: 'Pointers, Memory & Undefined Behaviour', desc: 'Pointer arithmetic, the memory layout, aliasing, alignment and the classic UB traps.' },
        { id: 'embedded-c', title: 'Embedded C Essentials', desc: 'volatile, memory-mapped registers, bit fields, endianness, fixed-width types and state machines.' },
      ] },
    ],
  },

  sections: {
    courses: {
      title: 'Courses',
      blurb: 'Structured, step-by-step courses. Pick one and work through its levels in order: each level has goals, theory, commented code, quizzes, exercises with solutions, and links to further reading.',
      // Each course is the set of groups tagged with its id, shown as its own page at #/courses/<id>.
      catalog: [
        { id: 'python', icon: '🐍', title: 'Python Programming', level: 'Beginner → intermediate', tagline: 'Learn Python from your first program to clean, tested, idiomatic code and interview-ready problem solving.', desc: 'Values, strings, control flow and functions; lists, dicts, sets and comprehensions; errors, files, modules, classes and the standard library; then iterators, generators, decorators, context managers, type hints, testing, Pythonic interview patterns and three capstone projects. Every example is runnable, with quizzes and exercises with solutions.' },
        { id: 'ai', icon: '🧠', title: 'AI & Machine Learning', level: 'Beginner → advanced', tagline: 'From zero to building and training your own neural networks, CNNs and transformers.', desc: 'The math made simple, every algorithm coded from scratch in Python (NumPy) and C++, then PyTorch: regression, classification, backpropagation, autograd, CNNs, RNNs, transformers, generative models, reinforcement learning and ML systems.' },
        { id: 'robotics', icon: '🤖', title: 'Robotics Math & Design', level: 'Intermediate → advanced', tagline: 'The geometry, registration, planning and software design behind navigated surgical robots.', desc: 'Vectors and matrices, least squares, SVD and PCA, rotations and transforms, pivot calibration, point-cloud registration (Kabsch, ICP, GICP), shape models, RBF deformation, implant planning, voxel cutting simulation and software architecture patterns, with quizzes, coded examples and papers.' },
      ],
      groups: [
        { name: 'Python · Part I — Basics', course: 'python', items: [
          { id: 'py-00-start', title: 'Level 0 · Course Map, Setup & First Program', desc: 'Install Python, use the REPL and scripts, indentation, and reading tracebacks.', focus: true },
          { id: 'py-01-values', title: 'Level 1 · Values, Variables & Types', desc: 'Numbers, floats, strings, booleans, None, conversions, input and f-string formatting.' },
          { id: 'py-02-strings', title: 'Level 2 · Strings in Depth', desc: 'Indexing, slicing, split/join, the essential methods, ord/chr and efficient string building.' },
          { id: 'py-03-control-flow', title: 'Level 3 · Conditions & Loops', desc: 'if/elif/else, for and while, range, enumerate, zip, break/continue, loop-else and match.' },
          { id: 'py-04-functions', title: 'Level 4 · Functions', desc: 'Parameters, defaults, *args/**kwargs, the mutable-default trap, scope, recursion and lambdas.' },
        ] },
        { name: 'Python · Part II — Data Structures', course: 'python', items: [
          { id: 'py-05-lists-tuples', title: 'Level 5 · Lists & Tuples', desc: 'List methods, sorting with keys, aliasing vs copying, the 2-D list trap, tuples and unpacking.' },
          { id: 'py-06-dicts-sets', title: 'Level 6 · Dictionaries & Sets', desc: 'Hash maps and sets, Counter and defaultdict, set algebra and O(1) lookups.' },
          { id: 'py-07-comprehensions', title: 'Level 7 · Comprehensions & Iteration Tools', desc: 'List/dict/set comprehensions, generator expressions, any/all, map/filter and itertools.' },
        ] },
        { name: 'Python · Part III — Writing Real Programs', course: 'python', items: [
          { id: 'py-08-errors', title: 'Level 8 · Errors & Exceptions', desc: 'try/except/else/finally, raising, custom exceptions, the hierarchy and EAFP.' },
          { id: 'py-09-files-modules', title: 'Level 9 · Files, Modules & Packages', desc: 'with open, pathlib, CSV and JSON, imports, __main__, venv, pip and argparse.' },
          { id: 'py-10-classes', title: 'Level 10 · Classes & OOP', desc: 'Classes, properties, inheritance, composition, dunder methods and dataclasses.' },
          { id: 'py-11-stdlib', title: 'Level 11 · The Standard Library Toolbox', desc: 'deque, heapq, bisect, functools.cache, math, random, datetime, re and timing.' },
        ] },
        { name: 'Python · Part IV — Intermediate Python', course: 'python', items: [
          { id: 'py-12-iterators-generators', title: 'Level 12 · Iterators & Generators', desc: 'The iterator protocol, yield, yield from, lazy pipelines and class-based iterators.' },
          { id: 'py-13-decorators-context', title: 'Level 13 · Closures, Decorators & Context Managers', desc: 'Closures and nonlocal, writing decorators (with arguments), and with-statement managers.' },
          { id: 'py-14-typing-testing', title: 'Level 14 · Type Hints, Testing & Debugging', desc: 'Type hints and mypy, pytest, doctest, pdb/breakpoint() and logging.' },
          { id: 'py-15-pythonic-interviews', title: 'Level 15 · Pythonic Code & Interviews', desc: 'Idioms, built-in complexities and Python templates for every common interview pattern.' },
          { id: 'py-16-capstone', title: 'Level 16 · Capstone Projects', desc: 'Expense tracker, text adventure engine and log analyser, with full solutions and extensions.' },
        ] },
        { name: 'AI Course · Part I — Start here & the math you need', course: 'ai', items: [
          { id: 'ai-00-start', title: 'Level 0 · Course Map & Setup', desc: 'What AI/ML/DL are, how this course maps to an MS in AI, and setting up Python, NumPy and a C++ toolchain.', focus: true },
          { id: 'ai-01-linear-algebra', title: 'Level 1 · Vectors & Matrices (made simple)', desc: 'Vectors, dot products, matrix multiplication and shapes — the language of every neural network. NumPy + C++.' },
          { id: 'ai-02-calculus', title: 'Level 2 · Derivatives, Gradients & the Chain Rule', desc: 'Slopes, partial derivatives, gradients, the chain rule and numerical gradient checking.' },
          { id: 'ai-03-probability', title: 'Level 3 · Probability & Statistics for ML', desc: 'Distributions, mean/variance, Bayes, likelihood, and where cross-entropy comes from.' },
        ] },
        { name: 'AI Course · Part II — Classical Machine Learning', course: 'ai', items: [
          { id: 'ai-04-linear-regression', title: 'Level 4 · Linear Regression & Gradient Descent', desc: 'Your first learning algorithm, from scratch in Python and C++: loss, gradients, learning rate, feature scaling.', focus: true },
          { id: 'ai-05-logistic-regression', title: 'Level 5 · Logistic Regression & Classification', desc: 'Sigmoid, cross-entropy, decision boundaries, softmax, and how to measure a classifier.' },
          { id: 'ai-06-ml-practice', title: 'Level 6 · Generalisation & Classic Algorithms', desc: 'Overfitting, train/val/test, regularisation, cross-validation, k-NN, decision trees, k-means, PCA.' },
        ] },
        { name: 'AI Course · Part III — Neural Networks from Scratch', course: 'ai', items: [
          { id: 'ai-07-neural-networks', title: 'Level 7 · Neurons, Layers & the Forward Pass', desc: 'Perceptrons, activations, multi-layer networks, and why XOR needs a hidden layer.', focus: true },
          { id: 'ai-08-backprop', title: 'Level 8 · Backpropagation, by Hand and in Code', desc: 'Derive backprop step by step, then train an MLP on handwritten digits in NumPy and in plain C++.', focus: true },
          { id: 'ai-09-autograd', title: 'Level 9 · Build Your Own Autograd Engine', desc: 'Computational graphs and automatic differentiation — a tiny PyTorch-like engine in Python and C++.' },
          { id: 'ai-10-training', title: 'Level 10 · Training Deep Networks Well', desc: 'Initialisation, SGD/momentum/Adam, batch norm, dropout, learning-rate schedules, debugging training.' },
        ] },
        { name: 'AI Course · Part IV — Deep Learning', course: 'ai', items: [
          { id: 'ai-11-cnn', title: 'Level 11 · Convolutional Neural Networks (CNNs)', desc: 'Convolution and pooling from scratch (NumPy + C++), then a CNN that reads digits.', focus: true },
          { id: 'ai-12-pytorch', title: 'Level 12 · PyTorch in Practice (+ LibTorch C++)', desc: 'Tensors, autograd, nn.Module, DataLoader, GPU, saving models, and running them from C++.' },
          { id: 'ai-13-sequence-models', title: 'Level 13 · Embeddings, RNNs & LSTMs', desc: 'Text as numbers, recurrent networks, vanishing gradients, LSTM/GRU, a character-level model.' },
          { id: 'ai-14-transformers', title: 'Level 14 · Attention & Transformers', desc: 'Self-attention from scratch, the transformer block, and a tiny GPT you train yourself.' },
        ] },
        { name: 'AI Course · Part V — Advanced Topics & Systems', course: 'ai', items: [
          { id: 'ai-15-generative', title: 'Level 15 · Generative Models', desc: 'Autoencoders, VAEs, GANs and diffusion — how models learn to create.' },
          { id: 'ai-16-reinforcement-learning', title: 'Level 16 · Reinforcement Learning', desc: 'MDPs, Q-learning, policy gradients and DQN, with a from-scratch grid world.' },
          { id: 'ai-17-ml-systems', title: 'Level 17 · ML Systems: Speed, Deployment & Edge AI', desc: 'Profiling, quantisation, ONNX, TensorRT, CUDA kernels for ML, TinyML on microcontrollers.' },
          { id: 'ai-18-capstone', title: 'Level 18 · Capstones, Papers & the MS Roadmap', desc: 'Capstone projects, how to read papers, the full master’s-level curriculum map and resource list.' },
        ] },
        { name: 'Robotics Math & Design · Part I — Start here & core math', course: 'robotics', items: [
          { id: 'rb-00-start', title: 'Level 0 · Course Map, Setup & How to Study', desc: 'What a navigated surgical robot computes, the 10-week plan, and setting up C++ with Eigen and GLM (plus optional NumPy).', focus: true },
          { id: 'rb-01-vectors', title: 'Level 1 · Points, Vectors & 3D Geometry', desc: 'Units, norms, distances, angles, dot and cross products, projections, lines and planes — with hand calculations and GLM/Eigen code.' },
          { id: 'rb-02-matrices', title: 'Level 2 · Matrices & Linear Systems', desc: 'Multiplication, transpose, determinant, inverse, rank, Gaussian elimination/LU/QR/Cholesky, and conditioning.' },
          { id: 'rb-03-least-squares', title: 'Level 3 · Derivatives, Gradients & Least Squares', desc: 'Partial derivatives, gradients, Jacobians, residuals and RMS, normal equations vs QR, line and plane fitting, robust losses.' },
          { id: 'rb-04-eigen-svd', title: 'Level 4 · Eigenvalues, SVD & PCA', desc: 'Eigen-decomposition, power iteration, the SVD, covariance and PCA, best-fit planes and principal axes.' },
        ] },
        { name: 'Robotics Math & Design · Part II — Rigid motion, tracking & calibration', course: 'robotics', items: [
          { id: 'rb-05-rotations', title: 'Level 5 · Frames & Rotations', desc: 'Bases and change of basis, rotation matrices, Euler angles and gimbal lock, axis–angle, quaternions and slerp.', focus: true },
          { id: 'rb-06-transforms', title: 'Level 6 · Homogeneous Transforms & Transform Chains', desc: '4×4 transforms, the aTb naming rule, composition and inverses, tracker graphs, tool tips, mirroring and layout pitfalls.', focus: true },
          { id: 'rb-07-pivot-calibration', title: 'Level 7 · Pivot & Sphere Calibration', desc: 'Recover a tool tip or a joint centre from poses: stacked least squares, sphere fits, quality metrics and coverage checks.' },
          { id: 'rb-08-anatomical-frames', title: 'Level 8 · Axes, Anatomical Frames & Nonlinear Least Squares', desc: 'Functional rotation axes, Gauss–Newton and Levenberg–Marquardt, landmark frames, relative bone pose and error propagation.' },
        ] },
        { name: 'Robotics Math & Design · Part III — Registration & shape modelling', course: 'robotics', items: [
          { id: 'rb-09-rigid-registration', title: 'Level 9 · Paired-Point Registration (Kabsch & Horn)', desc: 'Centroids, cross-covariance, the SVD and quaternion closed forms, reflections, FRE vs TRE.', focus: true },
          { id: 'rb-10-icp', title: 'Level 10 · ICP: Iterative Closest Point', desc: 'Nearest neighbours and k-d trees, point-to-point and point-to-plane ICP, outlier gating, annealing, restarts and degeneracy.', focus: true },
          { id: 'rb-11-global-registration', title: 'Level 11 · Global Registration, Distance Fields & GICP', desc: 'Local minima, distance fields, Go-ICP style branch-and-bound, RANSAC, and Generalized-ICP fine alignment.' },
          { id: 'rb-12-shape-models', title: 'Level 12 · Statistical Shape Models & Nelder–Mead', desc: 'Shapes as vectors, Procrustes alignment, PCA modes, fitting a shape model to sparse points with a regularised Nelder–Mead search.' },
          { id: 'rb-13-rbf', title: 'Level 13 · RBF Interpolation & Mesh Deformation', desc: 'Gaussian and Wendland kernels, the saddle-point system with an affine tail, regularisation, smoothing and offsetting along normals.' },
          { id: 'rb-14-pipelines', title: 'Level 14 · Building Registration Pipelines', desc: 'Sparse-point, CT-style and MRI-style pipelines end to end: masking, gating, validation metrics, failure modes and async execution.' },
        ] },
        { name: 'Robotics Math & Design · Part IV — Planning & cutting', course: 'robotics', items: [
          { id: 'rb-15-planning', title: 'Level 15 · Alignment, Implant Planning & Gap Balancing', desc: 'Mechanical axes and alignment angles, CPAK, implants as transforms, resection planes, gap metrics and weighted planning objectives.' },
          { id: 'rb-16-voxels', title: 'Level 16 · Voxels, Distance Fields & Cutting Simulation', desc: 'Voxel grids and voxelisation, distance transforms, swept-tool material removal, wall thickness and speed-control laws, safety boundaries.' },
        ] },
        { name: 'Robotics Math & Design · Part V — Software architecture for robotic systems', course: 'robotics', items: [
          { id: 'rb-17-threads', title: 'Level 17 · Layers, Startup & the Threading Model', desc: 'Layered architecture, MVC/MVVM, initialisation order, control/UI/service threads, queues, frame rates and clean shutdown.' },
          { id: 'rb-18-pubsub', title: 'Level 18 · Publish/Subscribe Middleware & DDS Concepts', desc: 'Topics, QoS, data feeds vs RPC, IDL and serialisation, snapshots and double buffering — and a tiny in-process bus in C++.' },
          { id: 'rb-19-reactive', title: 'Level 19 · Reactive Data Graphs & State Machines', desc: 'Dirty-flag dependency graphs, sync vs async computers, change versions, cycle detection, and workflow state machines.' },
          { id: 'rb-20-patterns', title: 'Level 20 · Design Patterns for Robotic Systems', desc: 'Factory, Strategy, State, Observer, Command, Mediator, Adapter, Facade, Bridge, Active Object, double buffering — in C++.' },
          { id: 'rb-21-capstone', title: 'Level 21 · Capstone: a Navigation Geometry Sandbox', desc: 'Build and test a small C++ sandbox tying transforms, pivot calibration, registration strategies, reactive updates and voxel cutting with speed control together — plus the 10-week plan and reading list.' },
        ] },
      ],
    },
    docs: {
      title: 'C / C++ Docs',
      blurb: 'In-depth tutorials on the C and C++ topics interviewers actually probe. Modern C++20 (with C++23 notes) throughout.',
      groups: [
        { name: 'Memory & Ownership', items: [
          { id: 'raw-pointers', title: 'Raw Pointers Mastery', desc: 'Pointer arithmetic, const-correctness, arrays & decay, function pointers, pitfalls.', focus: true },
          { id: 'smart-pointers', title: 'Smart Pointers', desc: 'unique_ptr, shared_ptr, weak_ptr, deleters, control blocks, ownership rules.', focus: true },
          { id: 'raii-memory', title: 'RAII & the Memory Model', desc: 'Stack vs heap, new/delete, object lifetime, alignment, memory layout.' },
          { id: 'move-semantics', title: 'References & Move Semantics', desc: 'Value categories, std::move, perfect forwarding, Rule of 0/3/5.' },
        ] },
        { name: 'Language Core', items: [
          { id: 'oop-classes', title: 'Classes & OOP in C++', desc: 'Constructors, special members, inheritance, virtual dispatch, vtables, slicing.', focus: true },
          { id: 'lambdas', title: 'Lambdas & Functional C++', desc: 'Captures, mutable, generic & template lambdas, std::function, closures under the hood.', focus: true },
          { id: 'templates-concepts', title: 'Templates & Concepts', desc: 'Function/class templates, specialization, variadics, fold expressions, C++20 concepts.' },
          { id: 'const-constexpr', title: 'const, constexpr, consteval', desc: 'Const-correctness and compile-time programming.' },
          { id: 'casts-types', title: 'Casts & the Type System', desc: 'static/dynamic/reinterpret/const_cast, RTTI, type punning, std::bit_cast.' },
          { id: 'exceptions-errors', title: 'Error Handling', desc: 'Exceptions, noexcept, exception safety guarantees, std::expected, error codes.' },
          { id: 'undefined-behavior', title: 'Undefined Behavior', desc: 'The UB catalogue every C/C++ interviewer loves, and how to catch it.' },
        ] },
        { name: 'Modern C++', items: [
          { id: 'modern-cpp', title: 'Modern C++ (11 → 23) Feature Map', desc: 'What each standard added, with C++20 deep dive: concepts, ranges, coroutines, modules, <=>.', focus: true },
          { id: 'stl-containers', title: 'STL Containers', desc: 'Complexities, iterator invalidation, and choosing the right container.' },
          { id: 'stl-algorithms-ranges', title: 'Algorithms & Ranges', desc: 'The <algorithm> toolbox and C++20 std::ranges / views.' },
          { id: 'concurrency', title: 'Concurrency', desc: 'Threads, jthread, mutexes, condition variables, atomics, memory ordering.' },
        ] },
        { name: 'Build & Toolchain', items: [
          { id: 'compilation-linking', title: 'Compilation & Linking', desc: 'Preprocessor → compiler → assembler → linker, ODR, static vs shared libs.' },
          { id: 'make', title: 'Make & Makefiles', desc: 'Rules, variables, automatic variables, pattern rules, dependency generation.', focus: true },
          { id: 'cmake', title: 'Modern CMake', desc: 'Target-based CMake, visibility, FetchContent, presets, testing, cross-compiling.', focus: true },
        ] },
        { name: 'C Language', items: [
          { id: 'c-essentials', title: 'C Essentials for Interviews', desc: 'Storage classes, static, volatile, structs/unions/bitfields, strings, malloc, C11/C23.' },
          { id: 'c-vs-cpp', title: 'C vs C++ Differences', desc: 'The subtle differences that trip people up when switching between them.' },
        ] },
        { name: 'Rapid Fire', items: [
          { id: 'cpp-interview-qa', title: 'C/C++ Interview Q&A', desc: '125+ short questions with crisp answers, plus verified tricky outputs. Great for the night before.' },
        ] },
      ],
    },

    design: {
      title: 'Design',
      blurb: 'Software design patterns in C++, object-oriented / low-level design, and high-level system design.',
      groups: [
        { name: 'Principles', items: [
          { id: 'solid', title: 'SOLID & Design Principles', desc: 'SOLID, DRY, KISS, YAGNI, composition over inheritance, Law of Demeter.' },
        ] },
        { name: 'Design Patterns (C++)', items: [
          { id: 'patterns-creational', title: 'Creational Patterns', desc: 'Singleton, Factory Method, Abstract Factory, Builder, Prototype.', focus: true },
          { id: 'patterns-structural', title: 'Structural Patterns', desc: 'Adapter, Decorator, Facade, Proxy, Composite, Bridge, PImpl.', focus: true },
          { id: 'patterns-behavioral', title: 'Behavioral Patterns', desc: 'Strategy, Observer, Command, State, Template Method, Visitor, CRTP.', focus: true },
        ] },
        { name: 'Low-Level Design', items: [
          { id: 'lld-approach', title: 'How to Ace an LLD Interview', desc: 'A repeatable framework: requirements → entities → interfaces → code.' },
          { id: 'lld-examples', title: 'LLD Worked Examples', desc: 'LRU cache, parking lot, elevator, rate limiter, logger, thread pool.' },
        ] },
        { name: 'High-Level Design', items: [
          { id: 'hld-fundamentals', title: 'System Design Fundamentals', desc: 'Scaling, load balancers, caching, databases, sharding, CAP, queues.' },
          { id: 'hld-case-studies', title: 'System Design Case Studies', desc: 'URL shortener, chat, news feed, distributed KV store, telemetry pipeline.' },
        ] },
        { name: 'Embedded Design', items: [
          { id: 'embedded-design', title: 'Embedded Software Architecture', desc: 'Layering/HAL, state machines, ISR design, RTOS tasks, bootloaders & OTA.' },
        ] },
      ],
    },

    math: {
      title: 'Math',
      blurb: 'The math that shows up in software & embedded interviews — and the math every programmer should be fluent in.',
      groups: [
        { name: 'Core', items: [
          { id: 'complexity', title: 'Big-O & Complexity Analysis', desc: 'Asymptotics, amortized analysis, the Master Theorem, recursion trees.' },
          { id: 'discrete-math', title: 'Discrete Math & Combinatorics', desc: 'Logic, sets, counting, permutations/combinations, pigeonhole, induction.' },
          { id: 'probability', title: 'Probability & Statistics', desc: 'Expectation, distributions, Bayes, classic puzzles, reservoir sampling.' },
          { id: 'number-theory', title: 'Number Theory for Coders', desc: 'GCD, modular arithmetic, fast exponentiation, primes & sieve, overflow.' },
        ] },
        { name: 'Machine-Level', items: [
          { id: 'number-representation', title: 'Binary, Two\'s Complement & Floats', desc: 'Bases, signed integers, IEEE-754, endianness, precision traps.' },
          { id: 'embedded-math', title: 'Math for Embedded Systems', desc: 'Fixed-point/Q-format, filters, PID, ADC scaling, CRC, interpolation.' },
        ] },
        { name: 'Graphics, Robotics & ML', items: [
          { id: 'linear-algebra', title: 'Linear Algebra', desc: 'Vectors, matrices, transforms, dot/cross products — graphics & ML foundations.' },
          { id: 'geometry', title: 'Computational Geometry', desc: 'Orientation tests, segment intersection, polygon area, distances.' },
          { id: 'calculus-ml', title: 'Calculus for ML', desc: 'Derivatives, partials, chain rule, gradients & gradient descent.' },
        ] },
      ],
    },

    learn: {
      title: 'Learn',
      blurb: 'Broader programming skills: algorithms, data structures, debugging, coding standards, embedded, OS, CUDA, AI and Python.',
      groups: [
        { name: 'Interview Skills', items: [
          { id: 'problem-solving', title: 'Problem-Solving Framework', desc: 'How to approach any coding question and recognise the pattern.' },
          { id: 'data-structures', title: 'Data Structures Deep Dive', desc: 'Arrays → heaps → tries → union-find, with C++ implementations.' },
          { id: 'algorithms', title: 'Essential Algorithms', desc: 'Sorting, searching, graph algorithms, DP methodology, with templates.' },
        ] },
        { name: 'Engineering Craft', items: [
          { id: 'debugging', title: 'Debugging Techniques', desc: 'GDB, sanitizers, Valgrind, core dumps, git bisect, embedded debugging.' },
          { id: 'cpp-standards', title: 'Modern C++ Coding Standards', desc: 'C++ Core Guidelines distilled, C++20 idioms, clang-tidy, warnings.' },
          { id: 'c-standards', title: 'C Coding Standards (MISRA / CERT)', desc: 'Safe C for production and safety-critical firmware.' },
          { id: 'testing', title: 'Testing C/C++ Code', desc: 'GoogleTest, mocking, TDD, testing embedded code off-target.' },
        ] },
        { name: 'Systems', items: [
          { id: 'embedded-fundamentals', title: 'Embedded Programming Fundamentals', desc: 'MCUs, registers, volatile, interrupts, timers, DMA, UART/SPI/I2C/CAN, RTOS.', focus: true },
          { id: 'embedded-qa', title: 'Embedded Interview Q&A', desc: 'Rapid-fire firmware questions with answers.', focus: true },
          { id: 'os-concepts', title: 'Operating Systems Concepts', desc: 'Processes, threads, virtual memory, scheduling, sync, IPC.' },
          { id: 'computer-architecture', title: 'Computer Architecture for Programmers', desc: 'Caches, pipelines, branch prediction, false sharing, SIMD.' },
        ] },
        { name: 'New Frontiers', items: [
          { id: 'python', title: 'Python for C++ Developers', desc: 'Pythonic idioms, data model, typing, and interview-ready Python.' },
          { id: 'cuda', title: 'CUDA Programming', desc: 'GPU architecture, kernels, memory hierarchy, coalescing, reductions, tiled matmul.' },
          { id: 'ai-ml', title: 'AI & Machine Learning Fundamentals', desc: 'ML basics, neural nets, backprop, transformers & LLMs, PyTorch.' },
        ] },
      ],
    },
  },
};
