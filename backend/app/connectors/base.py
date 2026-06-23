from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
from dataclasses import dataclass, asdict

@dataclass  
class ConnectorHealthReport:
    connector_id: str
    status: str                     # "healthy" | "degraded" | "dead"
    last_check: float
    avg_response_ms: float
    success_rate_7d: float
    jobs_fetched_7d: int
    last_error: Optional[str]

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)

@dataclass
class RawJob:
    external_id: str
    title: str
    company_name: str
    url: str
    locations: List[str]
    description: str
    date_posted: int                # Unix timestamp
    ats_source: str
    ats_company_slug: str
    employment_type: str
    experience_level: str
    sponsors_visa: Optional[bool]
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    salary_currency: Optional[str] = None
    remote_status: Optional[str] = None
    country: Optional[str] = None   # Critical for global/India filters

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)

from enum import Enum

class ConnectorCapability(str, Enum):
    SINGLE_COMPANY = "single_company"
    BATCH_COMPANIES = "batch_companies"
    KEYWORD_SEARCH = "keyword_search"
    LOCATION_FILTER = "location_filter"
    DATE_FILTER = "date_filter"
    FULL_DESCRIPTION = "full_description"
    SALARY_DATA = "salary_data"
    REMOTE_FLAG = "remote_flag"
    PAGINATION = "pagination"

class ComplianceClassification(str, Enum):
    UNRESTRICTED = "unrestricted"
    ATTRIBUTION_REQUIRED = "attribution_required"
    RATE_LIMITED = "rate_limited"
    REGISTERED_ACCESS = "registered_access"
    TERMS_RESTRICTED = "terms_restricted"
    GOVERNMENT_OPEN_DATA = "government_open_data"
    UNKNOWN = "unknown"

class ATSConnector(ABC):
    # Class configuration attributes matching spec Section 5.3
    connector_name: str = "generic"
    connector_version: str = "1.0.0"
    capabilities: List[ConnectorCapability] = []
    compliance: ComplianceClassification = ComplianceClassification.UNKNOWN
    rate_limit_per_second: float = 1.0
    rate_limit_per_day: Optional[int] = None
    supports_regions: List[str] = ["global"]
    requires_api_key: bool = False
    supports_pagination: bool = False
    max_results_per_call: int = 100
    
    @abstractmethod
    async def discover_companies(self) -> List[Dict[str, Any]]:
        """
        Auto-discover companies available on this ATS platform.
        Returns list of company metadata dicts:
        [{
            "name": str,
            "website": Optional[str],
            "ats_slug": str,
            ...
        }]
        """
        pass
    
    @abstractmethod
    async def discover_jobs(
        self, 
        company_slug: str,
        since_timestamp: Optional[int] = None     # For incremental sync
    ) -> List[RawJob]:
        """
        Fetch all open jobs for a specific company.
        If since_timestamp provided, only return jobs newer than that timestamp.
        """
        pass
    
    @abstractmethod
    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """
        Transform RawJob into ATLAS normalized job dict.
        """
        pass
    
    @abstractmethod
    async def health(self) -> ConnectorHealthReport:
        """
        Check the health of this connector.
        """
        pass
    
    @abstractmethod
    def supports_incremental_sync(self) -> bool:
        """
        Returns True if this connector supports fetching only new/changed jobs.
        """
        pass
