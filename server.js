const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const DATA_DIR = __dirname;
const PROFILE_FILE = path.join(DATA_DIR, 'profile.json');

// Mock Jobs Database
const JOBS = [
  {
    id: 'frontend-dev',
    title: 'Frontend Engineer',
    company: 'PixelForge Labs',
    location: 'Remote / San Francisco',
    salary: '$85,000 - $110,000',
    type: 'Full-Time',
    description: 'We are looking for a passionate Frontend Developer to build clean, responsive, and high-performance user interfaces. You will collaborate closely with UI/UX designers and backend developers.',
    requiredSkills: ['HTML', 'CSS', 'JavaScript', 'React', 'Tailwind', 'Git', 'DSA']
  },
  {
    id: 'backend-dev',
    title: 'Backend Developer',
    company: 'ApexData Systems',
    location: 'Hybrid / New York',
    salary: '$95,000 - $125,000',
    type: 'Full-Time',
    description: 'Join our infrastructure team to design, build, and maintain scalable APIs and microservices. You will optimize database performance and implement robust security protocols.',
    requiredSkills: ['Node.js', 'Express', 'SQL', 'MongoDB', 'Git', 'Python', 'DSA']
  },
  {
    id: 'fullstack-dev',
    title: 'Full-Stack Developer',
    company: 'SynergySpace Inc.',
    location: 'Remote',
    salary: '$100,000 - $140,000',
    type: 'Full-Time',
    description: 'Looking for a versatile engineer who can bridge the gap between backend architecture and slick front-end interfaces. You will own features from conception to production deployment.',
    requiredSkills: ['JavaScript', 'React', 'Node.js', 'Express', 'SQL', 'MongoDB', 'Git', 'DSA', 'HTML', 'CSS']
  },
  {
    id: 'data-analyst',
    title: 'Data Analyst',
    company: 'InsightMetrics Corp',
    location: 'Office / Austin, TX',
    salary: '$75,000 - $95,000',
    type: 'Full-Time',
    description: 'Translate raw data into actionable insights. You will write complex queries, perform statistical analysis, and build interactive dashboards to guide business decision-making.',
    requiredSkills: ['Python', 'SQL', 'Excel', 'Pandas', 'Git', 'Statistics']
  },
  {
    id: 'devops-eng',
    title: 'DevOps Engineer',
    company: 'CloudStream Infrastructure',
    location: 'Remote / Chicago',
    salary: '$110,000 - $150,000',
    type: 'Full-Time',
    description: 'We are hiring a DevOps Engineer to automate build, deployment, and cloud infrastructure pipelines. You will focus on high availability, reliability, and containerization.',
    requiredSkills: ['Linux', 'Git', 'Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Bash']
  }
];

// All recognizable skills in the parsing dictionary
const SKILL_DICTIONARY = [
  'HTML', 'CSS', 'JavaScript', 'JS', 'React', 'ReactJS', 'Node.js', 'Node', 
  'Express', 'ExpressJS', 'SQL', 'MySQL', 'PostgreSQL', 'MongoDB', 'Git', 
  'GitHub', 'Python', 'DSA', 'Data Structures', 'Algorithms', 'Tailwind', 
  'TailwindCSS', 'Excel', 'Pandas', 'Docker', 'Kubernetes', 'AWS', 'CI/CD', 
  'Bash', 'Linux', 'Java', 'C++', 'C#', 'TypeScript', 'Redux', 'GraphQL'
];

// Map synonyms/aliases to canonical skill names
const SKILL_MAP = {
  'js': 'JavaScript',
  'reactjs': 'React',
  'node': 'Node.js',
  'expressjs': 'Express',
  'mysql': 'SQL',
  'postgresql': 'SQL',
  'github': 'Git',
  'data structures': 'DSA',
  'algorithms': 'DSA',
  'tailwind::css': 'Tailwind',
  'tailwindcss': 'Tailwind'
};

// Helper: parse JSON request body
function getJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

// Helper: send JSON response
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

// Helper: extract skills from text
function extractSkills(text) {
  if (!text) return [];
  const foundSkills = new Set();
  const cleanText = text.toLowerCase().replace(/[^a-z0-9+#.\s]/g, ' '); // keep letters, numbers, +, #, .
  
  SKILL_DICTIONARY.forEach(skill => {
    const skillPattern = skill.toLowerCase()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // escape regex chars
    
    // Exact word matching using word boundaries
    const regex = new RegExp(`\\b${skillPattern}\\b`, 'gi');
    if (regex.test(cleanText)) {
      const canonical = SKILL_MAP[skill.toLowerCase()] || skill;
      foundSkills.add(canonical);
    }
  });
  
  return Array.from(foundSkills);
}

// Static file MIME types
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Handle Static Files
function serveStaticFile(req, res) {
  let filePath = path.join(DATA_DIR, req.url === '/' ? 'index.html' : req.url);
  
  // Prevent directory traversal attacks
  if (!filePath.startsWith(DATA_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Access Denied');
    return;
  }
  
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }
    
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    
    res.writeHead(200, { 'Content-Type': contentType });
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
}

// Request Router
const server = http.createServer(async (req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = parsedUrl.pathname;

  try {
    // API Route: Get Job Listings
    if (pathname === '/api/jobs' && req.method === 'GET') {
      sendJson(res, 200, JOBS);
      return;
    }

    // API Route: Analyze Resume Text
    if (pathname === '/api/analyze-resume' && req.method === 'POST') {
      const { text, name } = await getJsonBody(req);
      const extracted = extractSkills(text);
      
      const response = {
        name: name || 'Applicant Profile',
        skills: extracted,
        skillsCount: extracted.length
      };
      
      sendJson(res, 200, response);
      return;
    }

    // API Route: Get Saved Profile
    if (pathname === '/api/profile' && req.method === 'GET') {
      if (fs.existsSync(PROFILE_FILE)) {
        const profileData = fs.readFileSync(PROFILE_FILE, 'utf8');
        sendJson(res, 200, JSON.parse(profileData));
      } else {
        // Default empty profile
        sendJson(res, 200, { name: '', skills: [], projects: [], education: '' });
      }
      return;
    }

    // API Route: Save Profile
    if (pathname === '/api/save-profile' && req.method === 'POST') {
      const profile = await getJsonBody(req);
      fs.writeFileSync(PROFILE_FILE, JSON.stringify(profile, null, 2), 'utf8');
      sendJson(res, 200, { success: true, profile });
      return;
    }

    // API Route: Calculate Match, Gaps, Roadmap & Resume Tips
    if (pathname === '/api/generate-roadmap' && req.method === 'POST') {
      const { jobId, userSkills = [] } = await getJsonBody(req);
      const job = JOBS.find(j => j.id === jobId);
      
      if (!job) {
        sendJson(res, 404, { error: 'Job not found' });
        return;
      }

      const userSkillsSet = new Set(userSkills.map(s => s.trim().toLowerCase()));
      const matchingSkills = [];
      const missingSkills = [];

      job.requiredSkills.forEach(skill => {
        if (userSkillsSet.has(skill.toLowerCase())) {
          matchingSkills.push(skill);
        } else {
          missingSkills.push(skill);
        }
      });

      const matchScore = Math.round((matchingSkills.length / job.requiredSkills.length) * 100);

      // Generate Learning Roadmap
      const roadmap = [];
      if (missingSkills.length > 0) {
        // Phase 1: Prerequisites / Basic tools missing
        const basicTools = missingSkills.filter(s => ['git', 'linux', 'excel', 'bash'].includes(s.toLowerCase()));
        if (basicTools.length > 0) {
          roadmap.push({
            phase: 'Phase 1: Foundational Toolkit',
            title: 'Core developer environment setups',
            skills: basicTools,
            description: `Get comfortable with tools that facilitate workflows: ${basicTools.join(', ')}. Run exercises or configure pipelines to understand their operations.`
          });
        }

        // Phase 2: Primary Programming Gaps
        const primaryGaps = missingSkills.filter(s => ['javascript', 'python', 'java', 'c++', 'statistics'].includes(s.toLowerCase()));
        if (primaryGaps.length > 0) {
          roadmap.push({
            phase: roadmap.length > 0 ? 'Phase 2: Programming Fundamentals' : 'Phase 1: Programming Fundamentals',
            title: 'Deepen core syntax and logical patterns',
            skills: primaryGaps,
            description: `Focus on clean-code writing in ${primaryGaps.join(', ')}. Complete coding exercises to solidify syntax.`
          });
        }

        // Phase 3: Core Technology / Libraries
        const coreTech = missingSkills.filter(s => ['react', 'node.js', 'express', 'sql', 'mongodb', 'pandas', 'tailwind'].includes(s.toLowerCase()));
        if (coreTech.length > 0) {
          const phaseNum = roadmap.length + 1;
          roadmap.push({
            phase: `Phase ${phaseNum}: Application Tech Stack`,
            title: 'Frameworks and data orchestration',
            skills: coreTech,
            description: `Dive into structural technologies: ${coreTech.join(', ')}. Create simple applications utilizing these frameworks to learn how components communicate.`
          });
        }

        // Phase 4: Production / Infrastructure
        const infraTech = missingSkills.filter(s => ['docker', 'kubernetes', 'aws', 'ci/cd', 'dsa'].includes(s.toLowerCase()));
        if (infraTech.length > 0) {
          const phaseNum = roadmap.length + 1;
          roadmap.push({
            phase: `Phase ${phaseNum}: Advanced Operations & Data Structures`,
            title: 'System scale, deployment, and optimization',
            skills: infraTech,
            description: `Prepare for large-scale application handling and interview vetting: ${infraTech.join(', ')}. Practice algorithm design and bundle systems into container pods.`
          });
        }

        // Phase 5: Final Project
        const phaseNum = roadmap.length + 1;
        roadmap.push({
          phase: `Phase ${phaseNum}: Full Integration Capstone`,
          title: 'Integrate your skills in a practical sandbox project',
          skills: [],
          description: `Assemble all your newly acquired tools into a comprehensive portfolio project (e.g., a SaaS tool, fullstack app, or complete dashboard pipeline) to demonstrate job readiness.`
        });
      } else {
        roadmap.push({
          phase: 'Perfect Match Checklist',
          title: 'Vetting and Preparation',
          skills: [],
          description: 'You meet all current technical requirements for this position! Focus on building an impressive mock-project specifically catering to this industry, review behavioral questions, and practice explaining your portfolio projects.'
        });
      }

      // Generate Resume Improvement Advice
      const resumeImprovement = [];
      if (missingSkills.length > 0) {
        resumeImprovement.push({
          type: 'keyword',
          advice: `Integrate the core keywords: ${missingSkills.slice(0, 3).map(s => `"${s}"`).join(', ')} into your projects or experience sections as you build them.`
        });
      } else {
        resumeImprovement.push({
          type: 'achievement',
          advice: `Highlight numerical achievements showing your impact using ${job.requiredSkills.slice(0, 3).join(', ')} (e.g., "Improved page load speed by 25% using React").`
        });
      }

      if (userSkills.length > 0) {
        resumeImprovement.push({
          type: 'organization',
          advice: 'Clean up your technical skills header! Organize it into sub-categories (Frontend, Backend, Tools) to match the layout formatting of this vacancy.'
        });
      }

      resumeImprovement.push({
        type: 'project',
        advice: `Create or feature a project that clearly shows you using ${job.requiredSkills.includes('React') || job.requiredSkills.includes('Node.js') ? 'React and Node.js working in a client-server architecture' : 'structured data APIs with git versioning'}.`
      });

      const response = {
        jobId,
        matchScore,
        matchingSkills,
        missingSkills,
        roadmap,
        resumeImprovement
      };

      sendJson(res, 200, response);
      return;
    }

    // Default: fallback to serving static files
    serveStaticFile(req, res);

  } catch (error) {
    console.error('Request processing error:', error);
    sendJson(res, 500, { error: 'Internal Server Error', message: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`AI Job Matcher Server is running at http://localhost:${PORT}`);
});