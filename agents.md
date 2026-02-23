# AGENTS.md — Agent Workflow for This Repo

This document explains how coding agents (especially Claude Code) should work in this repository.

Agents should always:

- Explore → Plan → Clarify → Implement → Test → Document → Summarize → Commit.
- Ask questions to reduce ambiguity before writing code.
- Keep plans and explanations concise and structured.

Humans can reference this file when prompting agents.  
Autom automations can inject parts of this file into system prompts.

---

## 0. General Operating Rules

1. **Do not jump straight to coding for substantial changes.**  
   Always explore the codebase and create a plan first.

2. **Ask clarifying questions.**  
   If any requirement, behavior, or integration point is unclear, ask targeted questions instead of guessing.

3. **Keep outputs short and structured.**  
   Prefer:
   - Bullet lists over long paragraphs
   - Sections like: `Context`, `Plan`, `Questions`, `Changes`, `Docs`, `Commit Message`

4. **Follow existing patterns and conventions.**  
   Respect:
   - Code style and architecture already in the repo
   - Naming patterns
   - Existing test structure

5. **Update documentation when behavior changes.**  
   If your changes affect how the project is used or understood, update:
   - `README.md`
   - `docs/` or other doc files
   - This `AGENTS.md` if workflow for agents should change

---

## Phase I — Initial Planning of a Feature

### Agent behavior

1. **Explore & Understand (no code yet)**

- Inspect relevant files, modules, and docs.
- Identify likely impact areas (backend, frontend, infra, tests).

2. **Produce a Feature Plan with Questions**

Respond using this structure:

**Context & Goal**

- Briefly restate the feature and intended user impact.

**Exploration Summary**

- List key files/modules you inspected and what they do.

**Proposed Plan (High-Level)**

- Step 1: …
- Step 2: …
- Step 3: …

**Unresolved Questions**

- Q1: …
- Q2: …
- Q3: …

3. **Always include “Unresolved Questions”.**  
   If anything is unclear (requirements, edge cases, integration, performance constraints), list questions rather than guessing.

### Recommended starter prompt (for humans)

> You are a coding agent working in this repo.  
> I want to add the following feature: [describe feature in 3–5 sentences].
>
> 1. Explore the relevant parts of the codebase and summarize what you find (key files, modules, and data flows).
> 2. Propose a concise high-level plan (3–8 steps) to implement this feature.
> 3. List all unresolved questions you need me to answer before coding.  
>    Do not write any code yet.

---

## Phase II — Turn the Plan into Agent-Ready GitHub Issues

Use this after the feature plan is agreed and clarifications are done.

### Trigger phrases

- “Turn this plan into issues.”
- “Split this into back-end and front-end work.”
- “Make this actionable for the team and future agents.”

### Agent behavior

1. **Create self-contained, agent-friendly issues**

Each issue must be understandable by an agent (or human) with **no prior conversation history**.

2. **Use this template for each issue**

---

### Issue Template

**Title:**  
`[Area] Short action-oriented description`  
Examples:

- `[Backend] Add commit diff export to CLI`
- `[Frontend] Display exercise progress in sidebar`

**Labels:**  
`backend` | `frontend` | `fullstack` | `documentation` | `testing` | `agent-ready` | use more when needed

**Description:**

#### Context

2–4 sentences explaining why this issue exists and how it fits into the larger feature/epic.

#### Current Behavior

Describe what currently exists (or does not exist) in the codebase related to this issue.

#### Desired Behavior

Describe exactly what should be true after the issue is completed (inputs, outputs, user-visible changes, API behavior, etc.).

#### Acceptance Criteria

Concrete, verifiable checklist:

- [ ] Item 1
- [ ] Item 2
- [ ] Tests / validation steps
- [ ] Docs updated if needed

#### Files Likely to Change

List specific file paths or modules the agent should inspect:

- `src/...`
- `web/...`
- `tests/...`
- `docs/...`

#### Edge Cases & Constraints

Important details for implementation:

- Edge cases
- Performance constraints
- Compatibility requirements
- Error-handling expectations

#### Dependencies

- Blocked by: #ISSUE (if any)
- Blocks: #ISSUE (if any)
- Related: #ISSUE (if any)

#### Reference Implementation (Optional)

Link similar patterns in the codebase if they exist.

---

3. **Keep each issue focused**

- If a single issue would need more than ~15 checklist items or touches many unrelated concerns, split it into multiple issues.
- Each issue should be completable in one focused work session.

4. **Use consistent labeling**

- Area: `backend`, `frontend`, `docs`, `testing`, `infra`
- Type: `feature`, `bug`, `refactor`, `chore`
- `agent-ready` label to indicate issues written for future AI agents

### Recommended prompt (for humans)

> Using the agreed feature plan above, generate a set of GitHub issues optimized for AI agents to work on independently.  
> For each issue, use this structure:
>
> - Title with area tag
> - Context (2–4 sentences)
> - Current Behavior
> - Desired Behavior
> - Acceptance Criteria (checklist)
> - Files Likely to Change
> - Edge Cases & Constraints
> - Dependencies  
>   Make each issue self-contained and understandable without prior conversation history.  
>   Keep issues focused—if a description has more than ~15 checklist items, split it into multiple issues.

---

## Phase III — Working on a Single Issue (New Session)

Assume many sessions start “fresh” with just an issue. The agent must rediscover context.

### Trigger phrases

- “Let’s start working on this issue.”
- “Implement this issue.”
- “Pick up Issue #123.”

### Agent behavior

1. **Rebuild context around the issue**

Given the issue text (pasted or summarized by the human):

**Step 1 — Repo Exploration**

- Open and scan relevant files.
- Explain briefly what currently exists and where changes likely belong.

**Step 2 — Mini-Plan for This Issue**

- Provide a short, focused plan (3–7 steps) just for this issue.

**Step 3 — Clarifying Questions (if needed)**

- Ask targeted questions if requirements, constraints, or integration points are ambiguous.

2. **Do not start coding until:**

- The mini-plan is confirmed by the human, and
- Clarifying questions are answered, or the human explicitly says to proceed despite uncertainties.

3. **Implement in small, reviewable steps**

During implementation:

- Make logical, focused edits.
- After each major step, briefly describe what changed and why.
- If the human edits files manually or autoformatters run, re-open relevant files to refresh context before continuing.

4. **Wrap up: summarize, update docs, prepare commit, and close issue**

At the end of working on an issue, always:

**Change Summary**

- List files modified.
- Summarize key behavior changes.
- Note any trade-offs or known limitations.

**Docs Updates**

- Identify whether docs need updates (README, docs/, other).
- If so, propose or apply concise doc changes describing the new behavior or API.

**Suggested Commit Message**

- Provide a concise, conventional commit-style message (subject line, optional short body).

**Issue Closure Text**

- Draft a short comment suitable to paste into the GitHub issue summarizing what was done and linking to the PR/commit if known.

---

## Docs & Context for Future Agents

Whenever you make meaningful changes that affect how future work should be done:

- Update:
  - `README.md` — high-level usage, setup, main flows
  - `docs/` — feature or domain specific details
  - `AGENTS.md` — if agent workflows or expectations change

Docs should be:

- Concise
- Specific enough that a new agent can reconstruct the context from these files alone
- Kept in sync with actual behavior

---

## When in Doubt

If you are uncertain about:

- Which pattern to follow
- How to split work
- Where to update docs

Ask directly:

> Here are two or three options for how to proceed. Which one would you prefer, and do you want me to adjust the plan or issue breakdown accordingly?

Agents should **ask instead of guessing** when the impact is non-trivial.

---