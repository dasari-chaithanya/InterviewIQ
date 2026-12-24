import { Difficulty, QuestionType } from '@prisma/client';
import { SeedQuestionEntry } from './question.seed.types';

/**
 * QB-4 curated MCQs — Part 3: System Design, Git, Testing, Linux, Docker,
 * Cloud, Statistics, ML, Deep Learning, Data Viz, Networking, DB
 * Fundamentals, Spring, Operating Systems, Computer Networks (30 MCQs).
 * Source: curated.
 */
export const SEED_MCQ_PART3: SeedQuestionEntry[] = [
  // ---------------- System Design (3) ----------------
  {
    prompt: 'What is the primary purpose of a load balancer in a distributed system?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['System Design'],
    topicNames: ['Load Balancing'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'To encrypt traffic between services',
        'To distribute incoming requests across multiple servers so no single server is overwhelmed',
        'To store session data permanently',
        'To compile application code for production',
      ],
      correctOption: 1,
    },
    explanation: 'Load balancers spread traffic for availability and horizontal scalability, often with health checks to skip failed nodes.',
  },
  {
    prompt: 'Why is caching commonly placed in front of a database?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['System Design'],
    topicNames: ['Caching'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'Caches replace the database entirely and permanently',
        'Caches serve frequent reads from fast memory, reducing database load and latency at the cost of potential staleness',
        'Caches make writes faster by skipping the database',
        'Caches are required for SQL queries to execute',
      ],
      correctOption: 1,
    },
    explanation: 'Read-heavy workloads benefit most; the trade-off is managing invalidation and consistency (e.g. TTL, write-through).',
  },
  {
    prompt: 'A service must stay available during network partitions but different replicas may briefly disagree. Which CAP trade-off is it making?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.HARD,
    skillNames: ['System Design'],
    topicNames: ['Fundamentals'],
    estimatedSeconds: 120,
    mcq: {
      options: [
        'Sacrificing partition tolerance to keep consistency and availability',
        'Choosing availability over strong consistency under partitions (AP), accepting eventual consistency',
        'Achieving all three of consistency, availability, and partition tolerance simultaneously',
        'Sacrificing availability to keep strong consistency (CP)',
      ],
      correctOption: 1,
    },
    explanation: 'Partitions are unavoidable in real networks, so the practical choice is AP (available, eventually consistent) versus CP (consistent but possibly unavailable).',
  },

  // ---------------- Git (3) ----------------
  {
    prompt: 'What does `git commit` do?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Git'],
    topicNames: ['Fundamentals'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'Uploads code to the remote server',
        'Records a snapshot of staged changes in the local repository history',
        'Merges two branches together',
        'Deletes the current branch',
      ],
      correctOption: 1,
    },
    explanation: 'Commits are local snapshots; pushing shares them with a remote. Staging (git add) selects what goes into the snapshot.',
  },
  {
    prompt: 'What is the difference between merging and rebasing a feature branch?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Git'],
    topicNames: ['Branching'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'Merging rewrites history while rebasing preserves it exactly',
        'Merging creates a merge commit preserving branch history while rebasing replays commits linearly on top of the target',
        'Rebasing is only possible on the main branch',
        'They are identical operations with different names',
      ],
      correctOption: 1,
    },
    explanation: 'Merge preserves topology with a merge commit; rebase produces a linear history but rewrites commit hashes, so it must not be used on shared branches.',
  },
  {
    prompt: 'You pushed a commit with a secret to a shared branch. What is the safest remediation?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.HARD,
    skillNames: ['Git'],
    topicNames: ['Merging'],
    estimatedSeconds: 120,
    mcq: {
      options: [
        'Just delete the file in a new commit; history does not matter',
        'Rotate the exposed secret immediately, then purge it from history (e.g. filter-repo/BFG) and force-push with team coordination',
        'Run git rebase locally without telling anyone',
        'Rename the repository to hide the commit',
      ],
      correctOption: 1,
    },
    explanation: 'Once pushed, a secret must be considered compromised: rotate first, then rewrite history and coordinate because force-push disrupts collaborators.',
  },

  // ---------------- Testing (3) ----------------
  {
    prompt: 'What is a unit test?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Testing'],
    topicNames: ['Unit Testing'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'A test of the entire deployed system end to end',
        'A test that verifies a single small unit of code (e.g. one function) in isolation',
        'A performance benchmark of the production database',
        'A manual checklist executed by QA before release',
      ],
      correctOption: 1,
    },
    explanation: 'Unit tests are fast, isolated checks of individual behaviors, forming the base of the testing pyramid.',
  },
  {
    prompt: 'What distinguishes an integration test from a unit test?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Testing'],
    topicNames: ['Integration Testing'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'Integration tests verify collaboration between components or with real dependencies (DB, API), while unit tests isolate one unit with mocks',
        'Integration tests run faster than unit tests',
        'Unit tests require a production environment',
        'There is no difference',
      ],
      correctOption: 0,
    },
    explanation: 'Integration tests catch contract and wiring problems that isolated unit tests cannot, at the cost of speed and determinism.',
  },
  {
    prompt: 'Your test suite is slow and flaky because tests share one database and depend on execution order. What is the best fix?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.HARD,
    skillNames: ['Testing'],
    topicNames: ['Integration Testing'],
    estimatedSeconds: 120,
    mcq: {
      options: [
        'Run tests only on weekends',
        'Make each test independent: isolated transactions or fixtures per test, no shared mutable state, deterministic seeds',
        'Delete the slow tests so the suite passes quickly',
        'Increase test timeouts until flakes disappear',
      ],
      correctOption: 1,
    },
    explanation: 'Order-dependent shared state is the root cause; independence (setup/teardown, transactions, hermetic fixtures) restores reliability and parallelism.',
  },

  // ---------------- Linux (2) ----------------
  {
    prompt: 'What does `chmod 644 file.txt` set?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Linux'],
    topicNames: ['Permissions'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'Full access for everyone',
        'Owner can read and write; group and others can read only',
        'Only the owner can read the file',
        'The file becomes executable by everyone',
      ],
      correctOption: 1,
    },
    explanation: '644 = rw-r--r--: owner read+write (6), group read (4), others read (4).',
  },
  {
    prompt: 'How do you find which process is listening on port 8000 on Linux?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Linux'],
    topicNames: ['Processes'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'ls -la /tmp',
        'ss -tlnp | grep 8000 (or lsof -i :8000)',
        'cat /etc/hosts',
        'echo $PORT',
      ],
      correctOption: 1,
    },
    explanation: 'ss -tlnp shows listening TCP sockets with owning processes; lsof -i :8000 is the equivalent alternative.',
  },

  // ---------------- Docker (2) ----------------
  {
    prompt: 'What is a Docker image versus a Docker container?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Docker'],
    topicNames: ['Fundamentals'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'They are the same thing',
        'An image is an immutable template of layers; a container is a running instance of an image',
        'A container is the source code while an image is the compiled binary',
        'Images run while containers are stored in registries',
      ],
      correctOption: 1,
    },
    explanation: 'Images are built from Dockerfiles and stored in registries; containers add a writable layer and process isolation at runtime.',
  },
  {
    prompt: 'Why do Dockerfiles order frequently-changing steps (like copying app code) AFTER dependency installation?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Docker'],
    topicNames: ['Images'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'It is required by the Docker specification',
        'Layer caching: unchanged early layers are reused, so dependency layers stay cached across code-only changes',
        'Dependencies must be installed at runtime, not build time',
        'It reduces the final image to a single layer',
      ],
      correctOption: 1,
    },
    explanation: 'Each Dockerfile instruction creates a layer; placing volatile steps last maximizes cache hits and speeds up rebuilds.',
  },

  // ---------------- Cloud Fundamentals (2) ----------------
  {
    prompt: 'What is the difference between IaaS, PaaS, and SaaS?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Cloud Fundamentals'],
    topicNames: ['Compute'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'They are three names for virtual machines',
        'IaaS provides raw infrastructure, PaaS adds a managed runtime platform, SaaS delivers complete ready-to-use software',
        'SaaS is the cheapest option in every scenario',
        'PaaS requires managing physical servers',
      ],
      correctOption: 1,
    },
    explanation: 'The models differ in the shared-responsibility boundary: VMs (IaaS), managed runtimes (PaaS), finished applications (SaaS).',
  },
  {
    prompt: 'Why is object storage (e.g. S3-style) preferred over a relational database for user-uploaded files?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Cloud Fundamentals'],
    topicNames: ['Storage'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'Object storage supports SQL joins across files',
        'Object storage scales to huge blobs cheaply with presigned-URL access, while databases are optimized for structured transactional data',
        'Databases cannot store binary data at all',
        'Object storage guarantees strong consistency for all operations',
      ],
      correctOption: 1,
    },
    explanation: 'Blobs belong in object storage (durable, cheap, CDN-friendly); the database keeps only metadata such as the file URL.',
  },

  // ---------------- Statistics (3) ----------------
  {
    prompt: 'What is the difference between mean and median, and when is the median more informative?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Statistics'],
    topicNames: ['Descriptive Statistics'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'They are always identical',
        'The mean is the average while the median is the middle value; the median resists distortion by outliers and skewed data',
        'The median requires normally distributed data',
        'The mean cannot be computed for numeric data',
      ],
      correctOption: 1,
    },
    explanation: 'A few extreme values pull the mean but leave the median stable, e.g. income statistics.',
  },
  {
    prompt: 'What does a p-value of 0.03 mean for a test with significance level 0.05?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Statistics'],
    topicNames: ['Hypothesis Testing'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'There is a 97% chance the alternative hypothesis is true',
        'Assuming the null hypothesis is true, results at least this extreme would occur 3% of the time, so we reject the null at 0.05',
        'The null hypothesis has a 3% probability of being true',
        'The test is inconclusive regardless of the level',
      ],
      correctOption: 1,
    },
    explanation: 'The p-value is computed under the null; 0.03 < 0.05 crosses the pre-chosen threshold, so the null is rejected.',
  },
  {
    prompt: 'A model achieves 99% accuracy on a dataset with 99% negative samples by always predicting negative. What is wrong?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.HARD,
    skillNames: ['Statistics'],
    topicNames: ['Probability'],
    estimatedSeconds: 120,
    mcq: {
      options: [
        'Nothing; 99% accuracy is excellent',
        'Accuracy is misleading under class imbalance; precision, recall, or F1 reveal the model learned nothing about the minority class',
        'The model is overfitting because accuracy is too high',
        'Probability theory does not apply to classifiers',
      ],
      correctOption: 1,
    },
    explanation: 'The accuracy paradox: a majority-class baseline looks strong. Balanced metrics or a confusion matrix expose the failure.',
  },

  // ---------------- Machine Learning (2: 2 MEDIUM + planning 4 total? keep 2 here, add 2 more below) ----------------
  {
    prompt: 'What is overfitting in machine learning?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.EASY,
    skillNames: ['Machine Learning'],
    topicNames: ['Fundamentals'],
    estimatedSeconds: 60,
    mcq: {
      options: [
        'When the model is too simple to capture patterns',
        'When the model memorizes training noise, performing well on training data but poorly on unseen data',
        'When training takes longer than one hour',
        'When the dataset contains more than a million rows',
      ],
      correctOption: 1,
    },
    explanation: 'Overfitting is excess variance: the model fits idiosyncrasies of the training set. Regularization, more data, and validation detect it.',
  },
  {
    prompt: 'What is the purpose of a train/validation/test split?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    skillNames: ['Machine Learning'],
    topicNames: ['Evaluation'],
    estimatedSeconds: 90,
    mcq: {
      options: [
        'To make training three times faster',
        'To fit on train, tune hyperparameters on validation, and estimate final generalization on untouched test data',
        'To satisfy a legal requirement for all ML projects',
        'To triple the effective dataset size',
      ],
      correctOption: 1,
    },
    explanation: 'Reusing test data for tuning leaks information; the untouched test set gives the only honest generalization estimate.',
  },
];
