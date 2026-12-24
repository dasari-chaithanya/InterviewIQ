import { Difficulty, QuestionType } from '@prisma/client';
import { SeedQuestionEntry } from './question.seed.types';

/**
 * QB-4 curated MCQs — Part 3b: ML (continued), Deep Learning, Data
 * Visualization, Networking, Database Fundamentals, Spring, Operating
 * Systems, Computer Networks (17 MCQs). Source: curated.
 */
export const SEED_MCQ_PART3B: SeedQuestionEntry[] = [
  // ---------------- Machine Learning continued (2) ----------------
  {
    prompt: 'When should you prefer linear regression over a deep neural network?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Machine Learning'],
    topicNames: ['Regression'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'When the dataset has billions of images',
        'When the relationship is approximately linear, data is limited, and interpretability matters',
        'When the task requires processing raw audio waveforms',
        'Linear regression should never be used',
      ],
      correctOption: 1,
    },
    explanation: 'Simple models win on small tabular data with linear structure: faster, less overfitting, directly interpretable coefficients.',
  },
  {
    prompt: 'What is the difference between precision and recall for a binary classifier?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Machine Learning'],
    topicNames: ['Classification'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'Precision is accuracy on training data while recall is accuracy on test data',
        'Precision measures how many predicted positives are truly positive while recall measures how many actual positives were found',
        'They are two names for the same metric',
        'Precision applies to regression and recall to classification',
      ],
      correctOption: 1,
    },
    explanation: 'Precision = TP/(TP+FP) guards against false alarms; recall = TP/(TP+FN) guards against misses. The F1 score balances both.',
  },

  // ---------------- Deep Learning (2) ----------------
  {
    prompt: 'What is a neural network activation function and why is non-linearity needed?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Deep Learning'],
    topicNames: ['Neural Networks'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'It initializes weights to zero at the start of training',
        'It applies a non-linear transform (e.g. ReLU) so stacked layers can represent non-linear functions; without it the network collapses to a linear model',
        'It converts the loss value into a learning rate',
        'It shuffles the training data each epoch',
      ],
      correctOption: 1,
    },
    explanation: 'Composing only linear layers yields another linear function regardless of depth; non-linear activations unlock universal approximation.',
  },
  {
    prompt: 'What problem does a learning rate that is too large cause during neural network training?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Deep Learning'],
    topicNames: ['Training'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'Training becomes very slow but always converges',
        'Gradient steps overshoot minima and the loss diverges or oscillates instead of decreasing',
        'The model automatically switches to a different optimizer',
        'Memory usage grows until the process crashes',
      ],
      correctOption: 1,
    },
    explanation: 'Oversized steps jump over valleys in the loss landscape; too-small rates converge slowly or stall. Schedules balance both.',
  },

  // ---------------- Data Visualization (2) ----------------
  {
    prompt: 'When is a bar chart a better choice than a pie chart?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Data Visualization'],
    topicNames: ['Charts'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'Pie charts are always superior for every comparison',
        'Bar charts encode values by length along a common scale, making comparisons accurate; pie slices rely on hard-to-judge angles and areas',
        'Bar charts can only show a single value',
        'Pie charts support more than 20 categories clearly',
      ],
      correctOption: 1,
    },
    explanation: 'Human perception compares aligned lengths far more accurately than angles, especially beyond a few categories.',
  },
  {
    prompt: 'What is the main risk of truncating the y-axis on a dashboard chart?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Data Visualization'],
    topicNames: ['Dashboards'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'It makes the chart load more slowly',
        'It visually exaggerates small differences and can mislead viewers about the magnitude of change',
        'It prevents the chart from rendering at all',
        'It violates data privacy regulations',
      ],
      correctOption: 1,
    },
    explanation: 'A non-zero baseline stretches small deltas; dashboards should start bars at zero or clearly annotate the truncated axis.',
  },

  // ---------------- Networking (2) ----------------
  {
    prompt: 'What does DNS do?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Networking'],
    topicNames: ['DNS'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'Encrypts web traffic between browser and server',
        'Resolves human-readable domain names to IP addresses',
        'Assigns MAC addresses to network interfaces',
        'Compresses HTTP response bodies',
      ],
      correctOption: 1,
    },
    explanation: 'DNS is the hierarchical naming system mapping names like example.com to routable IP addresses.',
  },
  {
    prompt: 'What is the key difference between TCP and UDP?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Networking'],
    topicNames: ['TCP/IP'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'TCP is connectionless while UDP requires a handshake',
        'TCP provides reliable ordered delivery with retransmission and flow control while UDP sends best-effort datagrams with minimal overhead',
        'UDP guarantees delivery while TCP does not',
        'They operate at different OSI layers with no overlap',
      ],
      correctOption: 1,
    },
    explanation: 'TCP trades latency for reliability (web, files, APIs); UDP trades reliability for speed (live video, gaming, DNS).',
  },

  // ---------------- Database Fundamentals (4) ----------------
  {
    prompt: 'What is a primary key?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Database Fundamentals'],
    topicNames: ['Schemas'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'A password protecting the database',
        'A column (or set of columns) that uniquely identifies each row and cannot be NULL',
        'The first column of every table regardless of content',
        'An index that speeds up every possible query',
      ],
      correctOption: 1,
    },
    explanation: 'Primary keys enforce entity integrity (unique + not null) and typically back the clustered storage order.',
  },
  {
    prompt: 'What is database normalization and why is 3NF commonly targeted?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Database Fundamentals'],
    topicNames: ['Modeling'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'Compressing the database files to save disk space',
        'Organizing data to reduce redundancy and anomalies; 3NF removes transitive dependencies while staying practical for most workloads',
        'Encrypting all columns with the same key',
        'Sorting all tables alphabetically',
      ],
      correctOption: 1,
    },
    explanation: 'Higher normal forms eliminate update/delete anomalies from duplicated facts; over-normalization is later relaxed deliberately for read performance.',
  },
  {
    prompt: 'What is the purpose of a foreign key constraint?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Database Fundamentals'],
    topicNames: ['Schemas'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'To speed up SELECT queries automatically',
        'To enforce referential integrity so child rows always reference an existing parent row',
        'To encrypt the relationship between tables',
        'To allow duplicate primary keys',
      ],
      correctOption: 1,
    },
    explanation: 'Foreign keys prevent orphaned rows and define cascade behaviors (restrict, cascade, set null) on parent changes.',
  },
  {
    prompt: 'Two concurrent transactions both read a counter (100), add 10, and write back 110 instead of 120. What is this phenomenon?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.HARD,
    skillNames: ['Database Fundamentals'],
    topicNames: ['Transactions'],
    estimatedSeconds: 120,
    mcq: {
      options: [
        'A dirty read',
        'A lost update caused by a read-modify-write race without proper isolation or atomic increment',
        'A phantom read',
        'Normal behavior that requires no fix',
      ],
      correctOption: 1,
    },
    explanation: 'Interleaved read-modify-write cycles overwrite each other. Fixes include atomic UPDATE counter = counter + 10, row locks, or serializable isolation.',
  },

  // ---------------- Spring (2) ----------------
  {
    prompt: 'What is dependency injection in Spring?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Spring'],
    topicNames: ['Dependency Injection'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'Manually creating objects with the new keyword everywhere',
        'The container supplies a component\u2019s collaborators (via constructor, setter, or field) instead of the component creating them',
        'Injecting SQL directly into repository methods',
        'A bytecode tool that removes unused imports',
      ],
      correctOption: 1,
    },
    explanation: 'Inversion of control decouples components from construction logic, improving testability (easy mocks) and configuration.',
  },
  {
    prompt: 'How does a Spring `@RestController` method typically return JSON?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Spring'],
    topicNames: ['REST Controllers'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'By manually serializing objects with string concatenation',
        'By returning an object from a `@GetMapping`/`@PostMapping` method; HttpMessageConverters (Jackson) serialize it to JSON automatically',
        'By writing JSON bytes directly to the socket',
        'Controllers can only return HTML views',
      ],
      correctOption: 1,
    },
    explanation: '@RestController combines @Controller and @ResponseBody so return values pass through message converters based on content negotiation.',
  },

  // ---------------- Operating Systems (3) ----------------
  {
    prompt: 'What is the difference between a process and a thread?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Operating Systems'],
    topicNames: ['Processes'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'They are identical concepts',
        'A process has its own isolated memory space while threads of a process share memory and file descriptors',
        'Threads are slower to create than processes',
        'Processes share memory while threads are isolated',
      ],
      correctOption: 1,
    },
    explanation: 'Isolation makes processes safer but heavier; shared memory makes threads cheap but requires synchronization.',
  },
  {
    prompt: 'What is a deadlock in concurrent programming?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Operating Systems'],
    topicNames: ['Concurrency'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'When a program runs out of memory',
        'When two or more threads each wait for a lock held by another, so none can proceed',
        'When a thread finishes before it starts',
        'When the CPU overheats and halts',
      ],
      correctOption: 1,
    },
    explanation: 'Deadlock needs mutual exclusion, hold-and-wait, no preemption, and circular wait; breaking any one (e.g. lock ordering) prevents it.',
  },
  {
    prompt: 'Why does an operating system use virtual memory?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Operating Systems'],
    topicNames: ['Memory'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'To make RAM physically larger',
        'To give each process an isolated address space, enable paging to disk, and protect processes from each other',
        'To eliminate the need for caches',
        'To run programs without any RAM installed',
      ],
      correctOption: 1,
    },
    explanation: 'Virtual address spaces with page tables provide isolation, overcommit via swap, and memory-mapped I/O.',
  },

  // ---------------- Computer Networks (2) ----------------
  {
    prompt: 'What is the role of TCP\u2019s three-way handshake?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Computer Networks'],
    topicNames: ['TCP/IP'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'To encrypt the connection with TLS keys',
        'To synchronize sequence numbers and establish a reliable connection (SYN, SYN-ACK, ACK) before data transfer',
        'To compress headers for faster transfer',
        'To resolve the hostname to an IP address',
      ],
      correctOption: 1,
    },
    explanation: 'The handshake agrees on initial sequence numbers and confirms both directions are reachable.',
  },
  {
    prompt: 'In the OSI model, which layer is responsible for routing packets between networks?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Computer Networks'],
    topicNames: ['OSI Model'],
    estimatedSeconds: 60,
    mcq: {
      options: ['Physical', 'Data Link', 'Network', 'Application'],
      correctOption: 2,
    },
    explanation: 'Layer 3 (Network, e.g. IP) handles addressing and path selection across networks; layer 2 handles single-hop delivery.',
  },
];
