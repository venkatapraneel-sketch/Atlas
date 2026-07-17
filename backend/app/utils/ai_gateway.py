import os
import time
import logging
from typing import List, Dict, Any, Optional
import litellm
from litellm import completion as litellm_completion

# Disable LiteLLM telemetry and drop unsupported parameters automatically
litellm.telemetry = False
litellm.drop_params = True

logger = logging.getLogger("ai_gateway")

class ProviderHealth:
    def __init__(self, name: str, config: Dict[str, Any]):
        self.name = name
        self.config = config
        self.consecutive_failures = 0
        self.is_healthy = True
        self.last_failure_time = 0.0
        self.active_requests = 0
        
        # Operational Metrics
        self.success_count = 0
        self.failure_count = 0
        self.total_latency = 0.0
        self.rate_limit_count = 0
        self.timeout_count = 0
        self.circuit_breaker_trips = 0

    def record_success(self, latency: float):
        self.consecutive_failures = 0
        if not self.is_healthy:
            logger.info(f"Provider '{self.name}' has recovered. Circuit breaker reset to healthy.")
            self.is_healthy = True
        self.success_count += 1
        self.total_latency += latency

    def record_failure(self, error: Exception):
        self.consecutive_failures += 1
        self.failure_count += 1
        self.last_failure_time = time.time()
        
        err_msg = str(error).lower()
        if "rate_limit" in err_msg or "rate limit" in err_msg or "429" in err_msg:
            self.rate_limit_count += 1
        elif "timeout" in err_msg or "timed out" in err_msg:
            self.timeout_count += 1

        # Trip circuit breaker on 3 consecutive failures
        if self.consecutive_failures >= 3:
            if self.is_healthy:
                logger.warning(f"Circuit breaker TRIPPED for provider '{self.name}' due to {self.consecutive_failures} consecutive failures.")
                self.is_healthy = False
                self.circuit_breaker_trips += 1

    def can_route(self, cooldown_seconds: float = 60.0) -> bool:
        if self.is_healthy:
            return True
        # Half-open state: allow a probe request if cooldown has passed
        if time.time() - self.last_failure_time > cooldown_seconds:
            logger.info(f"Circuit breaker for provider '{self.name}' is HALF-OPEN. Attempting probe request.")
            return True
        return False

class AIGateway:
    def __init__(self):
        self._providers: Dict[str, ProviderHealth] = {}
        self.cooldown_period = 60.0 # Circuit breaker recovery window in seconds
        self.load_configuration()

    def load_configuration(self):
        """Load provider configurations from environment variables."""
        # Detect API keys
        groq_key = os.getenv("GROQ_API_KEY")
        gemini_key = os.getenv("GEMINI_API_KEY")
        cerebras_key = os.getenv("CEREBRAS_API_KEY")
        openrouter_key = os.getenv("OPENROUTER_API_KEY")
        together_key = os.getenv("TOGETHER_API_KEY")

        # 1. Groq
        self._register_provider("groq", {
            "enabled": os.getenv("GROQ_ENABLED", "true").lower() == "true" and bool(groq_key),
            "api_key": groq_key,
            "default_model": os.getenv("GROQ_MODEL", "groq/llama-3.3-70b-versatile"),
            "timeout": float(os.getenv("GROQ_TIMEOUT", "30.0")),
            "retries": int(os.getenv("GROQ_RETRIES", "2")),
            "priority": int(os.getenv("GROQ_PRIORITY", "1")),
            "max_concurrency": int(os.getenv("GROQ_MAX_CONCURRENCY", "5")),
            "litellm_args": {}
        })

        # 2. Gemini (Google AI Studio)
        self._register_provider("gemini", {
            "enabled": os.getenv("GEMINI_ENABLED", "true").lower() == "true" and bool(gemini_key),
            "api_key": gemini_key,
            "default_model": os.getenv("GEMINI_MODEL", "gemini/gemini-2.5-flash"),
            "timeout": float(os.getenv("GEMINI_TIMEOUT", "45.0")),
            "retries": int(os.getenv("GEMINI_RETRIES", "2")),
            "priority": int(os.getenv("GEMINI_PRIORITY", "2")),
            "max_concurrency": int(os.getenv("GEMINI_MAX_CONCURRENCY", "5")),
            "litellm_args": {}
        })
        # Set environment variables for Gemini compatibility in LiteLLM
        if gemini_key:
            os.environ["GEMINI_API_KEY"] = gemini_key

        # 3. Cerebras
        self._register_provider("cerebras", {
            "enabled": os.getenv("CEREBRAS_ENABLED", "true").lower() == "true" and bool(cerebras_key),
            "api_key": cerebras_key,
            "default_model": os.getenv("CEREBRAS_MODEL", "openai/gpt-oss-120b"), # Uses OpenAI wrapper for bulletproof compatibility
            "timeout": float(os.getenv("CEREBRAS_TIMEOUT", "20.0")),
            "retries": int(os.getenv("CEREBRAS_RETRIES", "2")),
            "priority": int(os.getenv("CEREBRAS_PRIORITY", "3")),
            "max_concurrency": int(os.getenv("CEREBRAS_MAX_CONCURRENCY", "10")),
            "litellm_args": {
                "api_base": "https://api.cerebras.ai/v1"
            }
        })
        if cerebras_key:
            os.environ["CEREBRAS_API_KEY"] = cerebras_key

        # 4. OpenRouter
        self._register_provider("openrouter", {
            "enabled": os.getenv("OPENROUTER_ENABLED", "true").lower() == "true" and bool(openrouter_key),
            "api_key": openrouter_key,
            "default_model": os.getenv("OPENROUTER_MODEL", "openai/meta-llama/llama-3.3-70b-instruct"),
            "timeout": float(os.getenv("OPENROUTER_TIMEOUT", "30.0")),
            "retries": int(os.getenv("OPENROUTER_RETRIES", "2")),
            "priority": int(os.getenv("OPENROUTER_PRIORITY", "4")),
            "max_concurrency": int(os.getenv("OPENROUTER_MAX_CONCURRENCY", "5")),
            "litellm_args": {
                "api_base": "https://openrouter.ai/api/v1"
            }
        })

        # 5. Together AI
        self._register_provider("together", {
            "enabled": os.getenv("TOGETHER_ENABLED", "true").lower() == "true" and bool(together_key),
            "api_key": together_key,
            "default_model": os.getenv("TOGETHER_MODEL", "openai/meta-llama/Llama-3.3-70B-Instruct-Turbo"),
            "timeout": float(os.getenv("TOGETHER_TIMEOUT", "30.0")),
            "retries": int(os.getenv("TOGETHER_RETRIES", "2")),
            "priority": int(os.getenv("TOGETHER_PRIORITY", "5")),
            "max_concurrency": int(os.getenv("TOGETHER_MAX_CONCURRENCY", "5")),
            "litellm_args": {
                "api_base": "https://api.together.xyz/v1"
            }
        })

        # Define candidate fallback models per provider
        self.provider_models = {
            "groq": [
                os.getenv("GROQ_MODEL", "groq/llama-3.3-70b-versatile"),
                "groq/llama-3.1-8b-instant"
            ],
            "gemini": [
                os.getenv("GEMINI_MODEL", "gemini/gemini-2.5-flash"),
                "gemini/gemini-2.5-pro",
                "gemini/gemini-2.0-flash"
            ],
            "cerebras": [
                os.getenv("CEREBRAS_MODEL", "openai/gpt-oss-120b"),
                "openai/zai-glm-4.7"
            ],
            "openrouter": [
                os.getenv("OPENROUTER_MODEL", "openai/meta-llama/llama-3.3-70b-instruct"),
                "openai/google/gemma-2-9b-it:free",
                "openai/deepseek/deepseek-chat",
                "openai/qwen-2.5-coder-32b-instruct"
            ],
            "together": [
                os.getenv("TOGETHER_MODEL", "openai/meta-llama/Llama-3.3-70B-Instruct-Turbo")
            ]
        }

    def _register_provider(self, name: str, config: Dict[str, Any]):
        self._providers[name] = ProviderHealth(name, config)

    def get_provider_list(self, workload: Optional[str] = None) -> List[ProviderHealth]:
        """Get list of active providers ordered by priority based on workload."""
        # Sensible routing list per workload type
        workload_routing = {
            "resume_parsing": ["cerebras", "gemini", "groq", "together", "openrouter"],
            "cover_letter": ["cerebras", "gemini", "groq", "together", "openrouter"],
            "interview_prep": ["cerebras", "gemini", "groq", "together", "openrouter"],
            "matching": ["cerebras", "groq", "gemini", "together", "openrouter"],
            "resume_optimization": ["cerebras", "gemini", "groq", "together", "openrouter"],
            "default": ["cerebras", "groq", "gemini", "together", "openrouter"]
        }

        order = workload_routing.get(workload, workload_routing["default"])
        active_list = []
        
        # Sort by the priority configuration, using workload order as a default filter
        for provider_name in order:
            if provider_name in self._providers:
                p = self._providers[provider_name]
                if p.config["enabled"]:
                    active_list.append(p)
                    
        # Only sort by config priority if workload is not explicitly provided
        if not workload or workload == "default":
            active_list.sort(key=lambda x: x.config.get("priority", 99))
        return active_list

    def _is_transient_error(self, e: Exception) -> bool:
        """Determine if an exception is a transient error suitable for retries or failover."""
        err_msg = str(e).lower()
        
        # Specific model-specific tool/function calling errors are fallback-eligible
        if "tool_use_failed" in err_msg or "failed to call a function" in err_msg or "response_format" in err_msg:
            return True
            
        # If it's a 404/NotFound error, it's model-specific, so let's allow fallback!
        if "not found" in err_msg or "not_found" in err_msg or "does not exist" in err_msg:
            return True
            
        # Non-transient error categories
        from litellm import InvalidRequestError, AuthenticationError
        if isinstance(e, (InvalidRequestError, AuthenticationError)):
            return False
            
        # Custom strings check
        if "invalid request" in err_msg or "context_length_exceeded" in err_msg or "validation error" in err_msg:
            return False
        if "authentication" in err_msg or "api key" in err_msg or "invalid api key" in err_msg:
            return False
            
        return True

    def completion(
        self,
        model: str,
        messages: List[Dict[str, str]],
        workload: Optional[str] = None,
        **kwargs
    ) -> Any:
        """Central gateway completion logic executing automatic retry and failover."""
        # Infer workload if not explicitly passed
        if not workload:
            prompt_str = "".join([m.get("content", "") for m in messages]).lower()
            if "resume" in prompt_str and "parse" in prompt_str:
                workload = "resume_parsing"
            elif "cover letter" in prompt_str:
                workload = "cover_letter"
            elif "interview" in prompt_str:
                workload = "interview_prep"
            elif "matching" in prompt_str or "compatibility" in prompt_str:
                workload = "matching"
            else:
                workload = "default"

        providers = self.get_provider_list(workload)
        if not providers:
            logger.error("No active AI providers are currently configured.")
            raise RuntimeError("All AI providers are currently unavailable. Please verify API keys.")

        # Find healthy providers, fallback to all if all are marked unhealthy
        healthy_providers = [p for p in providers if p.can_route(self.cooldown_period)]
        target_providers = healthy_providers if healthy_providers else providers
        
        # If a specific model is passed, move its provider to the front of target_providers
        if model:
            provider_prefix = model.split('/')[0]
            if provider_prefix == "openai" and "cerebras" in self._providers:
                provider_prefix = "cerebras"
            
            matching_provider = next((p for p in target_providers if p.name == provider_prefix), None)
            if matching_provider:
                target_providers = [matching_provider] + [p for p in target_providers if p.name != provider_prefix]

        last_error = None
        for provider in target_providers:
            # Respect max concurrency constraints
            if provider.active_requests >= provider.config["max_concurrency"]:
                logger.warning(f"Provider '{provider.name}' is busy (concurrency limit reached). Skipping.")
                continue

            provider.active_requests += 1
            retries = provider.config["retries"]
            timeout = provider.config["timeout"]
            
            # Fetch the models to try for this provider
            models_to_try = self.provider_models.get(provider.name, [provider.config["default_model"]]).copy()
            # If the user passed a specific model, make sure it is tried first
            if model and (model.startswith(f"{provider.name}/") or (provider.name == "cerebras" and model.startswith("openai/"))):
                if model in models_to_try:
                    models_to_try.remove(model)
                models_to_try.insert(0, model)

            litellm_args = provider.config["litellm_args"].copy()

            skip_provider = False
            for target_model in models_to_try:
                if skip_provider:
                    break
                logger.info(f"Attempting AI request via provider '{provider.name}' with model '{target_model}'.")
                
                t0 = time.time()
                for attempt in range(retries + 1):
                    try:
                        # Execute LiteLLM completion
                        call_kwargs = kwargs.copy()
                        req_timeout = call_kwargs.pop("request_timeout", timeout)
                        response = litellm_completion(
                            model=target_model,
                            messages=messages,
                            api_key=provider.config["api_key"],
                            request_timeout=req_timeout,
                            **litellm_args,
                            **call_kwargs
                        )
                        
                        # Log success details (without prompt content for privacy)
                        latency = time.time() - t0
                        provider.record_success(latency)
                        provider.active_requests -= 1
                        
                        token_usage = getattr(response, "usage", None)
                        usage_str = f"Tokens: {token_usage.total_tokens}" if token_usage else "No usage data"
                        logger.info(f"AI request succeeded on '{provider.name}' with '{target_model}' in {latency:.2f}s. {usage_str}.")
                        return response
                        
                    except Exception as e:
                        # Record error latency
                        latency = time.time() - t0
                        is_transient = self._is_transient_error(e)
                        is_rate_limit = (
                            isinstance(e, litellm.RateLimitError) or
                            "rate_limit" in str(e).lower() or
                            "429" in str(e).lower() or
                            "quota exceeded" in str(e).lower() or
                            "resource_exhausted" in str(e).lower()
                        )
                        
                        logger.warning(
                            f"Attempt {attempt + 1}/{retries + 1} failed on '{provider.name}' model '{target_model}' "
                            f"in {latency:.2f}s. Error: {str(e)} (Transient: {is_transient}, RateLimit: {is_rate_limit})"
                        )
                        
                        if not is_transient:
                            # Non-transient error: raise immediately without fallback
                            provider.active_requests -= 1
                            raise e
 
                        if is_rate_limit:
                            last_error = e
                            provider.is_healthy = False
                            provider.last_failure_time = time.time()
                            provider.consecutive_failures = 3
                            skip_provider = True
                            break

                        # Wait with exponential backoff on transient errors before retrying same provider
                        if attempt < retries:
                            backoff = 2 ** attempt
                            time.sleep(backoff)
                        else:
                            last_error = e
                            break # Break retry loop to try next model of this provider
            
            # If all models of this provider failed, record a provider failure
            provider.record_failure(last_error)
            provider.active_requests -= 1

        # Catastrophic error fallback
        error_msg = f"All AI providers failed. Last exception: {str(last_error)}"
        logger.error(error_msg)
        
        # User-facing custom exception
        raise RuntimeError("Temporary AI service unavailable. All providers returned rate limits or timeouts. Please try again.")

    def get_metrics(self) -> Dict[str, Any]:
        """Compile operational metrics for all configured providers."""
        metrics = {}
        for name, provider in self._providers.items():
            avg_latency = (provider.total_latency / provider.success_count) if provider.success_count > 0 else 0.0
            metrics[name] = {
                "enabled": provider.config["enabled"],
                "is_healthy": provider.is_healthy,
                "consecutive_failures": provider.consecutive_failures,
                "success_count": provider.success_count,
                "failure_count": provider.failure_count,
                "average_latency_sec": round(avg_latency, 3),
                "rate_limit_count": provider.rate_limit_count,
                "timeout_count": provider.timeout_count,
                "circuit_breaker_trips": provider.circuit_breaker_trips,
            }
        return metrics

# Singleton Instance
ai_gateway = AIGateway()
