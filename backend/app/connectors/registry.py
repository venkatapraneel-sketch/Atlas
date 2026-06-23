from typing import Dict, Type, Optional
from app.connectors.base import ATSConnector
from app.connectors.greenhouse.connector import GreenhouseConnector
from app.connectors.lever.connector import LeverConnector
from app.connectors.ashby.connector import AshbyConnector
from app.connectors.workday.connector import WorkdayConnector
from app.connectors.successfactors.connector import SuccessFactorsConnector
from app.connectors.darwinbox.connector import DarwinboxConnector
from app.connectors.custom_api.connector import CustomCareerPageConnector
from app.connectors.smartrecruiters.connector import SmartRecruitersConnector
from app.connectors.public_apis.connector import PublicApisConnector

CONNECTOR_CLASSES: Dict[str, Type[ATSConnector]] = {
    "greenhouse": GreenhouseConnector,
    "lever": LeverConnector,
    "ashby": AshbyConnector,
    "workday": WorkdayConnector,
    "successfactors": SuccessFactorsConnector,
    "darwinbox": DarwinboxConnector,
    "smartrecruiters": SmartRecruitersConnector,
    "public_apis": PublicApisConnector,
    "custom": CustomCareerPageConnector,
    "custom_api": CustomCareerPageConnector,
    "custom_rss": CustomCareerPageConnector,
    "custom_json": CustomCareerPageConnector,
}

def get_connector(platform: str) -> Optional[ATSConnector]:
    """Retrieve and instantiate a connector class by platform name."""
    cls = CONNECTOR_CLASSES.get(platform.lower())
    if cls:
        return cls()
    return None
