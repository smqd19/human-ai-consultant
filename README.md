<p align="center">
  <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/TailwindCSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="TailwindCSS" />
</p>

<h1 align="center">Human-AI Consultant</h1>

<p align="center">
  <strong>AI-powered consulting web app — Next.js frontend with Python API backend for intelligent consulting conversations and product analysis</strong>
</p>

---

## Overview

A full-stack AI consultant application that combines a Next.js frontend with a Python backend to deliver AI-powered consulting conversations. Features product analysis, visit tracking, and a sidebar-based navigation system.

## Architecture

```
Frontend (Next.js)          Backend (Python)
├── pages/                  ├── api/
│   ├── index.tsx           │   ├── index.py
│   ├── product.tsx         │   └── server.py
│   └── visits/             │
├── components/             │
│   └── Sidebar.tsx         │
└── styles/                 │
```

## Quick Start

```bash
git clone https://github.com/smqd19/human-ai-consultant.git
cd human-ai-consultant

# Frontend
npm install
npm run dev          # http://localhost:3000

# Backend
pip install -r requirements.txt
python api/server.py
```

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js, TypeScript, TailwindCSS |
| Backend | Python, FastAPI |
| Deployment | Vercel |