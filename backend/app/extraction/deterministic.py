"""
Deterministic skill/intelligence extractor — pattern-matching fallback.
Spec: backend/app/extraction/deterministic.py (COMPANY DATA3, Section 4.5)
"""
import re
from typing import Optional, TYPE_CHECKING

if TYPE_CHECKING:
    from app.extraction.extractor import JobIntelligence


class DeterministicExtractor:
    """
    Extracts job intelligence without LLM.
    Uses pattern matching and keyword lists.
    Less accurate than LLM but never fails.
    Used as fallback when LLM is unavailable.
    """

    PROGRAMMING_LANGUAGES = {
        "python", "javascript", "typescript", "java",
        "go", "golang", "rust", "c++", "c#", "ruby",
        "php", "swift", "kotlin", "scala", "r",
        "matlab", "julia", "elixir", "haskell",
        "lua", "perl", "dart", "groovy",
    }

    FRAMEWORKS = {
        "react", "vue", "angular", "next.js", "nextjs",
        "nuxt", "svelte", "fastapi", "django", "flask",
        "spring", "express", "node.js", "nodejs",
        "rails", "laravel", "asp.net", "gin",
        "fiber", "actix", "axum", "nest.js", "nestjs",
    }

    ML_TOOLS = {
        "pytorch", "tensorflow", "keras", "scikit-learn",
        "sklearn", "xgboost", "lightgbm", "hugging face",
        "huggingface", "transformers", "langchain",
        "openai", "anthropic", "llm", "bert", "gpt",
        "stable diffusion", "diffusers", "ray",
        "mlflow", "wandb", "weights & biases",
    }

    CLOUD_DEVOPS = {
        "aws", "gcp", "azure", "kubernetes", "k8s",
        "docker", "terraform", "ansible", "jenkins",
        "github actions", "gitlab ci", "circleci",
        "datadog", "grafana", "prometheus", "elasticsearch",
        "kafka", "rabbitmq", "redis", "celery",
    }

    DATA_TOOLS = {
        "sql", "postgresql", "mysql", "mongodb",
        "bigquery", "snowflake", "databricks", "spark",
        "dbt", "airflow", "luigi", "pandas", "numpy",
        "tableau", "powerbi", "looker", "metabase",
    }

    ALL_SKILLS = (
        PROGRAMMING_LANGUAGES |
        FRAMEWORKS |
        ML_TOOLS |
        CLOUD_DEVOPS |
        DATA_TOOLS
    )

    SENIORITY_PATTERNS = {
        "intern": [
            r"\bintern\b", r"\binternship\b",
            r"\bstudent\b", r"\bcoop\b",
        ],
        "entry": [
            r"\bjunior\b", r"\bentry.level\b",
            r"\b0.2 years\b", r"\bnew.grad\b",
            r"\bgraduate\b", r"\bfresh\b",
        ],
        "mid": [
            r"\bmid.level\b", r"\b2.5 years\b",
            r"\b3.5 years\b",
        ],
        "senior": [
            r"\bsenior\b", r"\bsr\.\b",
            r"\b5\+.years\b", r"\b5-\d+ years\b",
        ],
        "staff": [r"\bstaff\b"],
        "principal": [r"\bprincipal\b"],
        "lead": [r"\blead\b", r"\btech lead\b"],
        "manager": [
            r"\bmanager\b", r"\bengineering manager\b"
        ],
    }

    DOMAIN_SIGNALS = {
        "backend": [
            "api", "server", "backend", "microservices",
            "database", "rest", "graphql",
        ],
        "frontend": [
            "frontend", "ui", "ux", "react", "vue",
            "angular", "css", "html", "browser",
        ],
        "ml_ai": [
            "machine learning", "deep learning",
            "neural network", "model", "training",
            "inference", "llm", "nlp", "computer vision",
        ],
        "data": [
            "data engineer", "data scientist",
            "analytics", "pipeline", "etl",
            "warehouse", "sql", "spark",
        ],
        "devops": [
            "devops", "sre", "reliability",
            "kubernetes", "deployment", "ci/cd",
            "infrastructure",
        ],
        "security": [
            "security", "cybersecurity", "penetration",
            "vulnerability", "soc", "siem",
        ],
    }

    def extract(
        self,
        title: str,
        description: str,
    ) -> "JobIntelligence":
        """
        Extracts intelligence using pattern matching.
        Always returns a result — never raises.
        """
        from app.extraction.extractor import JobIntelligence

        full_text = f"{title} {description}".lower()

        # Extract skills
        found_skills = []
        for skill in self.ALL_SKILLS:
            pattern = r'\b' + re.escape(skill) + r'\b'
            if re.search(pattern, full_text, re.IGNORECASE):
                found_skills.append(skill)

        # Split into required vs preferred
        required_skills, preferred_skills = (
            self._classify_skills(found_skills, description)
        )

        seniority = self._detect_seniority(title, description)
        domain = self._detect_domain(title, description)
        exp_min, exp_max = self._extract_experience_years(description)
        remote = self._detect_remote_policy(description)

        return JobIntelligence(
            required_skills=required_skills[:30],
            preferred_skills=preferred_skills[:20],
            tech_stack=found_skills[:40],
            seniority_level=seniority,
            experience_years_min=exp_min,
            experience_years_max=exp_max,
            education_required=self._detect_education(description),
            domain=domain,
            remote_policy=remote,
            visa_sponsorship=self._detect_visa(description),
            employment_type=self._detect_employment_type(title, description),
            salary_min=None,
            salary_max=None,
            salary_currency=None,
        )

    def _classify_skills(
        self,
        skills: list,
        description: str,
    ) -> tuple:
        desc_lower = description.lower()

        required_section = re.search(
            r'(required|must.have|essential|minimum).*?'
            r'(?=preferred|nice.to.have|bonus|$)',
            desc_lower,
            re.DOTALL | re.IGNORECASE
        )

        required_text = (
            required_section.group(0)
            if required_section
            else ""
        )

        required = []
        preferred = []

        for skill in skills:
            pattern = r'\b' + re.escape(skill) + r'\b'
            if required_text and re.search(pattern, required_text, re.IGNORECASE):
                required.append(skill)
            else:
                preferred.append(skill)

        return required, preferred

    def _detect_seniority(
        self,
        title: str,
        description: str,
    ) -> Optional[str]:
        title_lower = title.lower()
        desc_lower = description.lower()

        # Title is more reliable than description
        for level, patterns in self.SENIORITY_PATTERNS.items():
            for pattern in patterns:
                if re.search(pattern, title_lower, re.IGNORECASE):
                    return level

        # Fall back to first 500 chars of description
        for level, patterns in self.SENIORITY_PATTERNS.items():
            for pattern in patterns:
                if re.search(pattern, desc_lower[:500], re.IGNORECASE):
                    return level

        return None

    def _detect_domain(
        self,
        title: str,
        description: str,
    ) -> Optional[str]:
        full_text = f"{title} {description[:1000]}".lower()

        domain_scores = {}
        for domain, signals in self.DOMAIN_SIGNALS.items():
            score = sum(1 for signal in signals if signal in full_text)
            if score > 0:
                domain_scores[domain] = score

        if not domain_scores:
            return None

        return max(domain_scores, key=domain_scores.get)

    def _extract_experience_years(
        self,
        description: str,
    ) -> tuple:
        patterns = [
            r'(\d+)\+?\s*(?:to|-)\s*(\d+)\s*years?',
            r'(\d+)\+\s*years?',
            r'minimum\s+(\d+)\s*years?',
            r'at\s+least\s+(\d+)\s*years?',
        ]

        for pattern in patterns:
            match = re.search(pattern, description, re.IGNORECASE)
            if match:
                groups = match.groups()
                if len(groups) >= 2 and groups[1]:
                    return float(groups[0]), float(groups[1])
                elif groups[0]:
                    return float(groups[0]), None

        return None, None

    def _detect_education(self, description: str) -> Optional[str]:
        desc_lower = description.lower()
        if "phd" in desc_lower or "doctorate" in desc_lower:
            return "phd"
        if "master" in desc_lower or "m.s." in desc_lower:
            return "masters"
        if ("bachelor" in desc_lower or "b.s." in desc_lower
                or "b.tech" in desc_lower or "b.e." in desc_lower):
            return "bachelors"
        return None

    def _detect_remote_policy(self, description: str) -> Optional[str]:
        desc_lower = description.lower()
        if "fully remote" in desc_lower:
            return "remote"
        if "hybrid" in desc_lower:
            return "hybrid"
        if "remote" in desc_lower:
            return "remote"
        if "on-site" in desc_lower or "onsite" in desc_lower:
            return "onsite"
        return None

    def _detect_visa(self, description: str) -> Optional[bool]:
        desc_lower = description.lower()
        if ("will sponsor" in desc_lower or
                "visa sponsorship" in desc_lower or
                "h1b" in desc_lower or "h-1b" in desc_lower):
            return True
        if ("no sponsorship" in desc_lower or
                "must be authorized" in desc_lower or
                "must be eligible to work" in desc_lower):
            return False
        return None

    def _detect_employment_type(
        self,
        title: str,
        description: str,
    ) -> Optional[str]:
        full = f"{title} {description}".lower()
        if "intern" in full:
            return "internship"
        if "contract" in full:
            return "contract"
        if "part-time" in full or "part time" in full:
            return "part_time"
        return "full_time"
