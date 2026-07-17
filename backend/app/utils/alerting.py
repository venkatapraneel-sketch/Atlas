"""
ATLAS Incident Alerting & Operations
Sends Slack/PagerDuty webhooks during critical pipeline or validation failures.
"""
import os
import logging
import httpx
from typing import Dict, Any, Optional

logger = logging.getLogger("atlas.alerting")

SLACK_WEBHOOK_URL = os.getenv("SLACK_WEBHOOK_URL")
PAGERDUTY_ROUTING_KEY = os.getenv("PAGERDUTY_ROUTING_KEY")

async def trigger_incident_alert(title: str, message: str, level: str = "ERROR", metadata: Optional[Dict[str, Any]] = None) -> bool:
    """
    Sends structured incident alerts to operational channels.
    """
    logger.error(f"[ALERT TRIGGERED] level={level} title='{title}' message='{message}'")
    
    success = True
    payload = {
        "text": f"*{level} Alert: {title}*\n{message}\nMetadata: {metadata or {}}"
    }

    # 1. Dispatch Slack Webhook if configured
    if SLACK_WEBHOOK_URL:
        try:
            async with httpx.AsyncClient() as client:
                r = await client.post(SLACK_WEBHOOK_URL, json=payload, timeout=5.0)
                if r.status_code != 200:
                    logger.warning(f"Failed to post to Slack: HTTP {r.status_code}")
                    success = False
        except Exception as e:
            logger.error(f"Slack webhook failed: {e}")
            success = False

    # 2. Dispatch PagerDuty Trigger if configured
    if PAGERDUTY_ROUTING_KEY and level == "CRITICAL":
        pd_payload = {
            "routing_key": PAGERDUTY_ROUTING_KEY,
            "event_action": "trigger",
            "payload": {
                "summary": f"{title}: {message}",
                "source": "atlas-backend",
                "severity": "critical",
                "custom_details": metadata or {}
            }
        }
        try:
            async with httpx.AsyncClient() as client:
                r = await client.post("https://events.pagerduty.com/v2/enqueue", json=pd_payload, timeout=5.0)
                if r.status_code != 202:
                    logger.warning(f"Failed to trigger PagerDuty: HTTP {r.status_code}")
                    success = False
        except Exception as e:
            logger.error(f"PagerDuty alert failed: {e}")
            success = False

    return success
