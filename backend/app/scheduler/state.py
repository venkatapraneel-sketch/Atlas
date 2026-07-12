"""
Scheduler state singleton — shared across all scheduler modules.
Spec: backend/app/scheduler/state.py (COMPANY DATA3, Section 1.3)
"""
import asyncio
from dataclasses import dataclass, field
from typing import Optional


@dataclass
class SchedulerState:
    """
    Single source of truth for scheduler runtime state.
    Shared across all scheduler components.
    """
    is_running: bool = False
    is_paused: bool = False

    # Current cycle statistics
    current_cycle_id: Optional[str] = None
    current_cycle_started_at: Optional[float] = None
    current_cycle_companies_queued: int = 0
    current_cycle_companies_processed: int = 0
    current_cycle_jobs_inserted: int = 0
    current_cycle_errors: int = 0

    # Lifetime statistics (since last restart)
    total_crawls_completed: int = 0
    total_jobs_inserted: int = 0
    total_errors: int = 0

    # Active crawl tracking — prevents duplicate crawls for same company
    active_crawls: set = field(default_factory=set)
    active_crawls_lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    def is_company_being_crawled(self, canonical_id: str) -> bool:
        return canonical_id in self.active_crawls

    async def mark_crawl_started(self, canonical_id: str):
        async with self.active_crawls_lock:
            self.active_crawls.add(canonical_id)

    async def mark_crawl_finished(self, canonical_id: str):
        async with self.active_crawls_lock:
            self.active_crawls.discard(canonical_id)


# Singleton — shared across all scheduler modules
scheduler_state = SchedulerState()
