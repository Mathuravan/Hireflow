// Suggestion lists for the profile page. They only drive the dropdowns: the server accepts any text up to
// its length limits, so a role or skill that is not listed here still saves and displays correctly.

export const JOB_ROLES: readonly string[] = [
  'Android Developer', 'AI Engineer', 'Accountant', 'Backend Developer', 'Blockchain Developer', 'Business Analyst',
  'Cloud Engineer', 'Content Writer', 'CTO', 'Customer Success Manager', 'Cybersecurity Analyst', 'Data Analyst',
  'Data Engineer', 'Data Scientist', 'Database Administrator', 'Digital Marketing Specialist', 'DevOps Engineer',
  'Embedded Systems Engineer', 'Engineering Manager', 'Financial Analyst', 'Frontend Developer', 'Full Stack Developer',
  'Game Developer', 'Graphic Designer', 'HR Manager', 'Intern - QA', 'Intern - Software Engineering', 'iOS Developer',
  'IT Support Specialist', 'Junior Software Engineer', 'Machine Learning Engineer', 'Marketing Manager',
  'Mobile App Developer', 'Network Engineer', 'Operations Manager', 'Product Designer', 'Product Manager',
  'Project Manager', 'QA Engineer', 'Recruiter', 'Sales Executive', 'Scrum Master', 'Security Engineer',
  'Senior Software Engineer', 'Site Reliability Engineer', 'Software Architect', 'Software Engineer',
  'Solutions Architect', 'Systems Administrator', 'Talent Acquisition Specialist', 'Technical Support Engineer',
  'Technical Writer', 'Test Automation Engineer', 'UI Designer', 'UI/UX Designer', 'UX Designer',
];

const SKILL_LIST = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C', 'C++', 'C#', 'Go', 'Rust', 'PHP', 'Ruby', 'Kotlin', 'Swift', 'Dart',
  'Scala', 'R', 'SQL', 'HTML', 'CSS', 'Sass', 'Tailwind CSS', 'React', 'Next.js', 'Vue.js', 'Angular', 'Svelte', 'Redux',
  'jQuery', 'Node.js', 'NestJS', 'Express.js', 'Spring Boot', 'Django', 'Flask', 'FastAPI', 'Laravel', 'ASP.NET Core',
  '.NET', 'GraphQL', 'REST APIs', 'gRPC', 'WebSockets', 'PostgreSQL', 'MySQL', 'SQL Server', 'Oracle', 'MongoDB', 'Redis',
  'Elasticsearch', 'SQLite', 'Prisma', 'TypeORM', 'Hibernate', 'Firebase', 'Supabase', 'Docker', 'Kubernetes', 'Terraform',
  'Ansible', 'Jenkins', 'GitHub Actions', 'GitLab CI', 'CI/CD', 'AWS', 'Azure', 'Google Cloud', 'Linux', 'Bash',
  'PowerShell', 'Nginx', 'Git', 'GitHub', 'Jira', 'Agile', 'Scrum', 'Microservices', 'System Design', 'Design Patterns',
  'Unit Testing', 'Jest', 'Cypress', 'Playwright', 'Selenium', 'Postman', 'JUnit', 'Pytest', 'React Native', 'Flutter',
  'Android', 'iOS', 'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'Pandas', 'NumPy', 'scikit-learn',
  'Data Analysis', 'Power BI', 'Tableau', 'Excel', 'Apache Spark', 'Kafka', 'RabbitMQ', 'ETL', 'OAuth', 'JWT',
  'Cybersecurity', 'Penetration Testing', 'Networking', 'Figma', 'Adobe XD', 'UI Design', 'UX Research', 'Wireframing',
  'Communication', 'Teamwork', 'Problem Solving', 'Leadership', 'Time Management',
];

/** Alphabetical, so the list reads top to bottom like a normal skills picker. */
export const SKILLS: readonly string[] = [...SKILL_LIST].sort((a, b) => a.localeCompare(b));
