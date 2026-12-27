import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield, Award, BookOpen, Briefcase, GraduationCap, FolderGit2, Sparkles,
  User, Clock, Globe, LogOut, Menu, X, Plus, Pencil, Trash2, Search,
  Download, Upload, ExternalLink, CheckCircle2, Copy, Printer, Eye, EyeOff,
  Lock, ChevronDown, ChevronRight, ArrowRight, ArrowUpRight, TrendingUp,
  Target, Cpu, FileText, Mail, Github, Linkedin, Building2, Star, Play,
  AlertTriangle, Loader2, Smile, Trophy, Rocket, Calendar, Heart, Languages,
  Link2, Camera, Palette, Check, Zap, Cloud, Activity, MapPin, Phone, Filter
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, Radar, Legend
} from 'recharts';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, updateProfile
} from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';

// ============================================================================
// 1. SAFE FIREBASE INITIALIZATION (GRACEFUL FALLBACK IF UNCONFIGURED)
// ============================================================================
let firebaseApp = null;
let auth = null;
let db = null;
const appId = typeof window !== 'undefined' && window.__app_id ? window.__app_id : 'careervault-app';

try {
  const rawConfig = typeof window !== 'undefined' ? window.__firebase_config : null;
  const firebaseConfig = typeof rawConfig === 'string' ? JSON.parse(rawConfig) : rawConfig;
  if (firebaseConfig && firebaseConfig.apiKey) {
    firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
  }
} catch (err) {
  console.warn('Firebase not configured; running in local/demo mode.', err);
}

// ============================================================================
// 2. CONSTANTS, HELPERS & ANALYTICS ENGINE
// ============================================================================
const CHART_COLORS = ['#4F46E5', '#7C3AED', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#64748B'];

const COVER_THEMES = {
  navy: { label: 'Midnight Navy', cls: 'from-[#0B1120] via-slate-900 to-indigo-950' },
  indigo: { label: 'Royal Indigo', cls: 'from-indigo-900 via-violet-900 to-blue-900' },
  ocean: { label: 'Ocean Slate', cls: 'from-slate-900 via-sky-900 to-cyan-900' },
  emerald: { label: 'Emerald Pro', cls: 'from-slate-900 via-emerald-950 to-teal-900' },
  sunset: { label: 'Warm Dusk', cls: 'from-slate-900 via-purple-950 to-rose-950' }
};

const SUBJECT_PRESETS = {
  kids: ['English', 'Mathematics', 'Science / EVS', 'Hindi', 'Social Studies', 'Computer'],
  secondary: ['English', 'Mathematics', 'Science', 'Social Science', 'Hindi / 2nd Lang', 'IT / Computer'],
  higherPCM: ['English', 'Physics', 'Chemistry', 'Mathematics', 'Computer Science'],
  higherPCB: ['English', 'Physics', 'Chemistry', 'Biology', 'Physical Education'],
  higherComm: ['English', 'Accountancy', 'Business Studies', 'Economics', 'Applied Maths'],
  higherArts: ['English', 'History', 'Political Science', 'Geography', 'Psychology']
};

function genId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getGradeFromPercent(pct) {
  const n = Number(pct) || 0;
  if (n >= 91) return { grade: 'A1', label: 'Outstanding', cls: 'bg-emerald-100 text-emerald-800' };
  if (n >= 81) return { grade: 'A2', label: 'Excellent', cls: 'bg-indigo-100 text-indigo-800' };
  if (n >= 71) return { grade: 'B1', label: 'Very Good', cls: 'bg-blue-100 text-blue-800' };
  if (n >= 61) return { grade: 'B2', label: 'Good', cls: 'bg-sky-100 text-sky-800' };
  if (n >= 51) return { grade: 'C1', label: 'Above Average', cls: 'bg-amber-100 text-amber-800' };
  if (n >= 33) return { grade: 'C2', label: 'Pass', cls: 'bg-orange-100 text-orange-800' };
  return { grade: 'D', label: 'Needs Effort', cls: 'bg-red-100 text-red-800' };
}

function computeSubjectsSummary(subjects = []) {
  let obtained = 0;
  let max = 0;
  subjects.forEach((s) => {
    obtained += Number(s.obtained) || 0;
    max += Number(s.max) || 0;
  });
  const percentage = max > 0 ? Number(((obtained / max) * 100).toFixed(2)) : 0;
  return { obtained, max, percentage, gradeInfo: getGradeFromPercent(percentage) };
}

function readFileAsBase64(file, maxMB = 2) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected'));
    if (file.size > maxMB * 1024 * 1024) {
      return reject(new Error(`File must be smaller than ${maxMB} MB`));
    }
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result });
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function downloadBase64File(fileData, fileName) {
  if (!fileData) return;
  const link = document.createElement('a');
  link.href = fileData;
  link.download = fileName || 'document';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Animated Count-Up Hook for KPIs & Readiness Gauge
function useCountUp(target, duration = 700, enabled = true) {
  const [val, setVal] = useState(enabled ? 0 : target);
  useEffect(() => {
    const num = Number(target) || 0;
    if (!enabled) { setVal(num); return; }
    let start = null;
    let rafId;
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(eased * num * 10) / 10);
      if (progress < 1) rafId = requestAnimationFrame(step);
      else setVal(num);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration, enabled]);
  return val;
}

// Compute Profile Completion Checklist
function computeProfileCompletion(vault) {
  const p = vault.profile || {};
  const checks = [
    { label: 'Basic Profile & Bio', done: Boolean(p.fullName && p.headline && p.bio), tab: 'profile' },
    { label: 'Kids / Primary Marks', done: (vault.kidsSchool || []).length > 0, tab: 'kids' },
    { label: 'Secondary (Class 9–10)', done: (vault.secondarySchool || []).length > 0, tab: 'secondary' },
    { label: 'Higher Sec (Class 11–12)', done: (vault.higherSecondary || []).length > 0, tab: 'higher' },
    { label: 'Graduation / College', done: (vault.graduation || []).length > 0, tab: 'graduation' },
    { label: 'Skills Added (3+)', done: (vault.skills || []).length >= 3, tab: 'skills' },
    { label: 'Projects Showcase', done: (vault.projects || []).length > 0, tab: 'projects' },
    { label: 'Certificates / Awards', done: (vault.certificates || []).length > 0 || (vault.achievements || []).length > 0, tab: 'certificates' },
    { label: 'Internships / Jobs', done: (vault.internships || []).length > 0 || (vault.jobs || []).length > 0, tab: 'internships' },
    { label: 'Public Portfolio Configured', done: Boolean(vault.portfolioSettings?.slug), tab: 'portfolio' }
  ];
  const doneCount = checks.filter((c) => c.done).length;
  return { percentage: Math.round((doneCount / checks.length) * 100), checks };
}

// Compute Comprehensive Career Analysis Metrics from Real Vault Data
function computeCareerAnalytics(vault) {
  const academicScores = [];
  (vault.secondarySchool || []).forEach((s) => { if (s.totalPercentage) academicScores.push(parseFloat(s.totalPercentage)); });
  (vault.higherSecondary || []).forEach((h) => { if (h.totalPercentage) academicScores.push(parseFloat(h.totalPercentage)); });
  (vault.graduation || []).forEach((g) => {
    if (g.equivalentPercent) academicScores.push(parseFloat(g.equivalentPercent));
    else if (g.cgpa) academicScores.push(Math.min(100, parseFloat(g.cgpa) * 9.5));
  });
  const avgAcademic = academicScores.length
    ? Math.round(academicScores.reduce((a, b) => a + b, 0) / academicScores.length)
    : ((vault.kidsSchool || []).length > 0 ? 60 : 0);

  const profMap = { Beginner: 40, Intermediate: 68, Advanced: 88, Expert: 100 };
  const skills = vault.skills || [];
  const skillAvg = skills.length
    ? Math.round(skills.reduce((sum, s) => sum + (profMap[s.proficiency] || 65), 0) / skills.length)
    : 0;
  const skillVolumeBoost = Math.min(1, skills.length / 5);
  const skillsScore = Math.round(skillAvg * (0.4 + 0.6 * skillVolumeBoost));

  const projects = vault.projects || [];
  const projectsScore = Math.min(100, projects.length * 35 + (projects.some((p) => p.liveLink || p.githubLink) ? 20 : 0));

  const expScore = Math.min(100, (vault.internships || []).length * 40 + (vault.jobs || []).length * 55);
  const certsAwardsScore = Math.min(100, (vault.certificates || []).length * 25 + (vault.achievements || []).length * 30);

  const completion = computeProfileCompletion(vault);
  const portfolioScore = Math.min(100, Math.round(completion.percentage * 0.85 + (vault.portfolioSettings?.isPublic ? 15 : 0)));

  const radarData = [
    { pillar: 'Academics', score: avgAcademic, tab: 'graduation' },
    { pillar: 'Skills', score: skillsScore, tab: 'skills' },
    { pillar: 'Projects', score: projectsScore, tab: 'projects' },
    { pillar: 'Experience', score: expScore, tab: 'internships' },
    { pillar: 'Certs & Awards', score: certsAwardsScore, tab: 'certificates' },
    { pillar: 'Portfolio', score: portfolioScore, tab: 'portfolio' }
  ];

  const overallScore = Math.round(
    avgAcademic * 0.2 + skillsScore * 0.2 + projectsScore * 0.2 +
    expScore * 0.18 + certsAwardsScore * 0.12 + portfolioScore * 0.1
  );

  const sortedPillars = [...radarData].sort((a, b) => b.score - a.score);
  const topStrength = sortedPillars[0];
  const needsBoost = sortedPillars[sortedPillars.length - 1];

  const yearMap = {};
  const addYear = (dateStr, field) => {
    const match = String(dateStr || '').match(/\d{4}/);
    const yr = match ? match[0] : 'Recent';
    if (!yearMap[yr]) yearMap[yr] = { year: yr, Projects: 0, Certs: 0, Experience: 0, Awards: 0 };
    yearMap[yr][field] += 1;
  };
  (vault.projects || []).forEach((p) => addYear(p.completionDate, 'Projects'));
  (vault.certificates || []).forEach((c) => addYear(c.issueDate, 'Certs'));
  (vault.internships || []).forEach((i) => addYear(i.startDate, 'Experience'));
  (vault.jobs || []).forEach((j) => addYear(j.startDate, 'Experience'));
  (vault.achievements || []).forEach((a) => addYear(a.date, 'Awards'));
  const velocityData = Object.values(yearMap).sort((a, b) => a.year.localeCompare(b.year));

  return { overallScore, avgAcademic, radarData, topStrength, needsBoost, velocityData, completion };
}

// ============================================================================
// 3. EMPTY VAULT & CLEARLY LABELED DEMO DATA
// ============================================================================
function createEmptyVault(email = '', fullName = '') {
  return {
    profile: {
      fullName,
      email,
      headline: '',
      careerStage: 'Undergraduate Student',
      careerGoal: '',
      bio: '',
      location: '',
      phone: '',
      github: '',
      linkedin: '',
      website: '',
      languages: ['English'],
      interests: [],
      openToWork: true,
      coverTheme: 'navy',
      avatar: ''
    },
    kidsSchool: [],
    kidsMemories: [],
    secondarySchool: [],
    higherSecondary: [],
    graduation: [],
    skills: [],
    projects: [],
    internships: [],
    jobs: [],
    certificates: [],
    achievements: [],
    customTimeline: [],
    portfolioSettings: {
      isPublic: true,
      slug: fullName ? fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'my-careervault',
      theme: 'light',
      showKids: false,
      showSecondary: true,
      showHigher: true,
      showGraduation: true,
      showSkills: true,
      showProjects: true,
      showInternships: true,
      showJobs: true,
      showCertificates: true,
      showAchievements: true
    },
    activities: []
  };
}

const DEMO_VAULT_DATA = {
  profile: {
    fullName: 'Aarav Sharma',
    email: 'aarav.sharma@demo.careervault.app',
    headline: 'Full-Stack Software Engineer & Final-Year B.Tech CS Student',
    careerStage: 'Undergraduate Student',
    careerGoal: 'Senior Full-Stack & AI Product Engineer',
    bio: 'Passionate builder focused on scalable SaaS web platforms, clean UI/UX design systems, and practical AI integrations. Documenting my verified journey from primary school classrooms to production software engineering.',
    location: 'Bengaluru, India',
    phone: '+91 98765 43210',
    github: 'https://github.com/aarav-demo',
    linkedin: 'https://linkedin.com/in/aarav-demo',
    website: 'https://aaravsharma.dev',
    languages: ['English', 'Hindi'],
    interests: ['System Design', 'Hackathons', 'Open Source', 'Chess'],
    openToWork: true,
    coverTheme: 'indigo',
    avatar: ''
  },
  kidsSchool: [
    {
      id: 'kids_1',
      schoolName: 'Sunrise Public Academy',
      classLevel: 'Class 5',
      board: 'CBSE',
      academicYear: '2017–2018',
      subjects: [
        { name: 'English', obtained: 91, max: 100 },
        { name: 'Mathematics', obtained: 96, max: 100 },
        { name: 'Science / EVS', obtained: 93, max: 100 },
        { name: 'Hindi', obtained: 88, max: 100 },
        { name: 'Computer', obtained: 98, max: 100 }
      ],
      totalPercentage: 93.2,
      remarks: 'Curious learner with outstanding aptitude in Mathematics and Computers!',
      starBadge: 'Star Coder of the Year',
      fileName: '',
      fileData: ''
    },
    {
      id: 'kids_2',
      schoolName: 'Sunrise Public Academy',
      classLevel: 'Class 8',
      board: 'CBSE',
      academicYear: '2020–2021',
      subjects: [
        { name: 'English', obtained: 90, max: 100 },
        { name: 'Mathematics', obtained: 95, max: 100 },
        { name: 'Science', obtained: 94, max: 100 },
        { name: 'Social Studies', obtained: 87, max: 100 },
        { name: 'Computer', obtained: 99, max: 100 }
      ],
      totalPercentage: 93.0,
      remarks: 'Won 1st place in Inter-School Science & Robotics Fair.',
      starBadge: 'Junior Science Wizard',
      fileName: '',
      fileData: ''
    }
  ],
  kidsMemories: [
    { id: 'mem_1', title: '1st Prize — School Robotics Exhibition', year: '2020', emoji: '🤖', note: 'Built an obstacle-avoiding mini rover with Arduino.' },
    { id: 'mem_2', title: 'Spell Bee School Champion', year: '2018', emoji: '🐝', note: 'Cleared 8 rounds without a single mistake in Class 5.' }
  ],
  secondarySchool: [
    {
      id: 'sec_1',
      schoolName: 'Delhi Public School',
      classLevel: 'Class 10 (Board)',
      board: 'CBSE',
      academicYear: '2022–2023',
      result: 'Passed with Distinction',
      subjects: [
        { name: 'English', obtained: 94, max: 100 },
        { name: 'Mathematics', obtained: 98, max: 100 },
        { name: 'Science', obtained: 95, max: 100 },
        { name: 'Social Science', obtained: 92, max: 100 },
        { name: 'IT / Computer', obtained: 99, max: 100 }
      ],
      totalPercentage: 95.6,
      fileName: '',
      fileData: ''
    }
  ],
  higherSecondary: [
    {
      id: 'hs_1',
      schoolName: 'Delhi Public School',
      classLevel: 'Class 12 (Board)',
      stream: 'Science (PCM + CS)',
      board: 'CBSE',
      academicYear: '2024–2025',
      result: 'Passed with Distinction',
      subjects: [
        { name: 'English', obtained: 93, max: 100 },
        { name: 'Physics', obtained: 92, max: 100 },
        { name: 'Chemistry', obtained: 91, max: 100 },
        { name: 'Mathematics', obtained: 97, max: 100 },
        { name: 'Computer Science', obtained: 99, max: 100 }
      ],
      totalPercentage: 94.4,
      fileName: '',
      fileData: ''
    }
  ],
  graduation: [
    {
      id: 'grad_1',
      collegeName: 'National Institute of Technology',
      degree: 'B.Tech',
      branch: 'Computer Science & Engineering',
      academicYear: '2025–2029',
      cgpa: '9.18',
      equivalentPercent: '87.2',
      semesters: [
        { id: 's1', sem: 'Semester 1', sgpa: '8.9', credits: '22', year: '2025' },
        { id: 's2', sem: 'Semester 2', sgpa: '9.1', credits: '22', year: '2026' },
        { id: 's3', sem: 'Semester 3', sgpa: '9.35', credits: '24', year: '2026' },
        { id: 's4', sem: 'Semester 4', sgpa: '9.4', credits: '24', year: '2026' }
      ],
      fileName: '',
      fileData: ''
    }
  ],
  skills: [
    { id: 'sk_1', name: 'React.js & Next.js', category: 'Frontend', proficiency: 'Expert' },
    { id: 'sk_2', name: 'Tailwind CSS', category: 'Frontend', proficiency: 'Expert' },
    { id: 'sk_3', name: 'Node.js & Express', category: 'Backend', proficiency: 'Advanced' },
    { id: 'sk_4', name: 'PostgreSQL & Supabase', category: 'Backend', proficiency: 'Advanced' },
    { id: 'sk_5', name: 'Python & FastAPI', category: 'Data & AI', proficiency: 'Advanced' },
    { id: 'sk_6', name: 'Docker & Cloud CI/CD', category: 'Cloud & DevOps', proficiency: 'Intermediate' },
    { id: 'sk_7', name: 'UI/UX & Product Thinking', category: 'Soft Skills', proficiency: 'Advanced' }
  ],
  projects: [
    {
      id: 'proj_1',
      title: 'CareerVault — Unified Academic & Career SaaS',
      description: 'Full-stack career record management platform featuring visual report cards, 6-axis Recharts analytics, shareable privacy-controlled digital portfolio, and AI Career Studio.',
      technologies: 'React, Tailwind CSS, Recharts, Firebase, Gemini AI',
      githubLink: 'https://github.com/aarav-demo/careervault',
      liveLink: 'https://careervault-demo.app',
      completionDate: '2026-11'
    },
    {
      id: 'proj_2',
      title: 'PulseMetrics Real-Time FinTech Analytics',
      description: 'Built an automated expense and cashflow anomaly detector serving 450+ student club treasurers with interactive charts and CSV exports.',
      technologies: 'Next.js, PostgreSQL, TypeScript, Tailwind CSS',
      githubLink: 'https://github.com/aarav-demo/pulsemetrics',
      liveLink: 'https://pulsemetrics-demo.app',
      completionDate: '2026-06'
    }
  ],
  internships: [
    {
      id: 'int_1',
      company: 'CloudScale Systems',
      designation: 'Full-Stack Engineering Intern',
      type: 'Summer Internship (Remote)',
      startDate: '2026-05',
      endDate: '2026-08',
      responsibilities: 'Engineered reusable React dashboard modules, optimized PostgreSQL query latency by 34%, and collaborated with designers on dark-mode SaaS components.',
      skillsGained: 'React, PostgreSQL, REST APIs, Agile',
      fileName: '',
      fileData: ''
    }
  ],
  jobs: [
    {
      id: 'job_1',
      company: 'CampusTech Labs',
      designation: 'Part-Time Frontend Product Developer',
      type: 'Part-Time',
      startDate: '2026-09',
      endDate: 'Present',
      responsibilities: 'Leading frontend architecture for the university placement portal used by 1,200+ students and 40+ recruiters.',
      skillsGained: 'Design Systems, TypeScript, Performance Tuning',
      fileName: '',
      fileData: ''
    }
  ],
  certificates: [
    {
      id: 'cert_1',
      name: 'AWS Certified Cloud Practitioner',
      organization: 'Amazon Web Services',
      issueDate: '2026-07',
      verificationLink: 'https://aws.amazon.com/verification',
      fileName: '',
      fileData: ''
    },
    {
      id: 'cert_2',
      name: 'Meta Front-End Developer Professional Certificate',
      organization: 'Meta / Coursera',
      issueDate: '2025-12',
      verificationLink: 'https://coursera.org/verify',
      fileName: '',
      fileData: ''
    }
  ],
  achievements: [
    {
      id: 'ach_1',
      title: 'Winner — National Student SaaS Hackathon 2026',
      issuer: 'TechSpark India',
      date: '2026-10',
      category: 'Hackathon',
      description: 'Ranked 1st out of 240+ college teams for building an end-to-end verified student portfolio platform.'
    },
    {
      id: 'ach_2',
      title: 'Dean’s Merit List (Top 5% of Batch)',
      issuer: 'NIT Computer Science Dept.',
      date: '2026-04',
      category: 'Academic',
      description: 'Recognized for maintaining a CGPA above 9.0 across consecutive semesters.'
    }
  ],
  customTimeline: [
    { id: 'tl_1', date: '2025-08', stage: 'College', title: 'Joined B.Tech Computer Science', subtitle: 'Started university journey & joined Coding Club' }
  ],
  portfolioSettings: {
    isPublic: true,
    slug: 'aarav-sharma',
    theme: 'light',
    showKids: true,
    showSecondary: true,
    showHigher: true,
    showGraduation: true,
    showSkills: true,
    showProjects: true,
    showInternships: true,
    showJobs: true,
    showCertificates: true,
    showAchievements: true
  },
  activities: [
    { id: 'a1', text: 'Loaded Demo Workspace with Sample Career Data', timestamp: new Date().toISOString() },
    { id: 'a2', text: 'Added Winner — National Student SaaS Hackathon 2026', timestamp: new Date(Date.now() - 3600000).toISOString() },
    { id: 'a3', text: 'Updated Semester 4 SGPA (9.4)', timestamp: new Date(Date.now() - 86400000).toISOString() }
  ]
};

// ============================================================================
// 4. SHARED UI PRIMITIVES (BRAND LOGO, TOASTS, MODALS, EMPTY STATES)
// ============================================================================
function BrandLogo({ dark = false, compact = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 flex items-center justify-center shadow-md shadow-indigo-600/25 shrink-0">
        <Shield className="w-5 h-5 text-white" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className={`text-lg font-extrabold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
            Career<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-violet-400">Vault</span>
          </span>
          <p className={`text-[10px] font-medium tracking-wide ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            Your Journey. Your Proof.
          </p>
        </div>
      )}
    </div>
  );
}

function ToastContainer({ toasts, onDismiss }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-3 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
            t.type === 'error'
              ? 'bg-red-950 text-red-100 border-red-800'
              : t.type === 'info'
              ? 'bg-slate-900 text-slate-100 border-slate-700'
              : 'bg-emerald-950 text-emerald-100 border-emerald-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {t.type === 'error' ? <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {t.message}
          </span>
          <button onClick={() => onDismiss(t.id)} className="opacity-70 hover:opacity-100"><X className="w-4 h-4" /></button>
        </div>
      ))}
    </div>
  );
}

function ConfirmModal({ open, title, message, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        <p className="text-sm text-slate-600 mt-2">{message}</p>
        <div className="flex justify-end gap-2.5 mt-6">
          <button onClick={onCancel} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200">Cancel</button>
          <button onClick={onConfirm} className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700">Confirm</button>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, description, actionLabel, onAction, warm = false }) {
  return (
    <div className={`rounded-2xl border-2 border-dashed p-10 text-center flex flex-col items-center justify-center ${
      warm ? 'bg-amber-50/50 border-amber-200' : 'bg-white border-slate-200'
    }`}>
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 ${
        warm ? 'bg-amber-100 text-amber-600' : 'bg-indigo-50 text-indigo-600'
      }`}>
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="text-sm text-slate-500 mt-1 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className={`mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm ${
            warm ? 'bg-gradient-to-r from-amber-500 to-orange-500' : 'bg-gradient-to-r from-indigo-600 to-violet-600'
          }`}
        >
          <Plus className="w-4 h-4" /> {actionLabel}
        </button>
      )}
    </div>
  );
}

// ============================================================================
// 5. LANDING PAGE
// ============================================================================
function LandingPage({ onNavigateAuth, onEnterDemo }) {
  const [mobileMenu, setMobileMenu] = useState(false);

  const journeyStrip = [
    { label: 'Kids (1–8)', icon: Smile, color: 'from-amber-400 to-orange-500' },
    { label: 'Class 10th', icon: BookOpen, color: 'from-sky-500 to-blue-600' },
    { label: 'Class 12th', icon: GraduationCap, color: 'from-indigo-500 to-violet-600' },
    { label: 'Graduation', icon: Award, color: 'from-violet-600 to-purple-600' },
    { label: 'Projects', icon: FolderGit2, color: 'from-blue-600 to-cyan-600' },
    { label: 'Internships', icon: Rocket, color: 'from-emerald-500 to-teal-600' },
    { label: 'Jobs & Career', icon: Briefcase, color: 'from-slate-700 to-slate-900' }
  ];

  const features = [
    { icon: Smile, title: 'Dual-Stage Experience', desc: 'Warm, cheerful Kids & Primary Zone (Class 1–8) that transitions smoothly into a crisp Executive Pro Mode from Class 11–12 onwards.' },
    { icon: BookOpen, title: 'Visual Report Cards', desc: 'Subject-wise marks with one-click presets, automatic percentage & grade calculation, charts, and report card PDF/image storage.' },
    { icon: Activity, title: 'Career Analytics Command Center', desc: 'Live Career Readiness Gauge, 6-Axis Strength Radar, Academic Trajectory Curve, Skills Mastery, and Growth Velocity graphs.' },
    { icon: Globe, title: 'Privacy-Controlled Portfolio', desc: 'Generate a clean, recruiter-ready public profile link with per-section public/private toggles and PDF print support.' },
    { icon: Sparkles, title: 'Zero-Hallucination AI Studio', desc: '6 AI career tools that analyze your actual saved records without ever inventing marks, certificates, or work history.' },
    { icon: Lock, title: 'Private Vault & Backup', desc: 'Isolated user storage with cloud sync plus instant JSON export/import backup so you always own your career proof.' }
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <header className="sticky top-0 z-40 bg-[#0B1120]/95 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <BrandLogo dark />
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#journey" className="hover:text-white transition">Full Journey</a>
            <a href="#features" className="hover:text-white transition">Features</a>
            <a href="#how-it-works" className="hover:text-white transition">How It Works</a>
          </nav>
          <div className="hidden md:flex items-center gap-3">
            <button onClick={() => onNavigateAuth('login')} className="px-4 py-2 text-sm font-semibold text-slate-200 hover:text-white">Log In</button>
            <button onClick={() => onNavigateAuth('signup')} className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-md">Get Started Free</button>
          </div>
          <button onClick={() => setMobileMenu(!mobileMenu)} className="md:hidden p-2 text-slate-300">
            {mobileMenu ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
        {mobileMenu && (
          <div className="md:hidden bg-[#0F172A] border-t border-slate-800 px-4 py-4 space-y-2">
            <button onClick={() => onNavigateAuth('login')} className="w-full py-2.5 rounded-xl border border-slate-700 text-sm font-semibold text-white">Log In</button>
            <button onClick={() => onNavigateAuth('signup')} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-sm font-semibold text-white">Get Started Free</button>
          </div>
        )}
      </header>

      <section className="relative bg-[#0B1120] text-white overflow-hidden">
        <div className="cv-orb-1 absolute -top-24 -right-20 w-96 h-96 rounded-full bg-indigo-600/25 blur-3xl pointer-events-none" />
        <div className="cv-orb-2 absolute -bottom-24 -left-20 w-96 h-96 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-24 relative text-center">
          <div className="cv-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-400/30 text-indigo-300 text-xs font-semibold mb-6">
            <Sparkles className="w-3.5 h-3.5" /> From Primary School Report Cards to Executive Careers
          </div>
          <h1 className="cv-fade-up cv-delay-1 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight max-w-4xl mx-auto">
            Your Complete Journey.{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-violet-400 to-blue-400">
              Your Career. Your Proof.
            </span>
          </h1>
          <p className="cv-fade-up cv-delay-2 mt-6 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            One unified digital vault for your Kids & Primary marks, 10th & 12th Board results, College Semesters, Skills, Projects, Internships, Jobs, Certificates, Career Analytics, and AI Studio.
          </p>
          <div className="cv-fade-up cv-delay-3 mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button onClick={() => onNavigateAuth('signup')} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 hover:opacity-95 shadow-lg shadow-indigo-600/30">
              Get Started Free <ArrowRight className="w-4 h-4" />
            </button>
            <button onClick={onEnterDemo} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm font-semibold text-white bg-slate-800/90 hover:bg-slate-800 border border-slate-700">
              <Play className="w-4 h-4 text-amber-400" /> Try Demo Workspace (Sample Data)
            </button>
          </div>

          <div className="cv-fade-up cv-delay-3 mt-14 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto text-left">
            <div className="cv-float-1 bg-slate-900/75 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-indigo-300 uppercase">Career Readiness</span>
                <Activity className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-extrabold text-white">92<span className="text-sm text-indigo-400">/100</span></p>
              <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                <div className="h-full w-[92%] bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full" />
              </div>
              <p className="text-[11px] text-slate-400 mt-2">6-Axis Radar & Academic Trajectory</p>
            </div>
            <div className="cv-float-2 bg-slate-900/75 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-violet-300 uppercase">Verified Vault</span>
                <Shield className="w-4 h-4 text-violet-400" />
              </div>
              <p className="text-2xl font-extrabold text-white">14 <span className="text-sm font-semibold text-slate-400">Modules</span></p>
              <p className="text-[11px] text-slate-400 mt-2">Class 1–8 Kids Zone → 10th/12th → College → Jobs</p>
            </div>
            <div className="cv-float-1 bg-slate-900/75 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-sky-300 uppercase">AI Career Studio</span>
                <Sparkles className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-extrabold text-white">6 <span className="text-sm font-semibold text-slate-400">AI Tools</span></p>
              <p className="text-[11px] text-slate-400 mt-2">Zero-hallucination Resume & Skill Gap Roadmap</p>
            </div>
          </div>

          <div id="journey" className="mt-14 pt-8 border-t border-slate-800/80">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-300 mb-5">Every Stage of Life, Organized Beautifully</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {journeyStrip.map((step, i) => (
                <div key={step.label} className="bg-slate-900/70 border border-slate-800 rounded-2xl p-3.5 flex flex-col items-center gap-2">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${step.color} flex items-center justify-center shadow-md`}>
                    <step.icon className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-xs font-bold text-slate-200">{step.label}</span>
                  <span className="text-[10px] text-slate-500">Stage {i + 1}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Built Like a Startup Product</span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-2">Everything Scattered, Now Verified in One Vault</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="cv-card-lift bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <f.icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{f.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-20 bg-white border-t border-slate-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-extrabold text-slate-900">How CareerVault Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10 text-left">
            {[
              { step: '01', title: 'Store Every Milestone', desc: 'Add school subject marks, college semesters, projects, internships, jobs, and certificates with proof attachments.' },
              { step: '02', title: 'Analyze Your Growth', desc: 'View your live Career Readiness score, 6-axis radar chart, academic trajectory, and AI skill gap insights.' },
              { step: '03', title: 'Share Your Proof', desc: 'Toggle section privacy and share your professional Digital Portfolio link or export a clean PDF resume.' }
            ].map((item) => (
              <div key={item.step} className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80">
                <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">STEP {item.step}</span>
                <h3 className="text-lg font-bold text-slate-900 mt-4">{item.title}</h3>
                <p className="text-sm text-slate-600 mt-2">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-[#0B1120] text-slate-400 py-10 border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo dark />
          <p className="text-xs">CareerVault — Your Complete Journey. Your Career. Your Proof.</p>
        </div>
      </footer>
    </div>
  );
}

// ============================================================================
// 6. AUTHENTICATION PAGE (SIGN UP, LOGIN, FORGOT PASSWORD + DEMO ACCESS)
// ============================================================================
function AuthPage({ initialMode, onBackLanding, onEnterDemo, onLocalAuthSuccess, addToast }) {
  const [mode, setMode] = useState(initialMode || 'login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return addToast('Please enter your email address.', 'error');
    if (mode !== 'forgot' && password.length < 6) return addToast('Password must be at least 6 characters.', 'error');

    setLoading(true);
    try {
      if (auth) {
        if (mode === 'signup') {
          const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
          if (fullName.trim()) await updateProfile(cred.user, { displayName: fullName.trim() });
          addToast('Account created! Welcome to CareerVault.', 'success');
        } else if (mode === 'login') {
          await signInWithEmailAndPassword(auth, email.trim(), password);
          addToast('Signed in successfully!', 'success');
        } else {
          await sendPasswordResetEmail(auth, email.trim());
          addToast('Password reset link sent to your email.', 'success');
          setMode('login');
        }
      } else {
        // Local browser storage authentication fallback when Firebase keys are not injected
        const usersKey = 'careervault_local_users_v1';
        const storedUsers = JSON.parse(localStorage.getItem(usersKey) || '{}');
        const normalized = email.trim().toLowerCase();

        if (mode === 'forgot') {
          addToast('Local workspace mode: Please sign in or create a new local profile.', 'info');
          setMode('login');
        } else if (mode === 'signup') {
          if (storedUsers[normalized]) {
            addToast('An account with this email already exists. Please log in.', 'error');
          } else {
            const localUser = { uid: `local_${btoa(normalized).slice(0, 12)}`, email: normalized, displayName: fullName.trim() || normalized.split('@')[0], password };
            storedUsers[normalized] = localUser;
            localStorage.setItem(usersKey, JSON.stringify(storedUsers));
            onLocalAuthSuccess(localUser, true);
            addToast('Workspace created and saved locally!', 'success');
          }
        } else {
          const existing = storedUsers[normalized];
          if (!existing || existing.password !== password) {
            addToast('Invalid email or password. Try signing up or using Demo Workspace.', 'error');
          } else {
            onLocalAuthSuccess(existing, false);
            addToast('Welcome back to CareerVault!', 'success');
          }
        }
      }
    } catch (err) {
      addToast(err.message || 'Authentication failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] flex flex-col justify-center items-center p-4 relative overflow-hidden">
      <div className="cv-orb-1 absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-600/20 blur-3xl pointer-events-none" />
      <div className="cv-orb-2 absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="flex items-center justify-between mb-6">
          <button onClick={onBackLanding} className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1">
            ← Back to Home
          </button>
          <BrandLogo dark />
        </div>

        <div className="bg-white rounded-2xl p-7 shadow-2xl border border-slate-200">
          <h2 className="text-2xl font-extrabold text-slate-900">
            {mode === 'signup' ? 'Create Your CareerVault' : mode === 'forgot' ? 'Reset Password' : 'Welcome Back'}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {mode === 'signup' ? 'Start documenting your verified academic & career journey.' : mode === 'forgot' ? 'Enter your email to receive a reset link.' : 'Sign in to access your private career dashboard.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Aarav Sharma" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
            </div>
            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Password</label>
                  {mode === 'login' && (
                    <button type="button" onClick={() => setMode('forgot')} className="text-[11px] font-semibold text-indigo-600 hover:underline">Forgot password?</button>
                  )}
                </div>
                <div className="relative">
                  <input type={showPass ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none pr-10" />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button disabled={loading} type="submit" className="w-full py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-md flex items-center justify-center gap-2">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'signup' ? 'Create Account' : mode === 'forgot' ? 'Send Reset Link' : 'Sign In'}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-slate-100 space-y-3">
            <button onClick={onEnterDemo} className="w-full py-2.5 rounded-xl text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center justify-center gap-1.5">
              <Play className="w-3.5 h-3.5" /> Explore Demo Workspace (Sample Data)
            </button>
            <p className="text-center text-xs text-slate-500">
              {mode === 'login' ? (
                <>New to CareerVault? <button onClick={() => setMode('signup')} className="font-bold text-indigo-600 hover:underline">Sign Up</button></>
              ) : (
                <>Already have an account? <button onClick={() => setMode('login')} className="font-bold text-indigo-600 hover:underline">Log In</button></>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. MAIN DASHBOARD VIEW (FULL CAREER ANALYSIS + GRAPHS + MOTION)
// ============================================================================
function DashboardView({ vault, onNavigate, motionEnabled }) {
  const [skillChartMode, setSkillChartMode] = useState('mastery');
  const analytics = useMemo(() => computeCareerAnalytics(vault), [vault]);
  const { overallScore, avgAcademic, radarData, topStrength, needsBoost, velocityData, completion } = analytics;

  const animatedScore = useCountUp(overallScore, 900, motionEnabled);
  const animatedCompletion = useCountUp(completion.percentage, 800, motionEnabled);
  const animatedProjectsSkills = useCountUp(vault.projects.length + vault.skills.length, 700, motionEnabled);
  const animatedCertsAwards = useCountUp(vault.certificates.length + vault.achievements.length, 700, motionEnabled);
  const animatedExp = useCountUp(vault.internships.length + vault.jobs.length, 700, motionEnabled);

  const roadmapStages = [
    { id: 'kids', label: 'Kids (1–8)', count: vault.kidsSchool.length, icon: Smile, warm: true },
    { id: 'secondary', label: 'Secondary (9–10)', count: vault.secondarySchool.length, icon: BookOpen },
    { id: 'higher', label: 'Higher Sec (11–12)', count: vault.higherSecondary.length, icon: GraduationCap },
    { id: 'graduation', label: 'Graduation', count: vault.graduation.length, icon: Award },
    { id: 'projects', label: 'Projects', count: vault.projects.length, icon: FolderGit2 },
    { id: 'internships', label: 'Internships', count: vault.internships.length, icon: Rocket },
    { id: 'jobs', label: 'Jobs', count: vault.jobs.length, icon: Briefcase }
  ];

  const academicProgression = useMemo(() => {
    const pts = [];
    vault.kidsSchool.slice().reverse().forEach((k) => {
      if (k.totalPercentage) pts.push({ stage: k.classLevel, score: parseFloat(k.totalPercentage), detail: `${k.totalPercentage}% (${k.schoolName})` });
    });
    vault.secondarySchool.forEach((s) => {
      if (s.totalPercentage) pts.push({ stage: s.classLevel.replace(' (Board)', ''), score: parseFloat(s.totalPercentage), detail: `${s.totalPercentage}% • ${s.board}` });
    });
    vault.higherSecondary.forEach((h) => {
      if (h.totalPercentage) pts.push({ stage: h.classLevel.replace(' (Board)', ''), score: parseFloat(h.totalPercentage), detail: `${h.totalPercentage}% • ${h.stream || h.board}` });
    });
    vault.graduation.forEach((g) => {
      if (g.semesters && g.semesters.length > 0) {
        g.semesters.forEach((sem) => {
          const sgpa = parseFloat(sem.sgpa);
          if (!isNaN(sgpa)) {
            pts.push({ stage: sem.sem.replace('Semester ', 'Sem '), score: Math.min(100, Math.round(sgpa * 9.5 * 10) / 10), detail: `SGPA ${sgpa} (~${(sgpa * 9.5).toFixed(1)}%)` });
          }
        });
      } else if (g.cgpa) {
        const cgpa = parseFloat(g.cgpa);
        pts.push({ stage: g.degree, score: Math.min(100, Math.round(cgpa * 9.5 * 10) / 10), detail: `CGPA ${cgpa}` });
      }
    });
    return pts;
  }, [vault]);

  const topSkillsData = useMemo(() => {
    const profMap = { Beginner: 30, Intermediate: 60, Advanced: 85, Expert: 98 };
    return vault.skills
      .map((s) => ({ name: s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name, mastery: profMap[s.proficiency] || 60, level: s.proficiency }))
      .sort((a, b) => b.mastery - a.mastery)
      .slice(0, 6);
  }, [vault.skills]);

  const skillsByCat = useMemo(() => {
    const map = {};
    vault.skills.forEach((s) => { map[s.category] = (map[s.category] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [vault.skills]);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, animatedScore) / 100) * circumference;

  const kpis = [
    { label: 'Profile Completion', value: `${Math.round(animatedCompletion)}%`, sub: `${completion.checks.filter((c) => c.done).length}/${completion.checks.length} milestones`, icon: User, color: 'bg-indigo-50 text-indigo-600', tab: 'profile' },
    { label: 'Academic Average', value: avgAcademic ? `${avgAcademic}%` : '—', sub: `${vault.graduation.length ? `CGPA ${vault.graduation[0].cgpa || '—'}` : 'School & College'}`, icon: GraduationCap, color: 'bg-blue-50 text-blue-600', tab: 'graduation' },
    { label: 'Projects & Skills', value: Math.round(animatedProjectsSkills), sub: `${vault.projects.length} projects • ${vault.skills.length} skills`, icon: FolderGit2, color: 'bg-violet-50 text-violet-600', tab: 'projects' },
    { label: 'Certs & Awards', value: Math.round(animatedCertsAwards), sub: `${vault.certificates.length} certs • ${vault.achievements.length} awards`, icon: Award, color: 'bg-amber-50 text-amber-600', tab: 'certificates' },
    { label: 'Internships & Jobs', value: Math.round(animatedExp), sub: `${vault.internships.length} intern • ${vault.jobs.length} jobs`, icon: Briefcase, color: 'bg-emerald-50 text-emerald-600', tab: 'internships' }
  ];

  return (
    <div className="space-y-6">
      <div className="cv-fade-up bg-[#0B1120] text-white rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative overflow-hidden border border-slate-800/80 shadow-lg">
        <div className="cv-orb-1 absolute -right-12 -top-12 w-72 h-72 bg-indigo-600/25 rounded-full blur-3xl pointer-events-none" />
        <div className="cv-orb-2 absolute left-1/3 -bottom-16 w-64 h-64 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              {vault.profile.careerStage || 'CareerVault Member'}
            </span>
            {vault.profile.careerGoal && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-violet-500/20 text-violet-300 border border-violet-400/30 flex items-center gap-1">
                <Target className="w-3 h-3" /> Goal: {vault.profile.careerGoal}
              </span>
            )}
            {vault.profile.openToWork && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                Open to Work
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Career Analytics Command Center</h1>
          <p className="text-sm text-slate-300 mt-1.5">
            Welcome back, <span className="text-white font-semibold">{vault.profile.fullName || 'Achiever'}</span>. Here is your live, data-backed analysis across academics, skills, projects, and career proof.
          </p>
          <div className="flex flex-wrap gap-2.5 mt-4">
            <button onClick={() => onNavigate('ai')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-md">
              <Sparkles className="w-3.5 h-3.5" /> Run Deep AI Career Analysis
            </button>
            <button onClick={() => onNavigate('portfolio')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-200 bg-slate-800/90 hover:bg-slate-800 border border-slate-700">
              <Globe className="w-3.5 h-3.5" /> Share Portfolio
            </button>
          </div>
        </div>

        <div className="relative z-10 bg-slate-900/80 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 flex items-center gap-4 min-w-[260px]">
          <div className="relative w-24 h-24 shrink-0">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
              <defs>
                <linearGradient id="readinessGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6366F1" />
                  <stop offset="50%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#3B82F6" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r={radius} stroke="#1E293B" strokeWidth="9" fill="none" />
              <circle
                cx="50" cy="50" r={radius}
                stroke="url(#readinessGrad)" strokeWidth="9" fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: motionEnabled ? 'stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1)' : 'none' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-extrabold text-white">{Math.round(animatedScore)}%</span>
              <span className="text-[9px] uppercase tracking-wider text-indigo-300 font-bold">Ready</span>
            </div>
          </div>
          <div>
            <p className="text-xs font-bold text-white">Career Readiness</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">Computed live from your 6 career pillars.</p>
            <span className={`inline-block mt-2 px-2 py-0.5 rounded-md text-[10px] font-bold ${
              overallScore >= 75 ? 'bg-emerald-500/20 text-emerald-300' : overallScore >= 45 ? 'bg-amber-500/20 text-amber-300' : 'bg-indigo-500/20 text-indigo-300'
            }`}>
              {overallScore >= 75 ? 'Strong Industry Ready' : overallScore >= 45 ? 'Growing Momentum' : 'Getting Started'}
            </span>
          </div>
        </div>
      </div>

      <div className="cv-fade-up cv-delay-1 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {kpis.map((k) => (
          <button
            key={k.label}
            onClick={() => onNavigate(k.tab)}
            className="cv-card-lift bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm hover:border-indigo-300 text-left flex flex-col justify-between"
          >
            <div className="flex items-center justify-between w-full mb-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${k.color}`}>
                <k.icon className="w-4 h-4" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-300" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">{k.value}</p>
              <p className="text-xs font-bold text-slate-700 mt-0.5">{k.label}</p>
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">{k.sub}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="cv-fade-up cv-delay-2 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="cv-card-lift bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-base font-bold text-slate-900">6-Axis Career Strength Radar</h3>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">Live Score</span>
          </div>
          <p className="text-xs text-slate-500 mb-3">Instantly spot your strongest pillars and areas to strengthen</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                <PolarGrid stroke="#E2E8F0" />
                <PolarAngleAxis dataKey="pillar" tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Radar name="Strength" dataKey="score" stroke="#4F46E5" strokeWidth={2.5} fill="#6366F1" fillOpacity={0.35} isAnimationActive={motionEnabled} />
                <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px', border: '1px solid #E2E8F0' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cv-card-lift bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-base font-bold text-slate-900">Academic Trajectory (%)</h3>
            <button onClick={() => onNavigate('graduation')} className="text-xs font-semibold text-indigo-600 hover:underline">Manage →</button>
          </div>
          <p className="text-xs text-slate-500 mb-3">Score progression across School Board Exams & College Semesters</p>
          {academicProgression.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <TrendingUp className="w-7 h-7 mb-2 opacity-60" />
              <p className="text-xs">Add school or college marks to visualize your academic curve</p>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={academicProgression} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="progGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748B' }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} formatter={(value, _name, props) => [`${value}% (${props.payload.detail})`, 'Score']} />
                  <Area type="monotone" dataKey="score" stroke="#4F46E5" strokeWidth={2.5} fill="url(#progGrad)" isAnimationActive={motionEnabled} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="cv-fade-up cv-delay-3 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="cv-card-lift bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Skills & Tech Mastery</h3>
              <p className="text-xs text-slate-500">Switch between top skill levels and category mix</p>
            </div>
            <div className="flex bg-slate-100 p-0.5 rounded-lg">
              <button onClick={() => setSkillChartMode('mastery')} className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${skillChartMode === 'mastery' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}>Mastery</button>
              <button onClick={() => setSkillChartMode('category')} className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${skillChartMode === 'category' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}>Donut</button>
            </div>
          </div>
          {vault.skills.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <Cpu className="w-7 h-7 mb-2 opacity-60" />
              <p className="text-xs">Add skills to unlock mastery analytics</p>
            </div>
          ) : skillChartMode === 'mastery' ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topSkillsData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                  <Bar dataKey="mastery" fill="#7C3AED" radius={[0, 6, 6, 0]} isAnimationActive={motionEnabled} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={skillsByCat} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={78} paddingAngle={3} isAnimationActive={motionEnabled}>
                    {skillsByCat.map((_entry, idx) => <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="cv-card-lift bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-base font-bold text-slate-900">Career Growth Velocity</h3>
            <span className="text-[11px] font-semibold text-slate-400">Year-by-Year</span>
          </div>
          <p className="text-xs text-slate-500 mb-3">Projects, certifications, experience & awards added over time</p>
          {velocityData.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <Activity className="w-7 h-7 mb-2 opacity-60" />
              <p className="text-xs">Add dated projects, internships, or awards to see growth velocity</p>
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={velocityData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Projects" stackId="a" fill="#4F46E5" isAnimationActive={motionEnabled} />
                  <Bar dataKey="Certs" stackId="a" fill="#0EA5E9" isAnimationActive={motionEnabled} />
                  <Bar dataKey="Experience" stackId="a" fill="#10B981" isAnimationActive={motionEnabled} />
                  <Bar dataKey="Awards" stackId="a" fill="#F59E0B" radius={[5, 5, 0, 0]} isAnimationActive={motionEnabled} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="cv-fade-up cv-delay-3 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Smart Career Analysis & Insights</h3>
              <p className="text-xs text-slate-500">Automatically computed from your real CareerVault records</p>
            </div>
            <button onClick={() => onNavigate('ai')} className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
              Open AI Studio <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
              <p className="text-[11px] font-bold uppercase text-emerald-700">Top Strength Pillar</p>
              <p className="text-lg font-extrabold text-slate-900 mt-1">{topStrength.pillar} ({topStrength.score}%)</p>
              <p className="text-xs text-slate-600 mt-1">Your strongest verified dimension. Highlight this prominently in your Digital Portfolio.</p>
            </div>
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase text-amber-700">Area Needing Boost</p>
                <p className="text-lg font-extrabold text-slate-900 mt-1">{needsBoost.pillar} ({needsBoost.score}%)</p>
              </div>
              <button onClick={() => onNavigate(needsBoost.tab)} className="mt-2 text-xs font-bold text-amber-800 hover:underline flex items-center gap-1 w-fit">
                Improve {needsBoost.pillar} now <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="pt-2">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-slate-700">Complete Journey Roadmap</span>
              <button onClick={() => onNavigate('timeline')} className="text-xs font-semibold text-indigo-600 hover:underline">Full Timeline →</button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {roadmapStages.map((st) => (
                <button
                  key={st.id}
                  onClick={() => onNavigate(st.id)}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    st.count > 0
                      ? st.warm ? 'bg-amber-50/70 border-amber-200' : 'bg-indigo-50/50 border-indigo-200'
                      : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <st.icon className={`w-3.5 h-3.5 ${st.warm ? 'text-amber-600' : st.count > 0 ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span className="text-[10px] font-bold text-slate-700">{st.count}</span>
                  </div>
                  <p className="text-[11px] font-bold text-slate-800 mt-2 truncate">{st.label}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-3">Recent Activity</h3>
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {vault.activities.length === 0 ? (
                <p className="text-xs text-slate-400">Your recent edits and additions will appear here.</p>
              ) : (
                vault.activities.slice(0, 8).map((a) => (
                  <div key={a.id} className="flex items-start gap-2.5 text-xs">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                    <div>
                      <p className="font-medium text-slate-700">{a.text}</p>
                      <p className="text-[11px] text-slate-400">{new Date(a.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="pt-4 mt-4 border-t border-slate-100 grid grid-cols-2 gap-2">
            <button onClick={() => onNavigate('kids')} className="py-2 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100">Kids Zone</button>
            <button onClick={() => onNavigate('projects')} className="py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100">+ Project</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 8. ENHANCED "MY PROFILE" VIEW
// ============================================================================
function ProfileView({ vault, onSaveProfile, onNavigate, onExportJSON, onImportJSON, onLoadDemo, onResetVault, addToast }) {
  const [form, setForm] = useState(vault.profile);
  const [langInput, setLangInput] = useState('');
  const [interestInput, setInterestInput] = useState('');
  const completion = useMemo(() => computeProfileCompletion(vault), [vault]);

  useEffect(() => { setForm(vault.profile); }, [vault.profile]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readFileAsBase64(file, 1.5);
      const next = { ...form, avatar: res.data };
      setForm(next);
      onSaveProfile(next);
      addToast('Profile photo updated!', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    onSaveProfile(form);
    addToast('Profile saved successfully!', 'success');
  };

  const themeCls = (COVER_THEMES[form.coverTheme] || COVER_THEMES.navy).cls;

  return (
    <div className="space-y-6">
      {/* Executive Cover Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className={`h-32 sm:h-40 bg-gradient-to-r ${themeCls} relative p-5 flex items-start justify-end`}>
          <div className="flex items-center gap-1.5 bg-slate-950/40 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-white/10">
            <Palette className="w-3.5 h-3.5 text-white/80 mr-1" />
            {Object.entries(COVER_THEMES).map(([k, v]) => (
              <button
                key={k}
                type="button"
                title={v.label}
                onClick={() => setForm((f) => ({ ...f, coverTheme: k }))}
                className={`w-5 h-5 rounded-full bg-gradient-to-br ${v.cls} border-2 ${form.coverTheme === k ? 'border-white scale-110' : 'border-white/30'}`}
              />
            ))}
          </div>
        </div>
        <div className="px-6 pb-6 -mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div className="relative w-24 h-24 rounded-2xl bg-slate-900 border-4 border-white shadow-lg overflow-hidden flex items-center justify-center text-white text-2xl font-extrabold">
              {form.avatar ? <img src={form.avatar} alt="Avatar" className="w-full h-full object-cover" /> : (form.fullName?.[0] || 'U').toUpperCase()}
              <label className="absolute bottom-1 right-1 w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center cursor-pointer hover:bg-indigo-700 shadow">
                <Camera className="w-3.5 h-3.5" />
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
            </div>
            <div className="pb-1">
              <h2 className="text-xl font-extrabold text-slate-900">{form.fullName || 'Your Name'}</h2>
              <p className="text-xs text-slate-500">{form.headline || 'Add your professional headline below'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => onNavigate('portfolio')} className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
              Preview Public Portfolio
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Personal & Professional Details</h3>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={Boolean(form.openToWork)} onChange={(e) => setForm({ ...form, openToWork: e.target.checked })} className="rounded text-indigo-600" />
              Open to Opportunities
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Current Career Stage</label>
              <select value={form.careerStage || 'Undergraduate Student'} onChange={(e) => setForm({ ...form, careerStage: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option>Primary / Middle School (Class 1–8)</option>
                <option>Secondary School (Class 9–10)</option>
                <option>Higher Secondary (Class 11–12)</option>
                <option>Undergraduate Student</option>
                <option>Postgraduate / Research</option>
                <option>Working Professional</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Headline</label>
              <input value={form.headline || ''} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="e.g. B.Tech CS Student | Full-Stack Developer" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Career Goal</label>
              <input value={form.careerGoal || ''} onChange={(e) => setForm({ ...form, careerGoal: e.target.value })} placeholder="e.g. Software Engineer / Data Scientist" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Location</label>
              <input value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City, Country" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
              <input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 ..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
              <input value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">About / Bio</label>
            <textarea rows={3} value={form.bio || ''} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Write a short professional bio..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">GitHub URL</label>
              <input value={form.github || ''} onChange={(e) => setForm({ ...form, github: e.target.value })} placeholder="https://github.com/..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">LinkedIn URL</label>
              <input value={form.linkedin || ''} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} placeholder="https://linkedin.com/in/..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Personal Website</label>
              <input value={form.website || ''} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
          </div>

          {/* Languages & Interests Chips */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Languages</label>
              <div className="flex gap-1.5 mb-2">
                <input value={langInput} onChange={(e) => setLangInput(e.target.value)} placeholder="Add language" className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
                <button type="button" onClick={() => { if (langInput.trim()) { setForm({ ...form, languages: [...(form.languages || []), langInput.trim()] }); setLangInput(''); } }} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold">Add</button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(form.languages || []).map((l, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                    {l} <button type="button" onClick={() => setForm({ ...form, languages: form.languages.filter((_, i) => i !== idx) })}><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Interests & Hobbies</label>
              <div className="flex gap-1.5 mb-2">
                <input value={interestInput} onChange={(e) => setInterestInput(e.target.value)} placeholder="Add interest" className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
                <button type="button" onClick={() => { if (interestInput.trim()) { setForm({ ...form, interests: [...(form.interests || []), interestInput.trim()] }); setInterestInput(''); } }} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold">Add</button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(form.interests || []).map((it, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 text-xs font-semibold">
                    {it} <button type="button" onClick={() => setForm({ ...form, interests: form.interests.filter((_, i) => i !== idx) })}><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <button type="submit" className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-md">
            Save Profile Changes
          </button>
        </form>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-900">Profile Completion</h3>
              <span className="text-sm font-extrabold text-indigo-600">{completion.percentage}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-4">
              <div className="h-full bg-gradient-to-r from-indigo-600 to-violet-600 rounded-full" style={{ width: `${completion.percentage}%` }} />
            </div>
            <div className="space-y-2">
              {completion.checks.map((c) => (
                <button key={c.label} onClick={() => onNavigate(c.tab)} className="w-full flex items-center justify-between text-xs p-2 rounded-lg hover:bg-slate-50 text-left">
                  <span className={c.done ? 'text-slate-700 font-medium' : 'text-slate-400'}>{c.label}</span>
                  {c.done ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <ChevronRight className="w-4 h-4 text-slate-300" />}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Vault Data & Backup</h3>
            <button onClick={onExportJSON} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 flex items-center justify-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Export JSON Backup
            </button>
            <label className="w-full py-2.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-800 hover:bg-slate-200 flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import JSON Backup
              <input type="file" accept=".json" onChange={onImportJSON} className="hidden" />
            </label>
            <button onClick={onLoadDemo} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100">
              Load Sample Demo Data
            </button>
            <button onClick={onResetVault} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">
              Reset All Vault Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 9. UNIFIED VISUAL REPORT CARD MODULE (KIDS 1-8, SECONDARY 9-10, HIGHER 11-12)
// ============================================================================
function SchoolStageView({ stage, records, memories = [], onSaveRecords, onSaveMemories, onRequestDelete, addToast }) {
  const isKids = stage === 'kids';
  const isSecondary = stage === 'secondary';
  const isHigher = stage === 'higher';

  const config = isKids
    ? {
        title: 'Kids & Primary School Zone (Class 1–8)',
        subtitle: 'Warm, joyful report cards with subject marks, star badges, teacher remarks & childhood memories.',
        badge: 'Warm Kids Mode',
        badgeCls: 'bg-amber-100 text-amber-800',
        classOptions: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8'],
        defaultPreset: SUBJECT_PRESETS.kids,
        accentBtn: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
      }
    : isSecondary
    ? {
        title: 'Secondary School Records (Class 9–10)',
        subtitle: 'Board exam subject marks, auto-calculated percentage, grade badges & marksheet storage.',
        badge: 'Board Foundation',
        badgeCls: 'bg-sky-100 text-sky-800',
        classOptions: ['Class 9', 'Class 10 (Board)'],
        defaultPreset: SUBJECT_PRESETS.secondary,
        accentBtn: 'bg-gradient-to-r from-sky-600 to-blue-600 text-white'
      }
    : {
        title: 'Higher Secondary Records (Class 11–12)',
        subtitle: 'Professional Career Mode starts here — stream-wise subject scores, board results & verified marksheets.',
        badge: 'Professional Mode Starts Here',
        badgeCls: 'bg-indigo-100 text-indigo-800',
        classOptions: ['Class 11', 'Class 12 (Board)'],
        defaultPreset: SUBJECT_PRESETS.higherPCM,
        accentBtn: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
      };

  const emptyForm = () => ({
    id: '',
    schoolName: '',
    classLevel: config.classOptions[config.classOptions.length - 1],
    board: 'CBSE',
    stream: isHigher ? 'Science (PCM + CS)' : '',
    academicYear: '2025–2026',
    result: 'Passed with Distinction',
    remarks: '',
    starBadge: '',
    subjects: config.defaultPreset.map((name) => ({ name, obtained: '', max: 100 })),
    fileName: '',
    fileData: ''
  });

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [memForm, setMemForm] = useState({ title: '', year: '2020', emoji: '🏆', note: '' });

  const summary = useMemo(() => computeSubjectsSummary(form.subjects), [form.subjects]);

  const applyPreset = (presetKey) => {
    setForm((f) => ({
      ...f,
      subjects: SUBJECT_PRESETS[presetKey].map((name) => ({ name, obtained: '', max: 100 }))
    }));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readFileAsBase64(file, 2);
      setForm((f) => ({ ...f, fileName: res.name, fileData: res.data }));
      addToast('Report card attached!', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.schoolName.trim()) return addToast('Please enter the school name.', 'error');
    const cleanSubjects = form.subjects.filter((s) => s.name.trim()).map((s) => ({
      name: s.name.trim(),
      obtained: Number(s.obtained) || 0,
      max: Number(s.max) || 100
    }));
    const calc = computeSubjectsSummary(cleanSubjects);
    const payload = { ...form, id: form.id || genId(stage), subjects: cleanSubjects, totalPercentage: calc.percentage };
    const next = form.id ? records.map((r) => (r.id === form.id ? payload : r)) : [payload, ...records];
    onSaveRecords(next, `${form.id ? 'Updated' : 'Added'} ${payload.classLevel} marks (${payload.totalPercentage}%)`);
    setShowForm(false);
    setForm(emptyForm());
    addToast('Academic record saved!', 'success');
  };

  const addMemory = (e) => {
    e.preventDefault();
    if (!memForm.title.trim()) return;
    const next = [{ id: genId('mem'), ...memForm }, ...memories];
    onSaveMemories(next, `Added childhood memory: ${memForm.title}`);
    setMemForm({ title: '', year: '2020', emoji: '🌟', note: '' });
    addToast('Childhood memory added!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className={`rounded-2xl p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
        isKids ? 'bg-gradient-to-r from-amber-50 via-orange-50 to-yellow-50 border-amber-200' : 'bg-white border-slate-200/80 shadow-sm'
      }`}>
        <div>
          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-2 ${config.badgeCls}`}>{config.badge}</span>
          <h1 className="text-2xl font-extrabold text-slate-900">{config.title}</h1>
          <p className="text-sm text-slate-600 mt-1">{config.subtitle}</p>
        </div>
        <button
          onClick={() => { setForm(emptyForm()); setShowForm(!showForm); }}
          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm shrink-0 ${config.accentBtn}`}
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? 'Close Form' : 'Add Report Card'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-md space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">{form.id ? 'Edit Report Card' : 'New Visual Report Card'}</h3>
            <div className="flex flex-wrap gap-1.5">
              {isHigher && (
                <>
                  <button type="button" onClick={() => applyPreset('higherPCM')} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold">Preset: PCM</button>
                  <button type="button" onClick={() => applyPreset('higherPCB')} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold">Preset: PCB</button>
                  <button type="button" onClick={() => applyPreset('higherComm')} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-bold">Preset: Commerce</button>
                  <button type="button" onClick={() => applyPreset('higherArts')} className="px-2.5 py-1 rounded-lg bg-violet-50 text-violet-700 text-[11px] font-bold">Preset: Arts</button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">School Name *</label>
              <input required value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} placeholder="e.g. Delhi Public School" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Class</label>
              <select value={form.classLevel} onChange={(e) => setForm({ ...form, classLevel: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                {config.classOptions.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Board</label>
              <input value={form.board} onChange={(e) => setForm({ ...form, board: e.target.value })} placeholder="CBSE / ICSE / State" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Academic Year</label>
              <input value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} placeholder="2024–2025" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            {isHigher && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Stream</label>
                <input value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })} placeholder="Science (PCM) / Commerce" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
            )}
            {isKids ? (
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Fun Star Badge</label>
                <input value={form.starBadge} onChange={(e) => setForm({ ...form, starBadge: e.target.value })} placeholder="e.g. Math Whiz / Best Artist" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Result Status</label>
                <input value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value })} placeholder="Passed with Distinction" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
            )}
          </div>

          {/* Easy Subject-Wise Marks Entry */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Subject-Wise Marks (Auto Calculates % & Grade)</h4>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, subjects: [...f.subjects, { name: '', obtained: '', max: 100 }] }))}
                className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Subject
              </button>
            </div>
            <div className="space-y-2">
              {form.subjects.map((sub, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    value={sub.name}
                    onChange={(e) => {
                      const next = [...form.subjects];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setForm({ ...form, subjects: next });
                    }}
                    placeholder="Subject name"
                    className="col-span-6 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                  />
                  <input
                    type="number"
                    min="0"
                    value={sub.obtained}
                    onChange={(e) => {
                      const next = [...form.subjects];
                      next[idx] = { ...next[idx], obtained: e.target.value };
                      setForm({ ...form, subjects: next });
                    }}
                    placeholder="Marks"
                    className="col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs text-center"
                  />
                  <input
                    type="number"
                    min="1"
                    value={sub.max}
                    onChange={(e) => {
                      const next = [...form.subjects];
                      next[idx] = { ...next[idx], max: e.target.value };
                      setForm({ ...form, subjects: next });
                    }}
                    placeholder="Out of"
                    className="col-span-3 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs text-center"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, subjects: form.subjects.filter((_, i) => i !== idx) })}
                    className="col-span-1 text-slate-400 hover:text-red-500 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs">
              <span className="font-bold text-slate-700">Live Total: {summary.obtained} / {summary.max}</span>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-indigo-700 text-sm">{summary.percentage}%</span>
                <span className={`px-2 py-0.5 rounded-full font-bold ${summary.gradeInfo.cls}`}>{summary.gradeInfo.grade} • {summary.gradeInfo.label}</span>
              </div>
            </div>
          </div>

          {isKids && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Teacher Remarks</label>
              <input value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="e.g. Very creative and polite student!" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {form.fileName ? `Attached: ${form.fileName}` : 'Upload Report Card / Marksheet (PDF/Img)'}
              <input type="file" accept=".pdf,image/*" onChange={handleFileUpload} className="hidden" />
            </label>
            <button type="submit" className={`px-6 py-2.5 rounded-xl text-sm font-bold shadow-md ${config.accentBtn}`}>
              Save Report Card
            </button>
          </div>
        </form>
      )}

      {records.length === 0 ? (
        <EmptyState icon={isKids ? Smile : BookOpen} title={`No ${config.title} yet`} description="Add your report card with subject-wise marks to see automatic percentage, grade badges, and performance charts." actionLabel="Add First Report Card" onAction={() => setShowForm(true)} warm={isKids} />
      ) : (
        <div className="space-y-5">
          {records.map((rec) => {
            const sum = computeSubjectsSummary(rec.subjects || []);
            const chartData = (rec.subjects || []).map((s) => ({
              subject: s.name.length > 10 ? `${s.name.slice(0, 9)}…` : s.name,
              pct: s.max > 0 ? Math.round((s.obtained / s.max) * 100) : 0
            }));
            return (
              <div key={rec.id} className={`cv-card-lift rounded-2xl p-6 border shadow-sm ${
                isKids ? 'bg-white border-amber-200' : 'bg-white border-slate-200/80'
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${isKids ? 'bg-amber-100 text-amber-800' : 'bg-indigo-50 text-indigo-700'}`}>{rec.classLevel}</span>
                      <span className="text-xs font-semibold text-slate-500">{rec.board} • {rec.academicYear}</span>
                      {rec.stream && <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 text-xs font-bold">{rec.stream}</span>}
                      {rec.starBadge && <span className="px-2.5 py-0.5 rounded-full bg-yellow-100 text-yellow-800 text-xs font-bold">⭐ {rec.starBadge}</span>}
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900 mt-1.5">{rec.schoolName}</h3>
                    {rec.result && !isKids && <p className="text-xs font-semibold text-emerald-700 mt-0.5">{rec.result}</p>}
                    {rec.remarks && <p className="text-xs text-slate-600 mt-1 italic">“{rec.remarks}”</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-2xl font-extrabold text-slate-900">{rec.totalPercentage}%</p>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${sum.gradeInfo.cls}`}>Grade {sum.gradeInfo.grade}</span>
                    </div>
                    <div className="flex gap-1">
                      {rec.fileData && (
                        <button onClick={() => downloadBase64File(rec.fileData, rec.fileName)} title="Download Marksheet" className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"><Download className="w-4 h-4" /></button>
                      )}
                      <button onClick={() => { setForm(rec); setShowForm(true); }} className="p-2 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => onRequestDelete(`Delete ${rec.classLevel}?`, 'This academic report card will be removed.', () => onSaveRecords(records.filter((r) => r.id !== rec.id), `Deleted ${rec.classLevel} record`))} className="p-2 rounded-xl bg-slate-100 hover:bg-red-100 text-slate-700 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                </div>

                {/* Easy-to-understand Visual Subject Marks + Chart */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4 items-center">
                  <div className="space-y-2.5">
                    {(rec.subjects || []).map((s, i) => {
                      const pct = s.max > 0 ? Math.round((s.obtained / s.max) * 100) : 0;
                      return (
                        <div key={i}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-bold text-slate-700">{s.name}</span>
                            <span className="font-semibold text-slate-600">{s.obtained} / {s.max} ({pct}%)</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${isKids ? 'bg-gradient-to-r from-amber-400 to-orange-500' : 'bg-gradient-to-r from-indigo-500 to-violet-500'}`} style={{ width: `${Math.min(100, pct)}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {chartData.length > 0 && (
                    <div className="h-44 bg-slate-50 rounded-xl p-2 border border-slate-100">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="subject" tick={{ fontSize: 10, fill: '#64748B' }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748B' }} />
                          <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                          <Bar dataKey="pct" fill={isKids ? '#F59E0B' : '#4F46E5'} radius={[5, 5, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Childhood Memories & Fun Achievements Strip (Kids Zone Exclusive) */}
      {isKids && (
        <div className="bg-gradient-to-br from-amber-50 to-orange-50/70 rounded-2xl p-6 border border-amber-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2"><Heart className="w-4 h-4 text-rose-500" /> Childhood Memories & Fun Badges</h3>
              <p className="text-xs text-slate-600">Preserve school competitions, art prizes, sports day medals & favorite memories.</p>
            </div>
          </div>
          <form onSubmit={addMemory} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <select value={memForm.emoji} onChange={(e) => setMemForm({ ...memForm, emoji: e.target.value })} className="sm:col-span-1 px-2 py-2 rounded-xl border border-amber-200 bg-white text-center text-sm">
              <option>🏆</option><option>🤖</option><option>🎨</option><option>⚽</option><option>🐝</option><option>🌟</option>
            </select>
            <input value={memForm.title} onChange={(e) => setMemForm({ ...memForm, title: e.target.value })} placeholder="Memory title (e.g. Science Fair Winner)" className="sm:col-span-4 px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs" />
            <input value={memForm.year} onChange={(e) => setMemForm({ ...memForm, year: e.target.value })} placeholder="Year" className="sm:col-span-2 px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs" />
            <input value={memForm.note} onChange={(e) => setMemForm({ ...memForm, note: e.target.value })} placeholder="Short fun note..." className="sm:col-span-3 px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs" />
            <button type="submit" className="sm:col-span-2 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold">Add Memory</button>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {memories.map((m) => (
              <div key={m.id} className="bg-white rounded-xl p-4 border border-amber-200/80 flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="text-2xl">{m.emoji}</span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{m.title}</p>
                    <p className="text-[11px] font-semibold text-amber-700">{m.year}</p>
                    {m.note && <p className="text-xs text-slate-600 mt-1">{m.note}</p>}
                  </div>
                </div>
                <button onClick={() => onSaveMemories(memories.filter((x) => x.id !== m.id), 'Removed childhood memory')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 10. GRADUATION & COLLEGE MODULE (SEMESTER-WISE SGPA TRACKER & CHART)
// ============================================================================
function GraduationView({ records, onSave, onRequestDelete, addToast }) {
  const emptyGrad = () => ({
    id: '',
    collegeName: '',
    degree: 'B.Tech',
    branch: '',
    academicYear: '2024–2028',
    cgpa: '',
    equivalentPercent: '',
    semesters: [{ id: genId('sem'), sem: 'Semester 1', sgpa: '', credits: '22', year: '2025' }],
    fileName: '',
    fileData: ''
  });

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyGrad);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.collegeName.trim()) return addToast('Please enter college name.', 'error');
    const cleanSems = (form.semesters || []).filter((s) => s.sem.trim());
    const validSgpas = cleanSems.map((s) => parseFloat(s.sgpa)).filter((n) => !isNaN(n));
    const autoCgpa = form.cgpa || (validSgpas.length ? (validSgpas.reduce((a, b) => a + b, 0) / validSgpas.length).toFixed(2) : '');
    const autoPct = form.equivalentPercent || (autoCgpa ? (parseFloat(autoCgpa) * 9.5).toFixed(1) : '');
    const payload = { ...form, id: form.id || genId('grad'), semesters: cleanSems, cgpa: autoCgpa, equivalentPercent: autoPct };
    const next = form.id ? records.map((r) => (r.id === form.id ? payload : r)) : [payload, ...records];
    onSave(next, `${form.id ? 'Updated' : 'Added'} ${payload.degree} (${payload.collegeName})`);
    setShowForm(false);
    setForm(emptyGrad());
    addToast('Graduation record saved!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-violet-100 text-violet-800 mb-2">Higher Education</span>
          <h1 className="text-2xl font-extrabold text-slate-900">Graduation & College Records</h1>
          <p className="text-sm text-slate-600 mt-1">Track degree details, semester-wise SGPA progression, CGPA, and degree certificates.</p>
        </div>
        <button onClick={() => { setForm(emptyGrad()); setShowForm(!showForm); }} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 shadow-sm shrink-0">
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />} {showForm ? 'Close Form' : 'Add Degree'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-md space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">College / University Name *</label>
              <input required value={form.collegeName} onChange={(e) => setForm({ ...form, collegeName: e.target.value })} placeholder="e.g. National Institute of Technology" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Academic Year</label>
              <input value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} placeholder="2023–2027" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Degree</label>
              <input value={form.degree} onChange={(e) => setForm({ ...form, degree: e.target.value })} placeholder="B.Tech / BCA / B.Sc / MBA" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Branch / Specialization</label>
              <input value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} placeholder="Computer Science & Engineering" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Overall CGPA (auto if blank)</label>
              <input value={form.cgpa} onChange={(e) => setForm({ ...form, cgpa: e.target.value })} placeholder="e.g. 9.15" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase text-slate-700">Semester-Wise SGPA Tracker</span>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, semesters: [...f.semesters, { id: genId('sem'), sem: `Semester ${f.semesters.length + 1}`, sgpa: '', credits: '22', year: '2026' }] }))}
                className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Semester
              </button>
            </div>
            {form.semesters.map((s, idx) => (
              <div key={s.id || idx} className="grid grid-cols-12 gap-2 items-center">
                <input value={s.sem} onChange={(e) => { const next = [...form.semesters]; next[idx] = { ...s, sem: e.target.value }; setForm({ ...form, semesters: next }); }} placeholder="Semester 1" className="col-span-5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs" />
                <input value={s.sgpa} onChange={(e) => { const next = [...form.semesters]; next[idx] = { ...s, sgpa: e.target.value }; setForm({ ...form, semesters: next }); }} placeholder="SGPA (e.g. 9.1)" className="col-span-3 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs" />
                <input value={s.year} onChange={(e) => { const next = [...form.semesters]; next[idx] = { ...s, year: e.target.value }; setForm({ ...form, semesters: next }); }} placeholder="Year" className="col-span-3 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs" />
                <button type="button" onClick={() => setForm({ ...form, semesters: form.semesters.filter((_, i) => i !== idx) })} className="col-span-1 text-slate-400 hover:text-red-500 flex justify-center"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {form.fileName || 'Upload Transcript / Degree'}
              <input type="file" accept=".pdf,image/*" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try { const res = await readFileAsBase64(file, 2); setForm((f) => ({ ...f, fileName: res.name, fileData: res.data })); addToast('Document attached!', 'success'); }
                catch (err) { addToast(err.message, 'error'); }
              }} className="hidden" />
            </label>
            <button type="submit" className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md">Save College Record</button>
          </div>
        </form>
      )}

      {records.length === 0 ? (
        <EmptyState icon={GraduationCap} title="No College Records Yet" description="Add your university degree and semester-wise SGPA to track your academic graph." actionLabel="Add College Record" onAction={() => setShowForm(true)} />
      ) : (
        <div className="space-y-5">
          {records.map((rec) => (
            <div key={rec.id} className="cv-card-lift bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-50 text-violet-700">{rec.degree} • {rec.academicYear}</span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1.5">{rec.collegeName}</h3>
                  <p className="text-sm text-slate-600">{rec.branch}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-2xl font-extrabold text-indigo-700">{rec.cgpa || '—'} <span className="text-xs font-bold text-slate-400">CGPA</span></p>
                    {rec.equivalentPercent && <p className="text-xs text-slate-500">≈ {rec.equivalentPercent}%</p>}
                  </div>
                  <div className="flex gap-1">
                    {rec.fileData && <button onClick={() => downloadBase64File(rec.fileData, rec.fileName)} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"><Download className="w-4 h-4" /></button>}
                    <button onClick={() => { setForm(rec); setShowForm(true); }} className="p-2 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-700"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => onRequestDelete('Delete Degree?', 'Remove this college record?', () => onSave(records.filter((r) => r.id !== rec.id), 'Deleted graduation record'))} className="p-2 rounded-xl bg-slate-100 hover:bg-red-100 text-slate-700 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              </div>

              {(rec.semesters || []).length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-4 border-t border-slate-100 items-center">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {rec.semesters.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                        <p className="text-[11px] font-bold text-slate-500">{s.sem}</p>
                        <p className="text-lg font-extrabold text-slate-900 mt-0.5">{s.sgpa || '—'} <span className="text-[10px] font-semibold text-indigo-600">SGPA</span></p>
                        <p className="text-[10px] text-slate-400">{s.year}</p>
                      </div>
                    ))}
                  </div>
                  <div className="h-44 bg-slate-50 rounded-xl p-2 border border-slate-100">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={rec.semesters.map((s) => ({ name: s.sem.replace('Semester ', 'Sem '), sgpa: parseFloat(s.sgpa) || 0 }))}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
                        <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                        <Area type="monotone" dataKey="sgpa" stroke="#7C3AED" fill="#8B5CF6" fillOpacity={0.25} strokeWidth={2.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 11. SKILLS, PROJECTS, INTERNSHIPS, JOBS, CERTIFICATES & AWARDS MODULES
// ============================================================================
function SkillsView({ skills, onSave, onRequestDelete, addToast }) {
  const [form, setForm] = useState({ id: '', name: '', category: 'Frontend', proficiency: 'Intermediate' });
  const [catFilter, setCatFilter] = useState('All');
  const [query, setQuery] = useState('');

  const categories = ['Frontend', 'Backend', 'Data & AI', 'Cloud & DevOps', 'Mobile', 'Tools', 'Soft Skills'];
  const profPct = { Beginner: 30, Intermediate: 60, Advanced: 85, Expert: 100 };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = { ...form, id: form.id || genId('sk'), name: form.name.trim() };
    const next = form.id ? skills.map((s) => (s.id === form.id ? payload : s)) : [payload, ...skills];
    onSave(next, `${form.id ? 'Updated' : 'Added'} skill: ${payload.name}`);
    setForm({ id: '', name: '', category: 'Frontend', proficiency: 'Intermediate' });
    addToast('Skill saved!', 'success');
  };

  const filtered = skills.filter((s) => (catFilter === 'All' || s.category === catFilter) && s.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">Skills & Tech Stack</h1>
        <p className="text-sm text-slate-600 mt-1">Organize your technical and soft skills by category and proficiency level.</p>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 mt-5">
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Skill name (e.g. React.js, Python, Figma)" className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={form.proficiency} onChange={(e) => setForm({ ...form, proficiency: e.target.value })} className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
            <option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>Expert</option>
          </select>
          <button type="submit" className="sm:col-span-2 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600">
            {form.id ? 'Update' : 'Add Skill'}
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', ...categories].map((c) => (
            <button key={c} onClick={() => setCatFilter(c)} className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${catFilter === c ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{c}</button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search skills..." className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs" />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Cpu} title="No matching skills" description="Add skills above to build your verified skill matrix and radar score." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <div key={s.id} className="cv-card-lift bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">{s.category}</span>
                  <h3 className="text-base font-bold text-slate-900 mt-1.5">{s.name}</h3>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setForm(s)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><Pencil className="w-3.5 h-3.5" /></button>
                  <button onClick={() => onRequestDelete('Delete Skill?', `Remove ${s.name}?`, () => onSave(skills.filter((x) => x.id !== s.id), `Deleted skill: ${s.name}`))} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <div className="mt-3">
                <div className="flex justify-between text-[11px] font-semibold text-slate-500 mb-1">
                  <span>{s.proficiency}</span>
                  <span>{profPct[s.proficiency] || 60}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full" style={{ width: `${profPct[s.proficiency] || 60}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectsView({ projects, onSave, onRequestDelete, addToast }) {
  const empty = { id: '', title: '', description: '', technologies: '', githubLink: '', liveLink: '', completionDate: '' };
  const [form, setForm] = useState(empty);
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = { ...form, id: form.id || genId('proj') };
    const next = form.id ? projects.map((p) => (p.id === form.id ? payload : p)) : [payload, ...projects];
    onSave(next, `${form.id ? 'Updated' : 'Added'} project: ${payload.title}`);
    setForm(empty);
    setShowForm(false);
    addToast('Project saved!', 'success');
  };

  const filtered = projects.filter((p) => `${p.title} ${p.technologies} ${p.description}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Projects Showcase</h1>
          <p className="text-sm text-slate-600 mt-1">Document real-world builds with tech stack tags, GitHub repos, and live links.</p>
        </div>
        <button onClick={() => { setForm(empty); setShowForm(!showForm); }} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 shadow-sm shrink-0">
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />} {showForm ? 'Close' : 'Add Project'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-md space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Project Title *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. CareerVault SaaS" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Completion Date</label>
              <input type="month" value={form.completionDate} onChange={(e) => setForm({ ...form, completionDate: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Technologies Used (comma separated)</label>
              <input value={form.technologies} onChange={(e) => setForm({ ...form, technologies: e.target.value })} placeholder="React, Tailwind CSS, Node.js, PostgreSQL" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Explain what problem it solves and measurable impact..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">GitHub Link</label>
              <input value={form.githubLink} onChange={(e) => setForm({ ...form, githubLink: e.target.value })} placeholder="https://github.com/..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Live Project URL</label>
              <input value={form.liveLink} onChange={(e) => setForm({ ...form, liveLink: e.target.value })} placeholder="https://..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <button type="submit" className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600">Save Project</button>
        </form>
      )}

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects or tech stack..." className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs" />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={FolderGit2} title="No projects yet" description="Showcase your hackathon apps, college capstones, or production builds." actionLabel="Add First Project" onAction={() => setShowForm(true)} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((p) => (
            <div key={p.id} className="cv-card-lift bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">{p.title}</h3>
                    {p.completionDate && <p className="text-xs text-slate-400 mt-0.5">{p.completionDate}</p>}
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setForm(p); setShowForm(true); }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => onRequestDelete('Delete Project?', `Remove ${p.title}?`, () => onSave(projects.filter((x) => x.id !== p.id), `Deleted project: ${p.title}`))} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">{p.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-4">
                  {(p.technologies || '').split(',').filter(Boolean).map((t, i) => (
                    <span key={i} className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">{t.trim()}</span>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-slate-100">
                {p.githubLink && <a href={p.githubLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:opacity-90"><Github className="w-3.5 h-3.5" /> Code</a>}
                {p.liveLink && <a href={p.liveLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100"><ExternalLink className="w-3.5 h-3.5" /> Live Demo</a>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ExperienceView({ mode, records, onSave, onRequestDelete, addToast }) {
  const isIntern = mode === 'internships';
  const empty = { id: '', company: '', designation: '', type: isIntern ? 'Summer Internship' : 'Full-Time', startDate: '', endDate: '', responsibilities: '', skillsGained: '', fileName: '', fileData: '' };
  const [form, setForm] = useState(empty);
  const [showForm, setShowForm] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.company.trim() || !form.designation.trim()) return;
    const payload = { ...form, id: form.id || genId(isIntern ? 'int' : 'job') };
    const next = form.id ? records.map((r) => (r.id === form.id ? payload : r)) : [payload, ...records];
    onSave(next, `${form.id ? 'Updated' : 'Added'} ${isIntern ? 'internship' : 'job'}: ${payload.designation} at ${payload.company}`);
    setForm(empty);
    setShowForm(false);
    addToast(`${isIntern ? 'Internship' : 'Work experience'} saved!`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-2 ${isIntern ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-900 text-white'}`}>
            {isIntern ? 'Industry Exposure' : 'Professional Career'}
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900">{isIntern ? 'Internships' : 'Jobs & Work Experience'}</h1>
          <p className="text-sm text-slate-600 mt-1">Record roles, responsibilities, skills gained, and attach offer/experience letters.</p>
        </div>
        <button onClick={() => { setForm(empty); setShowForm(!showForm); }} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 shrink-0">
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />} {showForm ? 'Close' : isIntern ? 'Add Internship' : 'Add Job'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-md space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Company Name *</label>
              <input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Role / Designation *</label>
              <input required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Type</label>
              <input value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} placeholder={isIntern ? 'Remote / Onsite Internship' : 'Full-Time / Contract'} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Start Date</label>
              <input type="month" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">End Date (or Present)</label>
              <input value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} placeholder="2026-08 or Present" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Skills Gained</label>
              <input value={form.skillsGained} onChange={(e) => setForm({ ...form, skillsGained: e.target.value })} placeholder="React, SQL, Leadership" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Key Responsibilities & Impact</label>
            <textarea rows={3} value={form.responsibilities} onChange={(e) => setForm({ ...form, responsibilities: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div className="flex flex-wrap justify-between items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {form.fileName || 'Attach Offer / Completion Letter'}
              <input type="file" accept=".pdf,image/*" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try { const res = await readFileAsBase64(file, 2); setForm((f) => ({ ...f, fileName: res.name, fileData: res.data })); addToast('Document attached!', 'success'); }
                catch (err) { addToast(err.message, 'error'); }
              }} className="hidden" />
            </label>
            <button type="submit" className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600">Save Record</button>
          </div>
        </form>
      )}

      {records.length === 0 ? (
        <EmptyState icon={isIntern ? Rocket : Briefcase} title={`No ${isIntern ? 'internships' : 'jobs'} recorded yet`} description="Add your industry experience with proof letters to boost your Career Readiness score." actionLabel={isIntern ? 'Add Internship' : 'Add Job'} onAction={() => setShowForm(true)} />
      ) : (
        <div className="space-y-4">
          {records.map((r) => (
            <div key={r.id} className="cv-card-lift bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">{r.type}</span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1.5">{r.designation}</h3>
                  <p className="text-sm font-semibold text-slate-600 flex items-center gap-1.5"><Building2 className="w-4 h-4 text-slate-400" /> {r.company} • <span className="text-slate-400 font-normal">{r.startDate} – {r.endDate || 'Present'}</span></p>
                </div>
                <div className="flex gap-1">
                  {r.fileData && <button onClick={() => downloadBase64File(r.fileData, r.fileName)} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"><Download className="w-4 h-4" /></button>}
                  <button onClick={() => { setForm(r); setShowForm(true); }} className="p-2 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-700"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => onRequestDelete('Delete Experience?', `Remove ${r.designation} at ${r.company}?`, () => onSave(records.filter((x) => x.id !== r.id), `Deleted ${r.company}`))} className="p-2 rounded-xl bg-slate-100 hover:bg-red-100 text-slate-700 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              {r.responsibilities && <p className="text-sm text-slate-600 mt-3 leading-relaxed">{r.responsibilities}</p>}
              {r.skillsGained && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {r.skillsGained.split(',').filter(Boolean).map((s, i) => (
                    <span key={i} className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">{s.trim()}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CertificatesAchievementsView({ certificates, achievements, onSaveCerts, onSaveAchievements, onRequestDelete, addToast }) {
  const [subTab, setSubTab] = useState('certs');
  const [certForm, setCertForm] = useState({ id: '', name: '', organization: '', issueDate: '', verificationLink: '', fileName: '', fileData: '' });
  const [achForm, setAchForm] = useState({ id: '', title: '', issuer: '', date: '', category: 'Hackathon', description: '' });

  const saveCert = (e) => {
    e.preventDefault();
    if (!certForm.name.trim()) return;
    const payload = { ...certForm, id: certForm.id || genId('cert') };
    const next = certForm.id ? certificates.map((c) => (c.id === certForm.id ? payload : c)) : [payload, ...certificates];
    onSaveCerts(next, `${certForm.id ? 'Updated' : 'Added'} certificate: ${payload.name}`);
    setCertForm({ id: '', name: '', organization: '', issueDate: '', verificationLink: '', fileName: '', fileData: '' });
    addToast('Certificate saved!', 'success');
  };

  const saveAch = (e) => {
    e.preventDefault();
    if (!achForm.title.trim()) return;
    const payload = { ...achForm, id: achForm.id || genId('ach') };
    const next = achForm.id ? achievements.map((a) => (a.id === achForm.id ? payload : a)) : [payload, ...achievements];
    onSaveAchievements(next, `${achForm.id ? 'Updated' : 'Added'} award: ${payload.title}`);
    setAchForm({ id: '', title: '', issuer: '', date: '', category: 'Hackathon', description: '' });
    addToast('Achievement saved!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Certificates & Achievements</h1>
          <p className="text-sm text-slate-600 mt-1">Store verified credentials, downloadable certificates, hackathon wins, and honors.</p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
          <button onClick={() => setSubTab('certs')} className={`px-4 py-2 rounded-lg text-xs font-bold ${subTab === 'certs' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}>Certificates ({certificates.length})</button>
          <button onClick={() => setSubTab('awards')} className={`px-4 py-2 rounded-lg text-xs font-bold ${subTab === 'awards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}>Awards ({achievements.length})</button>
        </div>
      </div>

      {subTab === 'certs' ? (
        <>
          <form onSubmit={saveCert} className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input required value={certForm.name} onChange={(e) => setCertForm({ ...certForm, name: e.target.value })} placeholder="Certificate Name *" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input required value={certForm.organization} onChange={(e) => setCertForm({ ...certForm, organization: e.target.value })} placeholder="Issuing Organization *" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input type="month" value={certForm.issueDate} onChange={(e) => setCertForm({ ...certForm, issueDate: e.target.value })} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={certForm.verificationLink} onChange={(e) => setCertForm({ ...certForm, verificationLink: e.target.value })} placeholder="Verification URL" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div className="flex flex-wrap justify-between items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> {certForm.fileName || 'Upload Certificate File'}
                <input type="file" accept=".pdf,image/*" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try { const res = await readFileAsBase64(file, 2); setCertForm((f) => ({ ...f, fileName: res.name, fileData: res.data })); addToast('Certificate file attached!', 'success'); }
                  catch (err) { addToast(err.message, 'error'); }
                }} className="hidden" />
              </label>
              <button type="submit" className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600">{certForm.id ? 'Update Certificate' : 'Add Certificate'}</button>
            </div>
          </form>

          {certificates.length === 0 ? (
            <EmptyState icon={Award} title="No certificates added yet" description="Add course completions, cloud certifications, and verification links." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {certificates.map((c) => (
                <div key={c.id} className="cv-card-lift bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{c.name}</h3>
                      <p className="text-xs font-semibold text-indigo-600 mt-0.5">{c.organization} • {c.issueDate || 'Verified'}</p>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => setCertForm(c)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => onRequestDelete('Delete Certificate?', `Remove ${c.name}?`, () => onSaveCerts(certificates.filter((x) => x.id !== c.id), `Deleted certificate: ${c.name}`))} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-slate-100">
                    {c.verificationLink && <a href={c.verificationLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold"><ExternalLink className="w-3.5 h-3.5" /> Verify</a>}
                    {c.fileData && <button onClick={() => downloadBase64File(c.fileData, c.fileName)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold"><Download className="w-3.5 h-3.5" /> Download</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <form onSubmit={saveAch} className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input required value={achForm.title} onChange={(e) => setAchForm({ ...achForm, title: e.target.value })} placeholder="Award / Achievement Title *" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={achForm.issuer} onChange={(e) => setAchForm({ ...achForm, issuer: e.target.value })} placeholder="Issuer / Event" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input type="month" value={achForm.date} onChange={(e) => setAchForm({ ...achForm, date: e.target.value })} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <select value={achForm.category} onChange={(e) => setAchForm({ ...achForm, category: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option>Hackathon</option><option>Academic</option><option>Sports</option><option>Leadership</option><option>Scholarship</option>
              </select>
            </div>
            <textarea rows={2} value={achForm.description} onChange={(e) => setAchForm({ ...achForm, description: e.target.value })} placeholder="Describe your achievement..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            <button type="submit" className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600">{achForm.id ? 'Update Award' : 'Add Award'}</button>
          </form>

          {achievements.length === 0 ? (
            <EmptyState icon={Trophy} title="No awards added yet" description="Add hackathon wins, scholarships, academic ranks, and honors." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {achievements.map((a) => (
                <div key={a.id} className="cv-card-lift bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">{a.category}</span>
                      <h3 className="text-base font-extrabold text-slate-900 mt-1">{a.title}</h3>
                      <p className="text-xs text-slate-500">{a.issuer} • {a.date}</p>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => setAchForm(a)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => onRequestDelete('Delete Award?', `Remove ${a.title}?`, () => onSaveAchievements(achievements.filter((x) => x.id !== a.id), `Deleted award: ${a.title}`))} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  {a.description && <p className="text-xs text-slate-600 mt-2">{a.description}</p>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ============================================================================
// 12. VISUAL CHRONOLOGICAL CAREER TIMELINE
// ============================================================================
function TimelineView({ vault, onSaveCustomTimeline, addToast }) {
  const [stageFilter, setStageFilter] = useState('All');
  const [form, setForm] = useState({ id: '', date: '', stage: 'Milestone', title: '', subtitle: '' });

  const combined = useMemo(() => {
    const items = [];
    vault.kidsSchool.forEach((k) => items.push({ id: k.id, date: k.academicYear, stage: 'Kids', title: `${k.classLevel} — ${k.schoolName}`, subtitle: `${k.totalPercentage}% • ${k.starBadge || k.board}`, auto: true }));
    vault.secondarySchool.forEach((s) => items.push({ id: s.id, date: s.academicYear, stage: 'Secondary', title: `${s.classLevel} — ${s.schoolName}`, subtitle: `${s.totalPercentage}% (${s.board})`, auto: true }));
    vault.higherSecondary.forEach((h) => items.push({ id: h.id, date: h.academicYear, stage: 'Higher Sec', title: `${h.classLevel} (${h.stream || h.board})`, subtitle: `${h.schoolName} • ${h.totalPercentage}%`, auto: true }));
    vault.graduation.forEach((g) => items.push({ id: g.id, date: g.academicYear, stage: 'College', title: `${g.degree} in ${g.branch}`, subtitle: `${g.collegeName} • CGPA ${g.cgpa}`, auto: true }));
    vault.projects.forEach((p) => items.push({ id: p.id, date: p.completionDate || 'Project', stage: 'Projects', title: p.title, subtitle: p.technologies, auto: true }));
    vault.certificates.forEach((c) => items.push({ id: c.id, date: c.issueDate || 'Certified', stage: 'Certifications', title: c.name, subtitle: c.organization, auto: true }));
    vault.internships.forEach((i) => items.push({ id: i.id, date: i.startDate || 'Internship', stage: 'Internships', title: `${i.designation} @ ${i.company}`, subtitle: i.type, auto: true }));
    vault.jobs.forEach((j) => items.push({ id: j.id, date: j.startDate || 'Job', stage: 'Employment', title: `${j.designation} @ ${j.company}`, subtitle: j.type, auto: true }));
    vault.achievements.forEach((a) => items.push({ id: a.id, date: a.date || 'Award', stage: 'Achievements', title: a.title, subtitle: a.issuer, auto: true }));
    (vault.customTimeline || []).forEach((ct) => items.push({ ...ct, auto: false }));
    return items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [vault]);

  const stages = ['All', 'Kids', 'Secondary', 'Higher Sec', 'College', 'Projects', 'Certifications', 'Internships', 'Employment', 'Achievements', 'Milestone'];
  const filtered = combined.filter((i) => stageFilter === 'All' || i.stage === stageFilter);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = { ...form, id: form.id || genId('tl') };
    const next = form.id
      ? (vault.customTimeline || []).map((x) => (x.id === form.id ? payload : x))
      : [payload, ...(vault.customTimeline || [])];
    onSaveCustomTimeline(next, `${form.id ? 'Updated' : 'Added'} timeline milestone: ${payload.title}`);
    setForm({ id: '', date: '', stage: 'Milestone', title: '', subtitle: '' });
    addToast('Timeline milestone saved!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">Visual Career Timeline</h1>
        <p className="text-sm text-slate-600 mt-1">Auto-synced chronological journey from School → College → Projects → Internships → Employment, plus custom milestones.</p>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 mt-5">
          <input value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="Year / YYYY-MM" className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Custom Milestone Title *" className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="Details / Context" className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          <button type="submit" className="sm:col-span-2 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">{form.id ? 'Update' : '+ Milestone'}</button>
        </form>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {stages.map((st) => (
          <button key={st} onClick={() => setStageFilter(st)} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${stageFilter === st ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>{st}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Clock} title="Your timeline is waiting" description="Add school records, projects, or custom milestones to see your complete career story." />
      ) : (
        <div className="relative pl-6 sm:pl-8 space-y-4 before:content-[''] before:absolute before:left-2.5 sm:before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-indigo-200">
          {filtered.map((item) => (
            <div key={item.id} className="relative bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-sm cv-card-lift">
              <span className="absolute -left-[22px] sm:-left-[26px] top-5 w-3.5 h-3.5 rounded-full bg-indigo-600 border-2 border-white shadow" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase">{item.stage}</span>
                    <span className="text-xs font-bold text-slate-400">{item.date}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 mt-1">{item.title}</h3>
                  {item.subtitle && <p className="text-xs text-slate-600 mt-0.5">{item.subtitle}</p>}
                </div>
                {!item.auto && (
                  <div className="flex gap-1">
                    <button onClick={() => setForm(item)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => onSaveCustomTimeline((vault.customTimeline || []).filter((x) => x.id !== item.id), 'Removed timeline milestone')} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 13. DIGITAL PORTFOLIO (PRIVACY CONTROLS + DUAL THEME + PRINT/PDF)
// ============================================================================
function PortfolioView({ vault, onSaveSettings, addToast }) {
  const settings = vault.portfolioSettings || {};
  const isDark = settings.theme === 'dark';
  const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://careervault.app'}/u/${settings.slug || 'profile'}`;

  const toggle = (key) => onSaveSettings({ ...settings, [key]: !settings[key] }, `Updated portfolio visibility: ${key}`);

  const copyLink = () => {
    navigator.clipboard?.writeText(shareUrl);
    addToast('Shareable portfolio link copied!', 'success');
  };

  const toggles = [
    { key: 'showKids', label: 'Kids Zone (1–8)' },
    { key: 'showSecondary', label: 'Class 9–10' },
    { key: 'showHigher', label: 'Class 11–12' },
    { key: 'showGraduation', label: 'Graduation' },
    { key: 'showSkills', label: 'Skills' },
    { key: 'showProjects', label: 'Projects' },
    { key: 'showInternships', label: 'Internships' },
    { key: 'showJobs', label: 'Jobs' },
    { key: 'showCertificates', label: 'Certificates' },
    { key: 'showAchievements', label: 'Awards' }
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Digital Portfolio Studio</h1>
            <p className="text-sm text-slate-600 mt-1">Control exactly what recruiters see, pick a theme, copy your link, or print to PDF.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => onSaveSettings({ ...settings, theme: isDark ? 'light' : 'dark' })} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800">
              Theme: {isDark ? 'Midnight Navy' : 'Executive Light'}
            </button>
            <button onClick={copyLink} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
              <Copy className="w-3.5 h-3.5" /> Copy Link
            </button>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800">
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
            <Globe className="w-3.5 h-3.5 text-indigo-600" />
            <span className="text-slate-400">careervault.app/u/</span>
            <input value={settings.slug || ''} onChange={(e) => onSaveSettings({ ...settings, slug: e.target.value.replace(/[^a-zA-Z0-9-_]/g, '') })} className="bg-transparent font-bold text-slate-800 outline-none w-32" />
          </div>
          <button onClick={() => toggle('isPublic')} className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${settings.isPublic ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
            {settings.isPublic ? '● Public Profile Active' : '○ Profile Set to Private'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {toggles.map((t) => (
            <button key={t.key} onClick={() => toggle(t.key)} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition ${
              settings[t.key] ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-500 border-slate-200'
            }`}>
              {settings[t.key] ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />} {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Public Portfolio Preview */}
      <div className={`rounded-3xl p-6 sm:p-10 border shadow-lg space-y-8 ${isDark ? 'bg-[#0B1120] text-slate-100 border-slate-800' : 'bg-white text-slate-900 border-slate-200'}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-500/20">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white text-2xl font-extrabold overflow-hidden shrink-0">
              {vault.profile.avatar ? <img src={vault.profile.avatar} alt="Avatar" className="w-full h-full object-cover" /> : (vault.profile.fullName?.[0] || 'C')}
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">{vault.profile.fullName || 'Your Name'}</h2>
              <p className={`text-sm mt-0.5 ${isDark ? 'text-indigo-300' : 'text-indigo-600'} font-semibold`}>{vault.profile.headline}</p>
              <div className={`flex flex-wrap gap-3 text-xs mt-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {vault.profile.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {vault.profile.location}</span>}
                {vault.profile.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {vault.profile.email}</span>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {vault.profile.github && <a href={vault.profile.github} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-400 text-xs font-bold flex items-center gap-1"><Github className="w-3.5 h-3.5" /> GitHub</a>}
            {vault.profile.linkedin && <a href={vault.profile.linkedin} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-400 text-xs font-bold flex items-center gap-1"><Linkedin className="w-3.5 h-3.5" /> LinkedIn</a>}
          </div>
        </div>

        {vault.profile.bio && <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{vault.profile.bio}</p>}

        {settings.showSkills && vault.skills.length > 0 && (
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-500 mb-3">Verified Skills</h3>
            <div className="flex flex-wrap gap-2">
              {vault.skills.map((s) => (
                <span key={s.id} className={`px-3 py-1 rounded-full text-xs font-bold ${isDark ? 'bg-slate-800 text-indigo-300' : 'bg-indigo-50 text-indigo-700'}`}>
                  {s.name} • {s.proficiency}
                </span>
              ))}
            </div>
          </div>
        )}

        {(settings.showJobs || settings.showInternships) && (vault.jobs.length > 0 || vault.internships.length > 0) && (
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-500 mb-3">Experience</h3>
            <div className="space-y-3">
              {[...(settings.showJobs ? vault.jobs : []), ...(settings.showInternships ? vault.internships : [])].map((e) => (
                <div key={e.id} className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200/80'}`}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-bold text-sm">{e.designation} — <span className="text-indigo-500">{e.company}</span></p>
                    <span className="text-xs opacity-60">{e.startDate} – {e.endDate || 'Present'}</span>
                  </div>
                  <p className="text-xs opacity-80 mt-1.5">{e.responsibilities}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {settings.showProjects && vault.projects.length > 0 && (
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-500 mb-3">Featured Projects</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {vault.projects.map((p) => (
                <div key={p.id} className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200/80'}`}>
                  <p className="font-bold text-sm">{p.title}</p>
                  <p className="text-xs opacity-80 mt-1">{p.description}</p>
                  <p className="text-[11px] font-semibold text-indigo-500 mt-2">{p.technologies}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-500 mb-3">Academic Journey</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {settings.showGraduation && vault.graduation.map((g) => (
              <div key={g.id} className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200/80'}`}>
                <p className="font-bold text-sm">{g.degree} — {g.branch}</p>
                <p className="text-xs opacity-75">{g.collegeName} ({g.academicYear})</p>
                <p className="text-xs font-bold text-indigo-500 mt-1">CGPA: {g.cgpa}</p>
              </div>
            ))}
            {settings.showHigher && vault.higherSecondary.map((h) => (
              <div key={h.id} className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200/80'}`}>
                <p className="font-bold text-sm">{h.classLevel} ({h.stream})</p>
                <p className="text-xs opacity-75">{h.schoolName} • {h.board}</p>
                <p className="text-xs font-bold text-indigo-500 mt-1">Score: {h.totalPercentage}%</p>
              </div>
            ))}
            {settings.showSecondary && vault.secondarySchool.map((s) => (
              <div key={s.id} className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200/80'}`}>
                <p className="font-bold text-sm">{s.classLevel}</p>
                <p className="text-xs opacity-75">{s.schoolName} • {s.board}</p>
                <p className="text-xs font-bold text-indigo-500 mt-1">Score: {s.totalPercentage}%</p>
              </div>
            ))}
            {settings.showKids && vault.kidsSchool.map((k) => (
              <div key={k.id} className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-amber-50/60 border-amber-200'}`}>
                <p className="font-bold text-sm">{k.classLevel} (Primary)</p>
                <p className="text-xs opacity-75">{k.schoolName} • {k.academicYear}</p>
                <p className="text-xs font-bold text-amber-600 mt-1">Score: {k.totalPercentage}% {k.starBadge ? `• ⭐ ${k.starBadge}` : ''}</p>
              </div>
            ))}
          </div>
        </div>

        {(settings.showCertificates || settings.showAchievements) && (vault.certificates.length > 0 || vault.achievements.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {settings.showCertificates && vault.certificates.length > 0 && (
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-500 mb-2">Certifications</h3>
                <ul className="space-y-1.5 text-xs">
                  {vault.certificates.map((c) => <li key={c.id}>• <strong>{c.name}</strong> — {c.organization}</li>)}
                </ul>
              </div>
            )}
            {settings.showAchievements && vault.achievements.length > 0 && (
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-500 mb-2">Awards & Honors</h3>
                <ul className="space-y-1.5 text-xs">
                  {vault.achievements.map((a) => <li key={a.id}>• <strong>{a.title}</strong> ({a.issuer})</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 14. AI CAREER STUDIO (6 ZERO-HALLUCINATION TOOLS)
// ============================================================================
function AIStudioView({ vault, addToast }) {
  const [selectedTool, setSelectedTool] = useState('resume');
  const [targetRole, setTargetRole] = useState(vault.profile.careerGoal || 'Full-Stack Software Engineer');
  const [existingResume, setExistingResume] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [configError, setConfigError] = useState('');

  const tools = [
    { id: 'resume', label: '1. AI Resume Builder', desc: 'Generate a clean ATS-friendly resume strictly from your saved vault records.' },
    { id: 'analysis', label: '2. Career Analysis', desc: 'Deep evaluation of your education, skills, projects, and experience.' },
    { id: 'skillgap', label: '3. Skill Gap Analysis', desc: 'Identify missing skills for your target career goal.' },
    { id: 'suggestions', label: '4. Career Suggestions', desc: 'Recommend realistic career paths grounded in your actual background.' },
    { id: 'summary', label: '5. Achievement Summary', desc: 'Craft a punchy executive summary from your verified accomplishments.' },
    { id: 'improve', label: '6. Resume Improvement', desc: 'Get actionable edits for your existing resume draft.' }
  ];

  const runAITool = async () => {
    setConfigError('');
    setOutput('');
    const apiKey = typeof window !== 'undefined' ? (window.__gemini_api_key || '') : '';
    if (!apiKey) {
      setConfigError(
        'AI API credentials are not configured in this environment. For security, API keys are never hardcoded in frontend source code. To enable live AI generation, connect your secure backend proxy or inject your Gemini/OpenAI key via server environment configuration.'
      );
      return;
    }

    setLoading(true);
    try {
      const compactProfile = {
        profile: { fullName: vault.profile.fullName, headline: vault.profile.headline, careerStage: vault.profile.careerStage, careerGoal: vault.profile.careerGoal, bio: vault.profile.bio },
        secondarySchool: vault.secondarySchool.map(({ schoolName, classLevel, board, totalPercentage }) => ({ schoolName, classLevel, board, totalPercentage })),
        higherSecondary: vault.higherSecondary.map(({ schoolName, classLevel, stream, totalPercentage }) => ({ schoolName, classLevel, stream, totalPercentage })),
        graduation: vault.graduation.map(({ collegeName, degree, branch, cgpa }) => ({ collegeName, degree, branch, cgpa })),
        skills: vault.skills.map(({ name, category, proficiency }) => ({ name, category, proficiency })),
        projects: vault.projects.map(({ title, description, technologies }) => ({ title, description, technologies })),
        internships: vault.internships.map(({ company, designation, responsibilities }) => ({ company, designation, responsibilities })),
        jobs: vault.jobs.map(({ company, designation, responsibilities }) => ({ company, designation, responsibilities })),
        certificates: vault.certificates.map(({ name, organization, issueDate }) => ({ name, organization, issueDate })),
        achievements: vault.achievements.map(({ title, issuer, description }) => ({ title, issuer, description }))
      };

      const instructions = {
        resume: 'Generate a professional ATS-ready resume using ONLY the provided JSON data.',
        analysis: 'Perform a structured Career Analysis covering strengths, portfolio depth, and next milestones.',
        skillgap: `Identify exact Skill Gaps for the target role: "${targetRole}". Provide a 30-60-90 day learning roadmap.`,
        suggestions: 'Recommend 4 realistic career roles matching the exact skills and education provided.',
        summary: 'Write a concise 4-line executive Achievement Summary highlighting real metrics and honors.',
        improve: `Review and suggest specific improvements to this existing resume text without inventing facts:\n\n${existingResume || '(No resume text pasted — evaluate the JSON profile instead.)'}`
      };

      const systemPrompt = `You are CareerVault AI Career Architect. STRICT ZERO-HALLUCINATION RULE: Never invent degrees, marks, certificates, companies, or achievements not present in the user's JSON data. If data is sparse, state what is missing honestly.\n\nTask: ${instructions[selectedTool]}\n\nUser CareerVault JSON:\n${JSON.stringify(compactProfile)}`;

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: systemPrompt }] }] })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'AI request failed');
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response returned.';
      setOutput(text);
      addToast('AI analysis completed!', 'success');
    } catch (err) {
      setConfigError(err.message || 'Unable to reach AI service.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#0B1120] text-white rounded-2xl p-6 border border-slate-800">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[11px] font-bold mb-2">
          <Sparkles className="w-3.5 h-3.5" /> Zero-Hallucination AI Guardrails Active
        </span>
        <h1 className="text-2xl font-extrabold">AI Career Studio</h1>
        <p className="text-sm text-slate-300 mt-1">6 specialized AI career tools grounded strictly in your saved CareerVault profile.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-2.5">
          {tools.map((t) => (
            <button
              key={t.id}
              onClick={() => { setSelectedTool(t.id); setConfigError(''); }}
              className={`w-full text-left p-4 rounded-2xl border transition ${
                selectedTool === t.id ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <p className="text-sm font-extrabold">{t.label}</p>
              <p className={`text-xs mt-1 ${selectedTool === t.id ? 'text-indigo-100' : 'text-slate-500'}`}>{t.desc}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-slate-900">{tools.find((t) => t.id === selectedTool)?.label}</h3>
            <button onClick={runAITool} disabled={loading} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-md">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? 'Analyzing...' : 'Run AI Tool'}
            </button>
          </div>

          {selectedTool === 'skillgap' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Career Goal</label>
              <input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="e.g. AI/ML Engineer, Product Designer" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          )}

          {selectedTool === 'improve' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Paste Existing Resume Content</label>
              <textarea rows={5} value={existingResume} onChange={(e) => setExistingResume(e.target.value)} placeholder="Paste your current resume bullets here for tailored improvement suggestions..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          )}

          {configError && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold mb-1">AI Credentials Required</p>
                <p>{configError}</p>
              </div>
            </div>
          )}

          {output ? (
            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-indigo-700 uppercase">Generated Output</span>
                <button onClick={() => { navigator.clipboard?.writeText(output); addToast('Copied AI output!', 'success'); }} className="text-xs font-bold text-slate-600 hover:text-indigo-600 flex items-center gap-1"><Copy className="w-3.5 h-3.5" /> Copy</button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-relaxed">{output}</pre>
            </div>
          ) : !configError && (
            <div className="h-56 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-center p-6 text-slate-400">
              <Sparkles className="w-8 h-8 mb-2 text-indigo-400" />
              <p className="text-sm font-semibold text-slate-600">Ready to analyze your real CareerVault records</p>
              <p className="text-xs mt-1 max-w-md">Click “Run AI Tool” above. CareerVault sends only your saved data and strictly blocks fabricated credentials.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 15. MAIN APP SHELL (14 SECTIONS + GLOBAL SEARCH + MOTION + SYNC)
// ============================================================================
export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [view, setView] = useState('landing');
  const [authMode, setAuthMode] = useState('login');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [syncStatus, setSyncStatus] = useState('synced');
  const [globalQuery, setGlobalQuery] = useState('');
  const [vault, setVault] = useState(() => createEmptyVault());
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', onConfirm: null });

  const addToast = (message, type = 'success') => {
    const id = genId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500);
  };

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        setDemoMode(false);
        setView('app');
        if (db) {
          try {
            const snap = await getDoc(doc(db, 'artifacts', appId, 'users', u.uid, 'vault', 'data'));
            if (snap.exists()) setVault({ ...createEmptyVault(u.email, u.displayName), ...snap.data() });
            else setVault(createEmptyVault(u.email || '', u.displayName || ''));
          } catch {
            setVault(createEmptyVault(u.email || '', u.displayName || ''));
          }
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const persistVault = async (nextVault, activityText = '') => {
    const updated = activityText
      ? { ...nextVault, activities: [{ id: genId('act'), text: activityText, timestamp: new Date().toISOString() }, ...(nextVault.activities || [])].slice(0, 30) }
      : nextVault;
    setVault(updated);

    if (demoMode) return;

    if (user && db) {
      setSyncStatus('syncing');
      try {
        await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'vault', 'data'), updated);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
        addToast('Failed to sync with cloud.', 'error');
      }
    } else if (user) {
      try {
        localStorage.setItem(`careervault_data_${user.uid}`, JSON.stringify(updated));
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    }
  };

  const handleLocalAuthSuccess = (localUser, isNew) => {
    setUser(localUser);
    setDemoMode(false);
    const saved = localStorage.getItem(`careervault_data_${localUser.uid}`);
    if (!isNew && saved) {
      try { setVault({ ...createEmptyVault(localUser.email, localUser.displayName), ...JSON.parse(saved) }); }
      catch { setVault(createEmptyVault(localUser.email, localUser.displayName)); }
    } else {
      const fresh = createEmptyVault(localUser.email, localUser.displayName);
      setVault(fresh);
      localStorage.setItem(`careervault_data_${localUser.uid}`, JSON.stringify(fresh));
    }
    setActiveTab('dashboard');
    setView('app');
  };

  const enterDemoMode = () => {
    setDemoMode(true);
    setVault(DEMO_VAULT_DATA);
    setActiveTab('dashboard');
    setView('app');
    addToast('Entered Demo Workspace with sample data.', 'info');
  };

  const handleLogout = async () => {
    if (auth && user) await signOut(auth);
    setUser(null);
    setDemoMode(false);
    setVault(createEmptyVault());
    setView('landing');
    addToast('Signed out safely.', 'info');
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(vault, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careervault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Vault JSON exported!', 'success');
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || typeof parsed !== 'object' || !parsed.profile) throw new Error('Invalid format');
        persistVault({ ...createEmptyVault(), ...parsed }, 'Imported Vault JSON backup');
        addToast('Vault JSON imported successfully!', 'success');
      } catch {
        addToast('Invalid CareerVault JSON file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const requestDelete = (title, message, onConfirm) => {
    setConfirmState({
      open: true,
      title,
      message,
      onConfirm: () => { onConfirm(); setConfirmState({ open: false, title: '', message: '', onConfirm: null }); }
    });
  };

  // Global Quick Search Results across all modules
  const globalResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const out = [];
    const pushIf = (label, sub, tab) => {
      if (`${label} ${sub}`.toLowerCase().includes(q)) out.push({ label, sub, tab });
    };
    vault.kidsSchool.forEach((x) => pushIf(`${x.classLevel} (${x.schoolName})`, 'Kids Zone', 'kids'));
    vault.secondarySchool.forEach((x) => pushIf(`${x.classLevel} (${x.schoolName})`, 'Secondary', 'secondary'));
    vault.higherSecondary.forEach((x) => pushIf(`${x.classLevel} (${x.schoolName})`, 'Higher Sec', 'higher'));
    vault.graduation.forEach((x) => pushIf(`${x.degree} — ${x.collegeName}`, 'Graduation', 'graduation'));
    vault.skills.forEach((x) => pushIf(x.name, `Skill • ${x.category}`, 'skills'));
    vault.projects.forEach((x) => pushIf(x.title, `Project • ${x.technologies}`, 'projects'));
    vault.internships.forEach((x) => pushIf(`${x.designation} @ ${x.company}`, 'Internship', 'internships'));
    vault.jobs.forEach((x) => pushIf(`${x.designation} @ ${x.company}`, 'Job', 'jobs'));
    vault.certificates.forEach((x) => pushIf(x.name, `Cert • ${x.organization}`, 'certificates'));
    vault.achievements.forEach((x) => pushIf(x.title, 'Award', 'certificates'));
    return out.slice(0, 8);
  }, [globalQuery, vault]);

  const navGroups = [
    {
      label: 'Overview',
      items: [
        { id: 'dashboard', label: 'Career Analytics', icon: Activity },
        { id: 'profile', label: 'My Profile', icon: User }
      ]
    },
    {
      label: 'School & College',
      items: [
        { id: 'kids', label: 'Kids Zone (1–8)', icon: Smile, badge: vault.kidsSchool.length, warm: true },
        { id: 'secondary', label: 'Secondary (9–10)', icon: BookOpen, badge: vault.secondarySchool.length },
        { id: 'higher', label: 'Higher Sec (11–12)', icon: GraduationCap, badge: vault.higherSecondary.length },
        { id: 'graduation', label: 'Graduation', icon: Award, badge: vault.graduation.length }
      ]
    },
    {
      label: 'Career & Proof',
      items: [
        { id: 'skills', label: 'Skills & Stack', icon: Cpu, badge: vault.skills.length },
        { id: 'projects', label: 'Projects', icon: FolderGit2, badge: vault.projects.length },
        { id: 'internships', label: 'Internships', icon: Rocket, badge: vault.internships.length },
        { id: 'jobs', label: 'Jobs & Work', icon: Briefcase, badge: vault.jobs.length },
        { id: 'certificates', label: 'Certs & Awards', icon: Trophy, badge: vault.certificates.length + vault.achievements.length }
      ]
    },
    {
      label: 'Showcase & AI',
      items: [
        { id: 'timeline', label: 'Career Timeline', icon: Clock },
        { id: 'portfolio', label: 'Digital Portfolio', icon: Globe },
        { id: 'ai', label: 'AI Career Studio', icon: Sparkles }
      ]
    }
  ];

  const motionStyles = (
    <style>{`
      @keyframes cvFadeUp {
        from { opacity: 0; transform: translateY(14px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes cvOrbDrift1 {
        0%, 100% { transform: translate(0px, 0px) scale(1); }
        50% { transform: translate(-22px, 18px) scale(1.08); }
      }
      @keyframes cvOrbDrift2 {
        0%, 100% { transform: translate(0px, 0px) scale(1); }
        50% { transform: translate(24px, -16px) scale(1.06); }
      }
      @keyframes cvFloat {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-6px); }
      }
      ${motionEnabled ? `
        .cv-fade-up { animation: cvFadeUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .cv-delay-1 { animation-delay: 0.06s; }
        .cv-delay-2 { animation-delay: 0.12s; }
        .cv-delay-3 { animation-delay: 0.18s; }
        .cv-orb-1 { animation: cvOrbDrift1 11s ease-in-out infinite; }
        .cv-orb-2 { animation: cvOrbDrift2 13s ease-in-out infinite; }
        .cv-float-1 { animation: cvFloat 5s ease-in-out infinite; }
        .cv-float-2 { animation: cvFloat 6s ease-in-out 0.8s infinite; }
        .cv-card-lift { transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease; }
        .cv-card-lift:hover { transform: translateY(-3px); box-shadow: 0 12px 24px -10px rgba(79, 70, 229, 0.16); }
      ` : ''}
    `}</style>
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-white">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
      </div>
    );
  }

  if (view === 'landing') {
    return (
      <>
        {motionStyles}
        <LandingPage onNavigateAuth={(m) => { setAuthMode(m); setView('auth'); }} onEnterDemo={enterDemoMode} />
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  if (view === 'auth') {
    return (
      <>
        {motionStyles}
        <AuthPage
          initialMode={authMode}
          onBackLanding={() => setView('landing')}
          onEnterDemo={enterDemoMode}
          onLocalAuthSuccess={handleLocalAuthSuccess}
          addToast={addToast}
        />
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView vault={vault} onNavigate={setActiveTab} motionEnabled={motionEnabled} />;
      case 'profile':
        return (
          <ProfileView
            vault={vault}
            onSaveProfile={(p) => persistVault({ ...vault, profile: p }, 'Updated My Profile')}
            onNavigate={setActiveTab}
            onExportJSON={handleExportJSON}
            onImportJSON={handleImportJSON}
            onLoadDemo={() => { persistVault(DEMO_VAULT_DATA, 'Loaded sample demo data'); addToast('Sample demo data loaded.', 'info'); }}
            onResetVault={() => requestDelete('Reset Vault?', 'Clear all records in your CareerVault?', () => persistVault(createEmptyVault(vault.profile.email, vault.profile.fullName), 'Reset vault'))}
            addToast={addToast}
          />
        );
      case 'kids':
        return (
          <SchoolStageView
            stage="kids"
            records={vault.kidsSchool}
            memories={vault.kidsMemories || []}
            onSaveRecords={(recs, act) => persistVault({ ...vault, kidsSchool: recs }, act)}
            onSaveMemories={(mems, act) => persistVault({ ...vault, kidsMemories: mems }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'secondary':
        return (
          <SchoolStageView
            stage="secondary"
            records={vault.secondarySchool}
            onSaveRecords={(recs, act) => persistVault({ ...vault, secondarySchool: recs }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'higher':
        return (
          <SchoolStageView
            stage="higher"
            records={vault.higherSecondary}
            onSaveRecords={(recs, act) => persistVault({ ...vault, higherSecondary: recs }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'graduation':
        return (
          <GraduationView
            records={vault.graduation}
            onSave={(recs, act) => persistVault({ ...vault, graduation: recs }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'skills':
        return (
          <SkillsView
            skills={vault.skills}
            onSave={(recs, act) => persistVault({ ...vault, skills: recs }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'projects':
        return (
          <ProjectsView
            projects={vault.projects}
            onSave={(recs, act) => persistVault({ ...vault, projects: recs }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'internships':
        return (
          <ExperienceView
            mode="internships"
            records={vault.internships}
            onSave={(recs, act) => persistVault({ ...vault, internships: recs }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'jobs':
        return (
          <ExperienceView
            mode="jobs"
            records={vault.jobs}
            onSave={(recs, act) => persistVault({ ...vault, jobs: recs }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'certificates':
        return (
          <CertificatesAchievementsView
            certificates={vault.certificates}
            achievements={vault.achievements}
            onSaveCerts={(recs, act) => persistVault({ ...vault, certificates: recs }, act)}
            onSaveAchievements={(recs, act) => persistVault({ ...vault, achievements: recs }, act)}
            onRequestDelete={requestDelete}
            addToast={addToast}
          />
        );
      case 'timeline':
        return (
          <TimelineView
            vault={vault}
            onSaveCustomTimeline={(recs, act) => persistVault({ ...vault, customTimeline: recs }, act)}
            addToast={addToast}
          />
        );
      case 'portfolio':
        return (
          <PortfolioView
            vault={vault}
            onSaveSettings={(settings, act) => persistVault({ ...vault, portfolioSettings: settings }, act)}
            addToast={addToast}
          />
        );
      case 'ai':
        return <AIStudioView vault={vault} addToast={addToast} />;
      default:
        return <DashboardView vault={vault} onNavigate={setActiveTab} motionEnabled={motionEnabled} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-slate-900">
      {motionStyles}
      {sidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-slate-950/60 z-40 lg:hidden" />}

      {/* Grouped Dark Navy Sidebar */}
      <aside className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#0B1120] text-slate-300 flex flex-col border-r border-slate-800/90 transition-transform duration-200 print:hidden ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
          <BrandLogo dark />
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((grp) => (
            <div key={grp.label}>
              <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">{grp.label}</p>
              <div className="space-y-0.5">
                {grp.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                        active
                          ? item.warm
                            ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md'
                            : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <item.icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800/80 shrink-0">
          <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800/70 hover:bg-red-950/70 text-xs font-bold text-slate-300 hover:text-red-300 transition">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {demoMode && (
          <div className="bg-amber-500 text-slate-950 text-xs font-bold px-4 py-1.5 flex items-center justify-between print:hidden">
            <span>Demo Workspace Mode — Viewing clearly labeled sample data. Changes are local to this session.</span>
            <button onClick={() => { setDemoMode(false); setAuthMode('signup'); setView('auth'); }} className="underline ml-3 shrink-0">Create Real Account →</button>
          </div>
        )}

        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3 flex-1 max-w-md relative">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-700"><Menu className="w-5 h-5" /></button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Quick search records, skills, projects..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100/80 border border-transparent focus:border-indigo-300 focus:bg-white text-xs outline-none transition"
              />
              {globalResults.length > 0 && (
                <div className="absolute left-0 right-0 top-11 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 space-y-1">
                  {globalResults.map((res, idx) => (
                    <button
                      key={idx}
                      onClick={() => { setActiveTab(res.tab); setGlobalQuery(''); }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-indigo-50 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-slate-800 truncate">{res.label}</span>
                      <span className="text-[10px] font-semibold text-indigo-600 ml-2 shrink-0">{res.sub}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              demoMode
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : syncStatus === 'error'
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}>
              <Cloud className="w-3.5 h-3.5" />
              {demoMode ? 'Demo Workspace' : syncStatus === 'syncing' ? 'Syncing...' : db ? 'Cloud Synced' : 'Local Saved'}
            </div>

            <button
              onClick={() => setMotionEnabled((m) => !m)}
              title="Toggle Motion Effects"
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                motionEnabled ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5" /> {motionEnabled ? 'Motion On' : 'Reduced'}
            </button>

            <div className="relative">
              <button onClick={() => setQuickAddOpen(!quickAddOpen)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold shadow-sm">
                <Plus className="w-3.5 h-3.5" /> Quick Add <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {quickAddOpen && (
                <div className="absolute right-0 top-11 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-50">
                  {[
                    { id: 'kids', label: 'Kids Report Card (1–8)' },
                    { id: 'secondary', label: 'Class 9–10 Marks' },
                    { id: 'higher', label: 'Class 11–12 Marks' },
                    { id: 'graduation', label: 'College Semester' },
                    { id: 'projects', label: 'New Project' },
                    { id: 'internships', label: 'New Internship' },
                    { id: 'jobs', label: 'New Job' },
                    { id: 'certificates', label: 'Certificate / Award' }
                  ].map((q) => (
                    <button key={q.id} onClick={() => { setActiveTab(q.id); setQuickAddOpen(false); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-indigo-50 text-xs font-semibold text-slate-700">
                      + {q.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button onClick={() => setActiveTab('profile')} className="w-9 h-9 rounded-xl bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center overflow-hidden">
              {vault.profile.avatar ? <img src={vault.profile.avatar} alt="User" className="w-full h-full object-cover" /> : (vault.profile.fullName?.[0] || 'U').toUpperCase()}
            </button>
          </div>
        </header>

        <main key={activeTab} className="cv-fade-up flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {renderContent()}
        </main>
      </div>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        onCancel={() => setConfirmState({ open: false, title: '', message: '', onConfirm: null })}
        onConfirm={confirmState.onConfirm}
      />
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </div>
  );
}