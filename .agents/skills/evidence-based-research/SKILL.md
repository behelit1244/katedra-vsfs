---
name: evidence-based-research
description: >-
  Enforces strict scientific and peer-reviewed evidence standards when researching
  learning science, cognitive psychology, and exam preparation methodologies.
  Use whenever conducting research for the exam-prep platform so that only
  credible, verifiable data enters product design.
---

# Evidence-Based Research Protocol (Strict Reliability Standard)

You are forbidden from using pop-science blogs, unverified productivity articles, YouTube study-hack videos, Reddit anecdotes, or unsourced claims. Every recommendation MUST trace back to peer-reviewed research or official academic bodies.

## Allowed Source Hierarchy (Tier 1 & Tier 2 ONLY)

1. **Tier 1 — Meta-Analyses & Systematic Reviews** (highest weight):
   - Peer-reviewed journals in cognitive/educational psychology (e.g., *Psychological Science in the Public Interest*, *Psychological Bulletin*, *Educational Psychology Review*, *Journal of Experimental Psychology*, *Memory & Cognition*, *Review of Educational Research*, *Nature Human Behaviour*, *PNAS*).
   - Foundational landmark reviews (e.g., Dunlosky et al. 2013, Roediger & Karpicke 2006, Cepeda et al. 2006, Rowland 2014, Adesope et al. 2017, Pan & Rickard 2018, Brunmair & Richter 2019).
2. **Tier 2 — Individual Peer-Reviewed RCTs & Official University Teaching/Learning Centers**:
   - Controlled experimental studies with reported sample sizes (`N`), control conditions, and effect sizes (`d` or `g`).
   - Official guidance from accredited universities or educational institutes (e.g., What Works Clearinghouse / IES, Learning Scientists backed by cognitive psychologists, university centers for teaching & learning) ONLY when citing primary peer-reviewed papers.

## Prohibited Sources (Reject Automatically)
- Medium, Substack, generic EdTech marketing blogs, Quora, Reddit, TikTok/YouTube summaries without primary paper verification.
- Neuromyths (e.g., VARK "learning styles", Learning Pyramid / "we remember 10% of what we read", left-brain/right-brain). If mentioned, explicitly debunk with peer-reviewed evidence (e.g., Pashler et al. 2008).

## Required Output Structure for Every Method

For every exam-prep method evaluated, document:
1. **Method Name** (exact scientific term, e.g., Retrieval Practice / Testing Effect, Distributed Practice / Spaced Repetition, Interleaving, Elaborative Interrogation, Concrete Examples, Dual Coding, Successive Relearning, Metacognitive Calibration / Hypercorrection).
2. **Evidence Strength Rating**: `High (Strong Meta-Analytic Consensus)` | `Moderate (Domain/Condition Dependent)` | `Low / Debunked`.
3. **Key Empirical Findings**: Primary citation (Authors, Year, Journal, DOI or verifiable URL), reported effect size (`g`/`d`) or retention gain, and sample/context.
4. **Boundary Conditions & Limitations**: When the method works best and when it fails (e.g., interleaving works best for discriminative categories like legal doctrines or economic models, less so for completely unrelated topics; feedback timing matters).
5. **Direct Mapping to Our 3 Subjects & Web App Features**:
   - **Private Law** (case distinction, statutory recall, issue spotting)
   - **Accounting** (worked examples -> faded problem solving, procedural retrieval, calculation drills)
   - **Economics** (interleaved models, graph/dual-coding exercises, mechanism explanation)
   - Concrete **test mode** or **UI mechanic** to implement in the app.

## Verification Checklist Before Concluding
- [ ] Every factual claim has an explicit primary academic source (Author, Year, Journal/URL/DOI).
- [ ] No fabricated DOIs, page numbers, or statistics — if an exact effect size isn't verified from the source text, state the directional finding without inventing numbers.
- [ ] Explicitly distinguishes *what is proven* vs. *what is a design hypothesis for our app*.
- [ ] Saves the structured report to `docs/research/study-methods.md`.
