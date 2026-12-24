/**
 * QB-2 taxonomy seed — compact, coherent foundation.
 * Roles: approved initial 15. Skills reused across roles. Topics per skill kept small.
 */

export interface SeedRole {
  name: string;
  description: string;
}

export const INITIAL_ROLES: SeedRole[] = [
  { name: 'Frontend Engineer', description: 'Builds and maintains user-facing web applications and interfaces.' },
  { name: 'Backend Engineer', description: 'Designs and maintains server-side systems, APIs, and data flows.' },
  { name: 'Full-Stack Developer', description: 'Works across frontend and backend to deliver complete web applications.' },
  { name: 'Java Developer', description: 'Builds enterprise and backend applications using Java.' },
  { name: 'Python Developer', description: 'Builds backend services, scripts, and data-driven applications with Python.' },
  { name: 'Software Engineer', description: 'Designs, builds, and maintains general software systems and fundamentals.' },
  { name: 'Data Analyst', description: 'Analyzes datasets to produce insights, reports, and visualizations.' },
  { name: 'Data Scientist', description: 'Builds statistical models and analyses to explain and predict data.' },
  { name: 'Machine Learning Engineer', description: 'Builds and deploys machine learning models and pipelines.' },
  { name: 'AI/ML Engineer', description: 'Designs AI systems including ML models and LLM-powered applications.' },
  { name: 'DevOps Engineer', description: 'Automates build, deployment, and infrastructure operations.' },
  { name: 'Cloud Engineer', description: 'Designs and operates workloads on cloud platforms.' },
  { name: 'QA / Test Engineer', description: 'Ensures software quality through testing strategy and automation.' },
  { name: 'Cybersecurity Engineer', description: 'Protects systems, networks, and data from security threats.' },
  { name: 'Database Engineer / DBA', description: 'Designs, operates, and optimizes database systems.' },
];

export interface SeedSkill {
  name: string;
  description: string;
}

export const INITIAL_SKILLS: SeedSkill[] = [
  { name: 'JavaScript', description: 'Core JavaScript language for web and backend development.' },
  { name: 'TypeScript', description: 'Typed superset of JavaScript for scalable applications.' },
  { name: 'React', description: 'Component-based UI library for web applications.' },
  { name: 'HTML/CSS', description: 'Markup and styling fundamentals for the web.' },
  { name: 'Web Fundamentals', description: 'HTTP, browsers, and core web platform concepts.' },
  { name: 'Node.js', description: 'Server-side JavaScript runtime for APIs and services.' },
  { name: 'REST APIs', description: 'Design and consumption of RESTful services.' },
  { name: 'SQL', description: 'Relational querying and database fundamentals.' },
  { name: 'Python', description: 'General-purpose language for backend, data, and ML work.' },
  { name: 'Java', description: 'Enterprise language for backend and large systems.' },
  { name: 'OOP', description: 'Object-oriented design principles and patterns.' },
  { name: 'Data Structures', description: 'Core data organization and manipulation techniques.' },
  { name: 'Algorithms', description: 'Problem solving, complexity, and standard algorithmic patterns.' },
  { name: 'System Design', description: 'Architecture of scalable, reliable software systems.' },
  { name: 'Git', description: 'Version control and collaborative development workflows.' },
  { name: 'Testing', description: 'Test strategy, test types, and automation.' },
  { name: 'Linux', description: 'Command line, processes, and operating system fundamentals.' },
  { name: 'Docker', description: 'Containerization for builds and deployments.' },
  { name: 'Cloud Fundamentals', description: 'Core compute, storage, and networking concepts in the cloud.' },
  { name: 'Statistics', description: 'Descriptive and inferential statistics for data work.' },
  { name: 'Machine Learning', description: 'Supervised and unsupervised learning fundamentals.' },
  { name: 'Deep Learning', description: 'Neural network fundamentals and training concepts.' },
  { name: 'Data Visualization', description: 'Communicating data through charts and dashboards.' },
  { name: 'Networking', description: 'Network protocols, addressing, and security basics.' },
  { name: 'Database Fundamentals', description: 'Schemas, indexing, transactions, and modeling basics.' },
  { name: 'Spring', description: 'Java application framework for enterprise backends.' },
  { name: 'Operating Systems', description: 'Processes, memory, concurrency, and OS fundamentals.' },
  { name: 'Computer Networks', description: 'Layered models, TCP/IP, DNS, and web transport.' },
];

/** skill name -> topic names (small, coherent) */
export const SKILL_TOPICS: Record<string, string[]> = {
  JavaScript: ['Fundamentals', 'Closures', 'Promises', 'Async Programming', 'Event Loop', 'DOM', 'Error Handling'],
  TypeScript: ['Fundamentals', 'Types and Interfaces', 'Generics'],
  React: ['Components', 'Props and State', 'Hooks', 'Context', 'Performance'],
  'HTML/CSS': ['Fundamentals', 'Layout', 'Responsive Design'],
  'Web Fundamentals': ['HTTP', 'Browser', 'HTML', 'CSS'],
  'Node.js': ['Fundamentals', 'Event Loop', 'REST APIs'],
  'REST APIs': ['Fundamentals', 'HTTP Methods', 'Status Codes'],
  SQL: ['SELECT', 'Joins', 'Aggregations', 'Subqueries', 'Indexes', 'Transactions'],
  Python: ['Fundamentals', 'Functions', 'OOP', 'Exceptions', 'Modules'],
  Java: ['Fundamentals', 'OOP', 'Collections', 'Exceptions', 'Streams'],
  OOP: ['Fundamentals', 'Encapsulation', 'Inheritance', 'Polymorphism'],
  'Data Structures': ['Arrays', 'Linked Lists', 'Trees', 'Graphs', 'Hash Tables'],
  Algorithms: ['Sorting', 'Searching', 'Complexity', 'Recursion'],
  'System Design': ['Fundamentals', 'Scalability', 'Caching', 'Load Balancing'],
  Git: ['Fundamentals', 'Branching', 'Merging'],
  Testing: ['Fundamentals', 'Unit Testing', 'Integration Testing'],
  Linux: ['Fundamentals', 'Processes', 'Permissions'],
  Docker: ['Fundamentals', 'Images', 'Containers'],
  'Cloud Fundamentals': ['Compute', 'Storage', 'Networking'],
  Statistics: ['Descriptive Statistics', 'Probability', 'Hypothesis Testing'],
  'Machine Learning': ['Fundamentals', 'Regression', 'Classification', 'Evaluation'],
  'Deep Learning': ['Fundamentals', 'Neural Networks', 'Training'],
  'Data Visualization': ['Fundamentals', 'Charts', 'Dashboards'],
  Networking: ['Fundamentals', 'TCP/IP', 'DNS'],
  'Database Fundamentals': ['Schemas', 'Indexing', 'Transactions', 'Modeling'],
  Spring: ['Fundamentals', 'Dependency Injection', 'REST Controllers'],
  'Operating Systems': ['Processes', 'Memory', 'Concurrency'],
  'Computer Networks': ['OSI Model', 'TCP/IP', 'DNS'],
};

/** role name -> skill names (reuse entities, no duplicates) */
export const ROLE_SKILLS: Record<string, string[]> = {
  'Frontend Engineer': ['JavaScript', 'TypeScript', 'React', 'HTML/CSS', 'Web Fundamentals', 'Git', 'Testing'],
  'Backend Engineer': ['Node.js', 'REST APIs', 'SQL', 'Database Fundamentals', 'Git', 'Testing', 'Linux', 'Docker'],
  'Full-Stack Developer': ['JavaScript', 'TypeScript', 'React', 'Node.js', 'REST APIs', 'SQL', 'Web Fundamentals', 'Git'],
  'Java Developer': ['Java', 'OOP', 'Spring', 'SQL', 'REST APIs', 'Git', 'Testing'],
  'Python Developer': ['Python', 'OOP', 'REST APIs', 'SQL', 'Git', 'Testing'],
  'Software Engineer': ['Data Structures', 'Algorithms', 'OOP', 'Database Fundamentals', 'Operating Systems', 'Computer Networks', 'System Design', 'Git'],
  'Data Analyst': ['SQL', 'Python', 'Statistics', 'Data Visualization', 'Database Fundamentals'],
  'Data Scientist': ['Python', 'SQL', 'Statistics', 'Machine Learning', 'Data Visualization'],
  'Machine Learning Engineer': ['Python', 'Machine Learning', 'Deep Learning', 'Statistics', 'SQL', 'Docker'],
  'AI/ML Engineer': ['Python', 'Machine Learning', 'Deep Learning', 'Statistics', 'REST APIs'],
  'DevOps Engineer': ['Linux', 'Docker', 'Git', 'Networking', 'Cloud Fundamentals', 'Testing'],
  'Cloud Engineer': ['Cloud Fundamentals', 'Linux', 'Docker', 'Networking', 'Computer Networks'],
  'QA / Test Engineer': ['Testing', 'Git', 'REST APIs', 'SQL', 'Linux'],
  'Cybersecurity Engineer': ['Networking', 'Linux', 'Computer Networks', 'Operating Systems', 'Web Fundamentals'],
  'Database Engineer / DBA': ['SQL', 'Database Fundamentals', 'Linux', 'Operating Systems'],
};
