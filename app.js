// Application State
let appState = {
  name: 'Guest Student',
  skills: [],
  jobs: []
};

// Preset Profiles Configuration
const PRESET_PROFILES = {
  frontend: {
    name: 'Sarah Jenkins (Frontend Novice)',
    skills: ['HTML', 'CSS', 'JavaScript']
  },
  python: {
    name: 'David Chen (Python Beginner)',
    skills: ['Python', 'SQL', 'Excel']
  },
  fullstack: {
    name: 'Alex Rivera (Fullstack Aspirant)',
    skills: ['JavaScript', 'React', 'Node.js', 'Git']
  }
};

// DOM Element Selectors
const activeCandidateName = document.getElementById('active-candidate-name');
const presetsContainer = document.getElementById('presets-container');
const resumeDropzone = document.getElementById('resume-dropzone');
const resumeFileInput = document.getElementById('resume-file-input');
const resumeTextInput = document.getElementById('resume-text-input');
const btnParseText = document.getElementById('btn-parse-text');
const skillsCloud = document.getElementById('skills-cloud');
const skillsEmptyText = document.getElementById('skills-empty-text');
const skillsCount = document.getElementById('skills-count');
const manualSkillInput = document.getElementById('manual-skill-input');
const btnAddSkill = document.getElementById('btn-add-skill');
const btnSaveProfile = document.getElementById('btn-save-profile');
const jobsSummaryText = document.getElementById('jobs-summary-text');
const jobSearchInput = document.getElementById('job-search-input');
const jobsListContainer = document.getElementById('jobs-list-container');
const scanningOverlay = document.getElementById('scanning-overlay');

// Modal Elements
const roadmapModal = document.getElementById('roadmap-modal');
const modalClose = document.getElementById('modal-close');
const modalJobTitle = document.getElementById('modal-job-title');
const modalJobCompany = document.getElementById('modal-job-company');
const modalJobLocation = document.getElementById('modal-job-location');
const modalJobSalary = document.getElementById('modal-job-salary');
const modalJobType = document.getElementById('modal-job-type');
const modalJobDesc = document.getElementById('modal-job-desc');
const modalScoreMeter = document.getElementById('modal-score-meter');
const modalScoreValue = document.getElementById('modal-score-value');
const modalSkillsMatched = document.getElementById('modal-skills-matched');
const modalSkillsMissing = document.getElementById('modal-skills-missing');
const modalRoadmapTimeline = document.getElementById('modal-roadmap-timeline');
const modalResumeAdvice = document.getElementById('modal-resume-advice');

// Helper: Normalize skill string for matching
const normalizeSkill = (skill) => skill.trim().toLowerCase();

// API: Fetch all jobs from backend
async function fetchJobs() {
  try {
    const res = await fetch('/api/jobs');
    if (!res.ok) throw new Error('Failed to load jobs');
    appState.jobs = await res.json();
    renderJobs();
  } catch (error) {
    console.error('Error loading jobs:', error);
    jobsSummaryText.textContent = 'Error loading vacancies.';
    jobsListContainer.innerHTML = `<div style="text-align: center; color: var(--danger); padding: 20px;">Could not load job list. Please ensure backend is running.</div>`;
  }
}

// API: Fetch profile from backend
async function fetchProfile() {
  try {
    const res = await fetch('/api/profile');
    if (!res.ok) throw new Error('Failed to load profile');
    const profile = await res.json();
    if (profile.name) appState.name = profile.name;
    if (profile.skills) appState.skills = profile.skills;
    
    // Update Header Profile Display
    activeCandidateName.textContent = appState.name;
    
    syncActivePresetBtn();
    renderSkillsCloud();
    renderJobs();
  } catch (error) {
    console.error('Error loading profile:', error);
  }
}

// API: Save profile to backend
async function saveProfile(silent = false) {
  try {
    const res = await fetch('/api/save-profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: appState.name, skills: appState.skills })
    });
    
    if (res.ok && !silent) {
      const originalText = btnSaveProfile.innerHTML;
      btnSaveProfile.innerHTML = '<span>✅</span> Saved Successfully!';
      btnSaveProfile.style.borderColor = 'var(--success)';
      setTimeout(() => {
        btnSaveProfile.innerHTML = originalText;
        btnSaveProfile.style.borderColor = '';
      }, 2000);
    }
  } catch (error) {
    console.error('Error saving profile:', error);
  }
}

// API: Analyze resume content
async function analyzeResume(text, fileName = '') {
  showScanning(true);
  try {
    const res = await fetch('/api/analyze-resume', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, name: fileName ? `${appState.name} (${fileName})` : appState.name })
    });
    
    if (!res.ok) throw new Error('Analysis failed');
    const data = await res.json();
    
    // Add unique extracted skills to our list
    const currentSkills = new Set(appState.skills.map(normalizeSkill));
    let addedCount = 0;
    data.skills.forEach(skill => {
      if (!currentSkills.has(normalizeSkill(skill))) {
        appState.skills.push(skill);
        addedCount++;
      }
    });

    if (fileName) {
      appState.name = `${data.name.split(' (')[0]} (Uploaded: ${fileName})`;
      activeCandidateName.textContent = appState.name;
    }

    renderSkillsCloud();
    renderJobs();
    saveProfile(true);
    syncActivePresetBtn();

    // Visual feedback helper
    const originalText = btnParseText.innerHTML;
    btnParseText.innerHTML = `<span>✅</span> Extracted +${addedCount} Skills!`;
    setTimeout(() => { btnParseText.innerHTML = originalText; }, 2000);

  } catch (error) {
    console.error('Error parsing resume:', error);
    alert('Failed to parse resume text. Please check your connection.');
  } finally {
    showScanning(false);
  }
}

// UI: Render current skill tags list
function renderSkillsCloud() {
  const tags = skillsCloud.querySelectorAll('.skill-tag');
  tags.forEach(t => t.remove());

  if (appState.skills.length === 0) {
    skillsEmptyText.style.display = 'block';
    skillsCount.textContent = '0 skills';
    return;
  }

  skillsEmptyText.style.display = 'none';
  skillsCount.textContent = `${appState.skills.length} skill${appState.skills.length > 1 ? 's' : ''}`;

  appState.skills.forEach(skill => {
    const tag = document.createElement('div');
    tag.className = 'skill-tag';
    tag.innerHTML = `
      ${escapeHtml(skill)}
      <span class="remove-btn" data-skill="${escapeHtml(skill)}">✕</span>
    `;
    skillsCloud.appendChild(tag);
  });

  skillsCloud.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const skillToRemove = e.target.getAttribute('data-skill');
      removeSkill(skillToRemove);
    });
  });
}

// UI: Local live calculation of job matches
function renderJobs() {
  const query = normalizeSkill(jobSearchInput.value);
  const container = jobsListContainer;
  container.innerHTML = '';

  const filteredJobs = appState.jobs.filter(job => {
    if (!query) return true;
    return (
      job.title.toLowerCase().includes(query) ||
      job.company.toLowerCase().includes(query) ||
      job.requiredSkills.some(s => s.toLowerCase().includes(query))
    );
  });

  if (filteredJobs.length === 0) {
    container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 40px 0;">No matching vacancies found.</div>`;
    jobsSummaryText.textContent = '0 matches';
    return;
  }

  jobsSummaryText.textContent = `Showing ${filteredJobs.length} position${filteredJobs.length > 1 ? 's' : ''}`;

  filteredJobs.forEach(job => {
    const userSkillsSet = new Set(appState.skills.map(normalizeSkill));
    const matching = job.requiredSkills.filter(s => userSkillsSet.has(normalizeSkill(s)));
    const matchPct = Math.round((matching.length / job.requiredSkills.length) * 100);

    let scoreClass = 'score-low';
    if (matchPct >= 75) {
      scoreClass = 'score-high';
    } else if (matchPct >= 40) {
      scoreClass = 'score-mid';
    }

    const card = document.createElement('div');
    card.className = 'job-card';
    card.setAttribute('data-job-id', job.id);
    card.innerHTML = `
      <div class="job-info-block">
        <div class="job-title-row">
          <h3>${escapeHtml(job.title)}</h3>
          <span class="job-type-badge">${escapeHtml(job.type)}</span>
        </div>
        <div class="job-company">${escapeHtml(job.company)}</div>
        <div class="job-meta-row">
          <div class="job-meta-item">📍 ${escapeHtml(job.location)}</div>
          <div class="job-meta-item">💵 ${escapeHtml(job.salary)}</div>
        </div>
      </div>
      <div class="match-score-badge">
        <div class="score-circle ${scoreClass}" style="--score-percent: ${matchPct}">
          ${matchPct}%
        </div>
        <span class="score-label">Match</span>
      </div>
    `;

    card.addEventListener('click', () => openRoadmap(job.id));
    container.appendChild(card);
  });
}

// UI: Generate server side Roadmap & Gaps and render Modal
async function openRoadmap(jobId) {
  try {
    const res = await fetch('/api/generate-roadmap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, userSkills: appState.skills })
    });
    
    if (!res.ok) throw new Error('Failed to generate roadmap');
    const data = await res.json();
    const job = appState.jobs.find(j => j.id === jobId);

    modalJobTitle.textContent = job.title;
    modalJobCompany.textContent = job.company;
    modalJobLocation.textContent = `📍 ${job.location}`;
    modalJobSalary.textContent = `💵 ${job.salary}`;
    modalJobType.textContent = job.type;
    modalJobDesc.textContent = job.description;

    modalScoreValue.textContent = `${data.matchScore}%`;
    modalScoreMeter.className = 'modal-score-circle'; 
    let scoreColor = 'var(--primary)';
    if (data.matchScore >= 75) {
      modalScoreMeter.classList.add('score-high');
      scoreColor = 'var(--success)';
    } else if (data.matchScore >= 40) {
      modalScoreMeter.classList.add('score-mid');
      scoreColor = 'var(--warning)';
    } else {
      modalScoreMeter.classList.add('score-low');
      scoreColor = 'var(--danger)';
    }
    modalScoreMeter.style.setProperty('--score-percent', data.matchScore);
    modalScoreMeter.style.setProperty('--score-color', scoreColor);

    modalSkillsMatched.innerHTML = '';
    if (data.matchingSkills.length === 0) {
      modalSkillsMatched.innerHTML = '<span class="empty-state-text">No matches found.</span>';
    } else {
      data.matchingSkills.forEach(skill => {
        const tag = document.createElement('span');
        tag.className = 'skills-comp-tag';
        tag.innerHTML = `✓ ${escapeHtml(skill)}`;
        modalSkillsMatched.appendChild(tag);
      });
    }

    modalSkillsMissing.innerHTML = '';
    if (data.missingSkills.length === 0) {
      modalSkillsMissing.innerHTML = '<span class="empty-state-text">No gaps! You meet all requirements.</span>';
    } else {
      data.missingSkills.forEach(skill => {
        const tag = document.createElement('span');
        tag.className = 'skills-comp-tag';
        tag.innerHTML = `✕ ${escapeHtml(skill)}`;
        modalSkillsMissing.appendChild(tag);
      });
    }

    modalRoadmapTimeline.innerHTML = '';
    data.roadmap.forEach(step => {
      const stepEl = document.createElement('div');
      stepEl.className = 'roadmap-step';
      
      const skillsHTML = step.skills.length > 0 
        ? `<div class="roadmap-step-skills">${step.skills.map(s => `<span class="roadmap-step-skill-tag">${escapeHtml(s)}</span>`).join('')}</div>`
        : '';

      stepEl.innerHTML = `
        <div class="roadmap-marker"></div>
        <div class="roadmap-phase-label">${escapeHtml(step.phase)}</div>
        <div class="roadmap-step-title">${escapeHtml(step.title)}</div>
        ${skillsHTML}
        <div class="roadmap-step-desc">${escapeHtml(step.description)}</div>
      `;
      modalRoadmapTimeline.appendChild(stepEl);
    });

    modalResumeAdvice.innerHTML = '';
    data.resumeImprovement.forEach(advice => {
      const itemEl = document.createElement('div');
      itemEl.className = 'resume-advice-item';
      
      let icon = '💡';
      let title = 'General Tip';
      let classType = 'advice-achievement';

      if (advice.type === 'keyword') {
        icon = '🔑';
        title = 'Keyword Optimization';
        classType = 'advice-keyword';
      } else if (advice.type === 'achievement') {
        icon = '📈';
        title = 'Quantifiable Experience';
        classType = 'advice-achievement';
      } else if (advice.type === 'project') {
        icon = '💻';
        title = 'Targeted Project';
        classType = 'advice-project';
      } else if (advice.type === 'organization') {
        icon = '📊';
        title = 'Resume Structure';
        classType = 'advice-organization';
      }

      itemEl.innerHTML = `
        <div class="advice-icon-wrapper">${icon}</div>
        <div class="advice-text-wrapper ${classType}">
          <h4>${escapeHtml(title)}</h4>
          <p>${escapeHtml(advice.advice)}</p>
        </div>
      `;
      modalResumeAdvice.appendChild(itemEl);
    });

    roadmapModal.classList.add('active');
    document.body.style.overflow = 'hidden'; 
  } catch (error) {
    console.error('Error generating roadmap details:', error);
    alert('Failed to fetch detailed gap analysis.');
  }
}

// State Operations
function addSkill(skillName) {
  const clean = skillName.trim();
  if (!clean) return;
  const currentSkills = new Set(appState.skills.map(normalizeSkill));
  if (!currentSkills.has(normalizeSkill(clean))) {
    let display = clean;
    if (clean === clean.toLowerCase()) {
      display = clean.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
    appState.skills.push(display);
    renderSkillsCloud();
    renderJobs();
    saveProfile(true);
    syncActivePresetBtn();
  }
}

function removeSkill(skillName) {
  appState.skills = appState.skills.filter(s => normalizeSkill(s) !== normalizeSkill(skillName));
  renderSkillsCloud();
  renderJobs();
  saveProfile(true);
  syncActivePresetBtn();
}

function loadPresetProfile(presetKey) {
  const preset = PRESET_PROFILES[presetKey];
  if (!preset) return;
  appState.name = preset.name;
  appState.skills = [...preset.skills];
  activeCandidateName.textContent = appState.name;
  
  presetsContainer.querySelectorAll('.btn-preset').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-profile') === presetKey);
  });

  renderSkillsCloud();
  renderJobs();
  saveProfile(true);
}

function syncActivePresetBtn() {
  let activeKey = null;
  for (const [key, preset] of Object.entries(PRESET_PROFILES)) {
    if (preset.name === appState.name && 
        preset.skills.length === appState.skills.length &&
        preset.skills.every(s => appState.skills.includes(s))) {
      activeKey = key;
      break;
    }
  }
  
  presetsContainer.querySelectorAll('.btn-preset').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-profile') === activeKey);
  });
}

function showScanning(show) {
  if (show) {
    resumeDropzone.classList.add('scanning');
  } else {
    resumeDropzone.classList.remove('scanning');
  }
}

function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function init() {
  presetsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-preset');
    if (!btn) return;
    const profileKey = btn.getAttribute('data-profile');
    loadPresetProfile(profileKey);
  });

  ['dragenter', 'dragover'].forEach(eventName => {
    resumeDropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      resumeDropzone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    resumeDropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      resumeDropzone.classList.remove('dragover');
    }, false);
  });

  resumeDropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type === "text/plain" || file.name.endsWith('.txt')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          analyzeResume(event.target.result, file.name);
        };
        reader.readAsText(file);
      } else {
        alert("For high-fidelity parsing demonstration, please upload a plain text (.txt) file.");
      }
    }
  });

  resumeDropzone.addEventListener('click', () => {
    resumeFileInput.click();
  });

  resumeFileInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      const file = files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        analyzeResume(event.target.result, file.name);
      };
      reader.readAsText(file);
    }
  });

  btnParseText.addEventListener('click', () => {
    const text = resumeTextInput.value.trim();
    if (!text) {
      alert("Please paste some resume or profile text to parse.");
      return;
    }
    analyzeResume(text);
  });

  btnAddSkill.addEventListener('click', () => {
    addSkill(manualSkillInput.value);
    manualSkillInput.value = '';
  });

  manualSkillInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      addSkill(manualSkillInput.value);
      manualSkillInput.value = '';
    }
  });

  jobSearchInput.addEventListener('input', renderJobs);
  btnSaveProfile.addEventListener('click', () => saveProfile(false));

  modalClose.addEventListener('click', () => {
    roadmapModal.classList.remove('active');
    document.body.style.overflow = '';
  });

  roadmapModal.addEventListener('click', (e) => {
    if (e.target === roadmapModal) {
      roadmapModal.classList.remove('active');
      document.body.style.overflow = '';
    }
  });

  fetchJobs();
  fetchProfile();
}

document.addEventListener('DOMContentLoaded', init);