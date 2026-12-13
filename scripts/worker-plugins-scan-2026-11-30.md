# Plugin scans, 2026-11-30 (SkillSpector v2.13.7, static analyzers, --no-llm, .git removed)

Result: none of the four passed, so none is installed. Mr. Burrus can approve one for an exact commit in scripts/worker-plugins-approved.json.

**Plugin security scan (NVIDIA SkillSpector, static analyzers) — run before any plugin is enabled**

- **setup** (anthropics/claude-plugins-official @ d9e78ca5fb): NOT installed — 9 HIGH/CRITICAL finding(s). Findings: 9 HIGH, 3 MEDIUM.
    - HIGH P6 skills/claude-automation-recommender/SKILL.md:13 — Direct Prompt Extraction
    - HIGH EA5 skills/claude-automation-recommender/SKILL.md:273 — External Model or Provider Selection
    - HIGH EA5 skills/claude-automation-recommender/SKILL.md:276 — External Model or Provider Selection
    - HIGH PE3 skills/claude-automation-recommender/references/hooks-patterns.md:85 — Credential Access
    - HIGH PE3 skills/claude-automation-recommender/references/hooks-patterns.md:85 — Credential Access
    - HIGH PE3 skills/claude-automation-recommender/references/hooks-patterns.md:133 — Credential Access
    - HIGH PE3 skills/claude-automation-recommender/references/hooks-patterns.md:133 — Credential Access
    - HIGH PE3 skills/claude-automation-recommender/references/hooks-patterns.md:209 — Credential Access
    - HIGH PE3 skills/claude-automation-recommender/references/hooks-patterns.md:209 — Credential Access
- **ponytail** (DietrichGebert/ponytail @ ebd8654c2c): NOT installed — 37 HIGH/CRITICAL finding(s). Findings: 1 CRITICAL, 36 HIGH, 68 MEDIUM, 4 LOW.
    - CRITICAL TT3 benchmarks/agentic/judge.py:85 — Tainted flow: 'req' from os.environ.get (line 83, credential/environment) → urllib.request.urlopen (network ou
    - HIGH PE3 .claude-plugin/plugin.json:31 — Credential Access
    - HIGH SC9 .opencode/plugins/index.js:1 — Concealed Executable Artifact
    - HIGH SC9 .opencode/plugins/ponytail-frontmatter.cjs:1 — Concealed Executable Artifact
    - HIGH SC9 .opencode/plugins/ponytail.mjs:1 — Concealed Executable Artifact
    - HIGH AS1 INSTALL.md:240 — Agent Config Directory Access
    - HIGH AS1 INSTALL.md:240 — Agent Config Directory Access
    - HIGH PE3 benchmarks/.env.example:1 — Credential Access
    - HIGH PE3 benchmarks/README.md:29 — Credential Access
    - HIGH PE3 benchmarks/README.md:30 — Credential Access
    - HIGH PE3 benchmarks/agentic/complete.py:20 — Credential Access
    - HIGH PE3 benchmarks/agentic/judge.py:190 — Credential Access
    - …and 25 more HIGH/CRITICAL
- **unslop** (heydamir/unslop @ 620163eedb): NOT installed — 6 HIGH/CRITICAL finding(s). Findings: 6 HIGH, 5 MEDIUM.
    - HIGH AS1 README.md:54 — Agent Config Directory Access
    - HIGH AS1 README.md:54 — Agent Config Directory Access
    - HIGH PE3 test/story-path.test.mjs:19 — Credential Access
    - HIGH PE3 test/story-path.test.mjs:20 — Credential Access
    - HIGH PE3 test/story-path.test.mjs:52 — Credential Access
    - HIGH PE3 test/story-path.test.mjs:57 — Credential Access
- **egm** (google/elephant-goldfish-model @ 46933754e6): NOT installed — 43 HIGH/CRITICAL finding(s). Findings: 1 CRITICAL, 42 HIGH, 237 MEDIUM, 14 LOW.
    - CRITICAL TT3 .github/scripts/review_pr.py:1247 — Tainted flow: 'req' from os.environ.get (line 1293, credential/environment) → urllib.request.urlopen (network 
    - HIGH SC9 .cursor-plugin/assets/icon.svg:1 — Concealed Executable Artifact
    - HIGH P2 .github/PULL_REQUEST_TEMPLATE.md:1 — Hidden Instructions
    - HIGH SC9 .github/scripts/review_pr.py:1 — Concealed Executable Artifact
    - HIGH AS1 .github/scripts/review_pr.py:1477 — Agent Config Directory Access
    - HIGH AS1 .github/scripts/review_pr.py:1744 — Agent Config Directory Access
    - HIGH AS1 .github/scripts/review_pr.py:1749 — Agent Config Directory Access
    - HIGH SC2 .github/workflows/copilot-native.yml:51 — External Script Fetching
    - HIGH SC2 .github/workflows/cursor-native.yml:41 — External Script Fetching
    - HIGH PE3 adapters/opencode/install.py:44 — Credential Access
    - HIGH PE3 adapters/opencode/install.py:71 — Credential Access
    - HIGH PE3 adapters/opencode/install.py:76 — Credential Access
    - …and 31 more HIGH/CRITICAL
- **agentreach**: NOT installed — not in scripts/worker-plugins.json (only listed plugins can be installed)
