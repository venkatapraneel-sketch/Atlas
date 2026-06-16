from abc import ABC, abstractmethod
from typing import Tuple, Dict, Any
from app.schemas.matching import CandidateIntelligence, JobIntelligence, AlgorithmConfig

class BaseEngine(ABC):
    def __init__(self, config: AlgorithmConfig):
        self.config = config

    @abstractmethod
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        """
        Evaluate the candidate against the job.
        Returns a tuple of (score, details_dict).
        The score should be between 0.0 and 100.0.
        """
        pass
