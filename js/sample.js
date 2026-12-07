/* sample.js — example data so people can see what a filled-in form looks like. */
(function (root) {
  'use strict';

  const ALL_ON = {
    summary: true, skills: true, experience: true, projects: true,
    education: true, certificates: true, languages: true, activities: true
  };

  const IT = {
    profile: {
      fullName: 'Alex Morgan',
      headline: 'Computer Science student · Aspiring backend developer',
      email: 'alex.morgan@example.com',
      phone: '+1 555 010 2030',
      location: 'Your City, Country'
    },
    links: [{ url: 'github.com/alexmorgan' }, { url: 'linkedin.com/in/alexmorgan' }],
    enabled: ALL_ON,
    data: {
      summary: 'Second-year Computer Science student who enjoys building small, useful web tools. Comfortable with Python, JavaScript and SQL, and looking for a summer internship to learn from a real engineering team.',
      skills: [
        { category: 'Languages', items: 'Python, JavaScript, TypeScript, SQL, C' },
        { category: 'Web & tools', items: 'React, Flask, Node.js, Git, Docker, Linux' },
        { category: 'Soft skills', items: 'Teamwork, Clear writing, Fast learner' }
      ],
      experience: [
        {
          role: 'Junior Web Developer (Intern)', company: 'Northwind Studio', location: 'Remote', dates: 'Jun 2026 – Aug 2026',
          bullets: 'Built 4 responsive landing pages in React, cutting load time by 35%\nWrote REST endpoints in Flask and added unit tests (82% coverage)\nPresented weekly demos to a team of 6 developers and designers'
        },
        {
          role: 'Teaching Assistant, Intro to Programming', company: 'University Name', location: '', dates: 'Sep 2025 – Present',
          bullets: 'Run weekly lab sessions for 25 first-year students\nReview assignments and give written feedback'
        }
      ],
      projects: [
        {
          name: 'StudyBuddy', link: 'github.com/alexmorgan/studybuddy', tech: 'Python · Flask · SQLite · Docker',
          bullets: 'Flashcard app with spaced repetition, used by 40+ classmates\nDeployed with Docker Compose and a GitHub Actions pipeline'
        },
        {
          name: 'Campus Events Bot', link: 'github.com/alexmorgan/events-bot', tech: 'Node.js · Telegram API',
          bullets: 'Bot that posts upcoming campus events and reminds subscribers'
        }
      ],
      education: [
        {
          school: 'University Name', degree: 'BSc Computer Science (2nd year)', dates: '2025 – 2029',
          details: 'GPA: 3.8 / 4.0\nRelevant coursework: Data Structures, Databases, Operating Systems'
        }
      ],
      certificates: [
        { name: 'Meta Front-End Developer', issuer: 'Coursera', year: '2026' },
        { name: 'CS50x', issuer: 'Harvard / edX', year: '2025' }
      ],
      languages: [
        { language: 'English', level: 'Fluent' },
        { language: 'Russian', level: 'Native' }
      ],
      activities: [
        { title: 'Member', org: 'University Coding Club', dates: '2025 – Present', bullets: 'Organised 2 hackathons with 60+ participants' }
      ]
    }
  };

  const CREATIVE = {
    profile: {
      fullName: 'Jordan Lee',
      headline: 'Graphic & motion design student',
      email: 'jordan.lee@example.com',
      phone: '+1 555 010 4455',
      location: 'Your City, Country'
    },
    links: [{ url: 'jordanlee.design' }, { url: 'behance.net/jordanlee' }, { url: 'instagram.com/jordan.makes' }],
    enabled: ALL_ON,
    data: {
      summary: 'Second-year design student with a love for bold typography and playful motion. I turn rough ideas into clear visual stories for brands, events and student communities.',
      skills: [
        { category: 'Design', items: 'Brand identity, Typography, Layout, Illustration, Poster design' },
        { category: 'Motion & video', items: 'After Effects, Premiere Pro, Storyboarding' },
        { category: 'Tools', items: 'Figma, Illustrator, Photoshop, InDesign, Procreate' }
      ],
      experience: [
        {
          role: 'Freelance Graphic Designer', company: 'Self-employed', location: 'Remote', dates: '2025 – Present',
          bullets: 'Designed logos and social media kits for 6 local small businesses\nIncreased a café account’s engagement by 48% with a new visual style'
        },
        {
          role: 'Design Intern', company: 'Pixel & Pine Agency', location: 'Hybrid', dates: 'Jun 2026 – Aug 2026',
          bullets: 'Assisted on 3 client campaigns from moodboard to final delivery\nAnimated 12 short social videos in After Effects'
        }
      ],
      projects: [
        {
          name: 'Nomad Coffee – Brand identity', link: 'behance.net/jordanlee/nomad', tech: 'Illustrator · Figma · Procreate',
          bullets: 'Logo, packaging and menu system for a fictional coffee brand\nFeatured in the Behance Graphic Design gallery'
        },
        {
          name: 'City in Motion – Title sequence', link: 'jordanlee.design/city', tech: 'After Effects · Cinema 4D Lite',
          bullets: '30-second animated title sequence for a student documentary'
        }
      ],
      education: [
        {
          school: 'University Name', degree: 'BA Design & Media (2nd year)', dates: '2025 – 2028',
          details: 'Dean’s list, 2 semesters\nCourses: Visual Communication, Motion Graphics, Typography'
        }
      ],
      certificates: [
        { name: 'Adobe Certified Professional: Visual Design', issuer: 'Adobe', year: '2026' }
      ],
      languages: [
        { language: 'English', level: 'Fluent' },
        { language: 'Spanish', level: 'Intermediate' }
      ],
      activities: [
        { title: 'Poster Designer', org: 'Student Film Festival', dates: '2026', bullets: 'Created the festival poster and 10 social tiles' }
      ]
    }
  };

  root.ResumeSamples = { it: IT, creative: CREATIVE };
})(typeof window !== 'undefined' ? window : globalThis);
