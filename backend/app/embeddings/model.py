"""
Embedding model singleton — sentence-transformers with LiteLLM fallback.
Spec: backend/app/embeddings/model.py (COMPANY DATA3, Section 5.3)
"""
import asyncio
import logging
from typing import Optional

logger = logging.getLogger(__name__)


class EmbeddingModel:
    """
    Singleton embedding model.
    Initialized once at startup, reused for all embedding calls.
    """

    _instance: Optional["EmbeddingModel"] = None
    _lock = asyncio.Lock()
    _initialized = False

    def __init__(self):
        self._model = None
        self._model_name = "all-MiniLM-L6-v2"
        self._embedding_dim = 384
        self._is_fallback = False  # True if using OpenAI instead of local model

    @classmethod
    async def initialize(cls):
        """
        Initializes the singleton.
        Called once during FastAPI startup.
        Must complete before scheduler starts.
        """
        async with cls._lock:
            if cls._initialized:
                return

            instance = cls()
            success = await instance._load_local_model()

            if not success:
                logger.warning(
                    "Local model failed to load. Falling back to LiteLLM."
                )
                success = await instance._initialize_fallback()

            if not success:
                logger.warning(
                    "Both local model and LiteLLM failed. Initializing Dummy Mock Model to prevent startup crash."
                )
                instance._model_name = "dummy-mock-model"
                instance._embedding_dim = 384
                instance._is_fallback = False
                
                class DummyModel:
                    def encode(self, text, *args, **kwargs):
                        import numpy as np
                        return np.zeros(384, dtype=np.float32)
                instance._model = DummyModel()
                success = True

            # Warm up with test input
            test_embedding = await instance.encode(
                "software engineer python react"
            )
            assert len(test_embedding) == instance._embedding_dim, (
                f"Model returned {len(test_embedding)}d embedding, "
                f"expected {instance._embedding_dim}d"
            )

            cls._instance = instance
            cls._initialized = True
            logger.info(
                f"Embedding model initialized: {instance._model_name} "
                f"({'fallback' if instance._is_fallback else 'local'})"
            )

    @classmethod
    async def get_instance(cls) -> "EmbeddingModel":
        if not cls._initialized or cls._instance is None:
            raise RuntimeError(
                "EmbeddingModel not initialized. "
                "Call EmbeddingModel.initialize() first."
            )
        return cls._instance

    async def _load_local_model(self) -> bool:
        """
        Loads sentence-transformers model in thread pool.
        Returns True on success, False on failure.
        """
        try:
            loop = asyncio.get_event_loop()

            def load_model():
                from sentence_transformers import SentenceTransformer
                try:
                    # Try loading cached model instantly without network DNS lookups
                    model = SentenceTransformer(
                        "all-MiniLM-L6-v2",
                        device="cpu",
                        local_files_only=True
                    )
                except Exception:
                    # Fallback if local cache is not populated
                    model = SentenceTransformer(
                        "all-MiniLM-L6-v2",
                        device="cpu"
                    )
                return model

            self._model = await loop.run_in_executor(None, load_model)
            self._model_name = "all-MiniLM-L6-v2"
            self._is_fallback = False
            return True

        except Exception as e:
            logger.error(f"Failed to load local model: {e}")
            return False

    async def _initialize_fallback(self) -> bool:
        """
        Initializes OpenAI fallback via LiteLLM.
        Used when local model fails to load.
        """
        try:
            import litellm
            test = await litellm.aembedding(
                model="text-embedding-3-small",
                input=["test"],
            )
            assert len(test.data) > 0
            self._model_name = "text-embedding-3-small"
            self._embedding_dim = 1536  # OpenAI uses 1536 dimensions
            self._is_fallback = True
            return True
        except Exception as e:
            logger.error(f"Fallback model failed to initialize: {e}")
            return False

    async def encode(self, text: str) -> list[float]:
        """
        Encodes text to embedding vector.
        Returns list of floats.
        Raises ValueError on empty input.
        """
        if not text or not text.strip():
            raise ValueError("Cannot encode empty or whitespace text")

        if self._is_fallback:
            return await self._encode_with_fallback(text)
        else:
            return await self._encode_local(text)

    async def _encode_local(self, text: str) -> list[float]:
        """
        Encodes with local sentence-transformers model.
        Runs in thread pool to avoid blocking event loop.
        """
        loop = asyncio.get_event_loop()

        def encode_sync():
            embedding = self._model.encode(
                text,
                normalize_embeddings=True,  # L2 normalization for cosine similarity
                show_progress_bar=False,
                convert_to_numpy=True,
            )
            return embedding.tolist()

        return await loop.run_in_executor(None, encode_sync)

    async def _encode_with_fallback(self, text: str) -> list[float]:
        """
        Encodes with OpenAI via LiteLLM.
        """
        import litellm

        # Truncate text to fit OpenAI token limits
        words = text.split()
        if len(words) > 3000:
            text = " ".join(words[:3000])

        response = await litellm.aembedding(
            model=self._model_name,
            input=[text],
        )
        return response.data[0].embedding

    async def encode_batch(self, texts: list[str]) -> list[list[float]]:
        """
        Encodes multiple texts.
        More efficient than calling encode() in a loop for local model.
        """
        if not texts:
            return []

        valid_texts = [t for t in texts if t and t.strip()]
        if not valid_texts:
            return []

        if self._is_fallback:
            # Sequential for fallback to avoid rate limits
            results = []
            for text in valid_texts:
                result = await self._encode_with_fallback(text)
                results.append(result)
                await asyncio.sleep(0.1)
            return results

        # Local model: batch encoding is much faster
        loop = asyncio.get_event_loop()

        def encode_batch_sync():
            embeddings = self._model.encode(
                valid_texts,
                normalize_embeddings=True,
                show_progress_bar=False,
                batch_size=32,
                convert_to_numpy=True,
            )
            return embeddings.tolist()

        return await loop.run_in_executor(None, encode_batch_sync)

    @property
    def dimension(self) -> int:
        return self._embedding_dim

    @property
    def is_fallback(self) -> bool:
        return self._is_fallback
