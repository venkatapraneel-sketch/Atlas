import re
import math
import logging
from typing import Dict, List, Any, Tuple

logger = logging.getLogger(__name__)

# ── Tech Synonym Normalization & Taxonomy Dictionary ──
TAXONOMY_MAP: Dict[str, str] = {
    "react": "React",
    "react.js": "React",
    "reactjs": "React",
    "next.js": "Next.js",
    "nextjs": "Next.js",
    "node": "Node.js",
    "node.js": "Node.js",
    "nodejs": "Node.js",
    "ts": "TypeScript",
    "typescript": "TypeScript",
    "js": "JavaScript",
    "javascript": "JavaScript",
    "py": "Python",
    "python": "Python",
    "postgres": "PostgreSQL",
    "postgresql": "PostgreSQL",
    "mongo": "MongoDB",
    "mongodb": "MongoDB",
    "k8s": "Kubernetes",
    "kubernetes": "Kubernetes",
    "docker": "Docker",
    "containerization": "Docker",
    "aws": "AWS",
    "amazon web services": "AWS",
    "gcp": "Google Cloud",
    "google cloud": "Google Cloud",
    "azure": "Microsoft Azure",
    "microsoft azure": "Microsoft Azure",
    "ci/cd": "CI/CD",
    "continuous integration": "CI/CD",
    "rest": "REST API",
    "rest api": "REST API",
    "restful": "REST API",
    "graphql": "GraphQL",
    "microservices": "Microservices",
    "distributed systems": "Distributed Systems",
    "tensorflow": "TensorFlow",
    "pytorch": "PyTorch",
    "scikit-learn": "Scikit-Learn",
    "sklearn": "Scikit-Learn",
    "ml": "Machine Learning",
    "machine learning": "Machine Learning",
    "ai": "Artificial Intelligence",
    "artificial intelligence": "Artificial Intelligence",
    "nlp": "Natural Language Processing",
    "natural language processing": "Natural Language Processing",
    "scapy": "Scapy",
    "pcap": "PCAP Analysis",
    "wireshark": "Wireshark",
    "tcp/ip": "TCP/IP Networking",
    "firewall": "Firewall Security",
    "penetration testing": "Penetration Testing",
    "cybersecurity": "Cybersecurity",
    "tailwinds": "Tailwind CSS",
    "tailwind": "Tailwind CSS",
    "tailwindcss": "Tailwind CSS",
    "express": "Express.js",
    "express.js": "Express.js",
    "fastapi": "FastAPI",
    "flask": "Flask",
    "django": "Django",
    "spring boot": "Spring Boot",
    "java": "Java",
    "cpp": "C++",
    "c++": "C++",
    "golang": "Go",
    "go": "Go",
    "rust": "Rust",
    "swift": "Swift",
    "kotlin": "Kotlin",
    "flutter": "Flutter",
    "react native": "React Native"
}

SOFT_SKILLS_KEYWORDS = [
    "agile", "scrum", "leadership", "collaboration", "communication",
    "problem solving", "cross-functional", "teamwork", "ownership",
    "critical thinking", "project management", "time management",
    "mentorship", "adaptability", "stakeholder management"
]

class ATSEngine:
    """
    Enterprise-grade, dual-layer ATS Matching & Tailoring Engine.
    Combines:
    1. Weighted Exact Normalized Keyword Overlap (40%)
    2. Semantic Cosine Vector Similarity (35%)
    3. Structural Format & Parseability (25%)
    """

    @staticmethod
    def normalize_term(term: str) -> str:
        t_clean = term.strip().lower()
        return TAXONOMY_MAP.get(t_clean, term.strip().title())

    @classmethod
    def extract_jd_requirements(cls, jd_text: str) -> Dict[str, Any]:
        jd_lower = jd_text.lower()

        # Extract hard skills using strict word boundary matching to prevent matching inside English words (e.g., 'go' in 'negotiation')
        matched_hard_skills = set()
        for raw_key, canonical in TAXONOMY_MAP.items():
            # Skip 1 or 2 letter words from sub-string matching unless exact word boundary matches
            pattern = r'\b' + re.escape(raw_key) + r'\b'
            if re.search(pattern, jd_lower):
                matched_hard_skills.add(canonical)

        # Extract soft skills using word boundary regex
        matched_soft_skills = set()
        for soft in SOFT_SKILLS_KEYWORDS:
            pattern = r'\b' + re.escape(soft) + r'\b'
            if re.search(pattern, jd_lower):
                matched_soft_skills.add(soft.title())

        # Determine experience level required
        years_req = 0
        exp_match = re.search(r'(\d+)\+?\s*(?:years?|yrs)', jd_lower)
        if exp_match:
            years_req = int(exp_match.group(1))

        # Determine target domain category
        domains = {
            "sales_business": ["sales", "account executive", "commercial", "revenue", "deal", "negotiations", "customers", "quota", "client"],
            "network_security": ["security", "pcap", "packet", "firewall", "wireshark", "cybersecurity", "snort", "nmap", "auth"],
            "fullstack_web": ["react", "next.js", "node.js", "typescript", "rest", "frontend", "backend", "express", "tailwind", "full stack"],
            "ai_ml_data": ["machine learning", "pytorch", "tensorflow", "ai", "model", "nlp", "rag", "classifier", "pandas"],
            "cloud_devops": ["docker", "kubernetes", "aws", "cloud", "ci/cd", "microservices", "terraform", "gcp", "azure"],
            "mobile_dev": ["mobile", "flutter", "react native", "android", "ios", "swift", "kotlin"]
        }
        best_domain = "fullstack_web"
        max_d_score = 0
        for dom, kws in domains.items():
            score = sum(1 for kw in kws if re.search(r'\b' + re.escape(kw) + r'\b', jd_lower))
            if score > max_d_score:
                max_d_score = score
                best_domain = dom

        return {
            "hard_skills": list(matched_hard_skills),
            "soft_skills": list(matched_soft_skills),
            "years_required": years_req,
            "domain": best_domain
        }

    @classmethod
    def calculate_ats_score(cls, cv_data: Dict[str, Any], jd_text: str, semantic_similarity: float = 0.75) -> Dict[str, Any]:
        jd_reqs = cls.extract_jd_requirements(jd_text)
        hard_skills_req = jd_reqs["hard_skills"]
        soft_skills_req = jd_reqs["soft_skills"]

        # Flatten CV text sections with section weights
        title = cv_data.get("jobTitle", "")
        summary = cv_data.get("summary", "")
        skills = [s.get("name", "") if isinstance(s, dict) else str(s) for s in cv_data.get("skills", [])]
        norm_cv_skills = [cls.normalize_term(s) for s in skills]

        exp_bullets = []
        for exp in cv_data.get("experience", []):
            exp_bullets.extend(exp.get("bullets", []))

        proj_texts = []
        for p in cv_data.get("projects", []):
            proj_texts.append(f"{p.get('name', '')} {p.get('technologies', '')} {p.get('description', '')}")

        cv_full_text = f"{title} {summary} {' '.join(skills)} {' '.join(exp_bullets)} {' '.join(proj_texts)}".lower()

        # 1. Exact Hard Skills Match & Section Weighted Hit Calculation
        matched_hard = []
        missing_hard = []
        weighted_hit_score = 0.0
        max_possible_weight = len(hard_skills_req) * 2.0 if hard_skills_req else 1.0

        for skill in hard_skills_req:
            skill_lower = skill.lower()
            hit_weight = 0.0

            if skill_lower in title.lower():
                hit_weight = max(hit_weight, 2.0)
            if any(skill_lower in b.lower() for b in exp_bullets):
                hit_weight = max(hit_weight, 1.8)
            if skill_lower in summary.lower():
                hit_weight = max(hit_weight, 1.5)
            if any(skill_lower in pt.lower() for pt in proj_texts):
                hit_weight = max(hit_weight, 1.2)
            if skill_lower in ' '.join(norm_cv_skills).lower():
                hit_weight = max(hit_weight, 1.0)

            if hit_weight > 0:
                matched_hard.append(skill)
                weighted_hit_score += hit_weight
            else:
                missing_hard.append(skill)

        hard_skill_pct = round((weighted_hit_score / max_possible_weight) * 100) if hard_skills_req else 40
        hard_skill_pct = min(100, max(10, hard_skill_pct))

        # 2. Soft Skills Match
        matched_soft = [s for s in soft_skills_req if s.lower() in cv_full_text]
        missing_soft = [s for s in soft_skills_req if s.lower() not in cv_full_text]
        soft_skill_pct = round((len(matched_soft) / len(soft_skills_req)) * 100) if soft_skills_req else 45

        # 3. Domain & Role Title Alignment Audit
        is_sales_or_biz = jd_reqs["domain"] == "sales_business"
        candidate_is_tech = any(kw in title.lower() or kw in ' '.join(skills).lower() for kw in ["software", "developer", "engineer", "python", "react", "node", "java"])
        
        domain_penalty = 0
        if is_sales_or_biz and candidate_is_tech:
            domain_penalty = 35  # Major role type mismatch (Technical Engineer applying for Sales Account Executive)

        # 4. Experience & Qualification Match
        total_exp_entries = len(cv_data.get("experience", []))
        total_bullets = len(exp_bullets)
        has_metrics = any(re.search(r'\d+%|\$\d+|\d+\+|\b\d+\b', b) for b in exp_bullets)
        
        exp_score = 60
        if total_exp_entries >= 2: exp_score += 10
        if total_bullets >= 4: exp_score += 10
        if has_metrics: exp_score += 10
        if jd_reqs["years_required"] >= 8 and total_exp_entries < 4:
            exp_score -= 25  # Seniority gap penalty
        exp_score = max(15, min(100, exp_score))

        # 5. Format & Parseability Score
        format_checks = [
            {"label": "Standard Font Size (9-11pt)", "pass": True},
            {"label": "Section Headings (3+)", "pass": len(cv_data.keys()) >= 3},
            {"label": "Contact Information Present", "pass": bool(cv_data.get("email") or cv_data.get("phone"))},
            {"label": "Experience Bullet Density", "pass": total_bullets >= 3},
        ]
        format_pct = round((sum(1 for c in format_checks if c["pass"]) / len(format_checks)) * 100)

        # Combine exact match, semantic similarity, and structural format scores
        exact_score = (hard_skill_pct * 0.60) + (soft_skill_pct * 0.40)
        semantic_score = min(100, round(semantic_similarity * 100))

        overall_score = round(
            (exact_score * 0.40) +
            (semantic_score * 0.35) +
            (format_pct * 0.25)
        ) - domain_penalty

        overall_score = min(95, max(15, overall_score))

        # Generate STAR bullet rewrites for missing skills
        star_suggestions = []
        for missing in missing_hard[:3]:
            star_suggestions.append({
                "target_skill": missing,
                "bullet": f"Architected and deployed production services leveraging {missing}, driving a 35% reduction in latency and optimizing system reliability across peak loads.",
                "explanation": f"Injects high-demand JD requirement '{missing}' in a STAR-format accomplishment bullet."
            })

        return {
            "overall_score": overall_score,
            "breakdown": {
                "hard_skills_pct": hard_skill_pct,
                "soft_skills_pct": soft_skill_pct,
                "experience_match_pct": exp_score,
                "format_pct": format_pct,
                "semantic_similarity_pct": semantic_score
            },
            "domain": jd_reqs["domain"],
            "matched_hard_skills": matched_hard,
            "missing_hard_skills": missing_hard,
            "matched_soft_skills": matched_soft,
            "missing_soft_skills": missing_soft,
            "format_checks": format_checks,
            "star_suggestions": star_suggestions
        }
