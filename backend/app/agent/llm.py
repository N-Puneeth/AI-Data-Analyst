"""The language model used by the agent. Tests pass in a fake with the same generate() method."""
from typing import NamedTuple, Optional, Type

import httpx
from google import genai
from google.genai import errors, types
from pydantic import BaseModel


class LLMError(Exception):
    """The model could not be reached or gave an unusable reply."""


class LLMReply(NamedTuple):
    text: str
    input_tokens: int = 0
    output_tokens: int = 0


class GeminiLLM:
    def __init__(self, api_key: str, model: str):
        self.model = model
        self.client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=90_000,  # milliseconds
                retry_options=types.HttpRetryOptions(attempts=3),  # busy server or rate limit
            ),
        )

    def generate(self, system: str, prompt: str, schema: Optional[Type[BaseModel]] = None) -> LLMReply:
        """Ask the model. With a schema, the reply text is JSON of that shape."""
        config = types.GenerateContentConfig(system_instruction=system)
        if schema:
            config.response_mime_type = "application/json"
            config.response_schema = schema
        try:
            response = self.client.models.generate_content(model=self.model, contents=prompt, config=config)
        except (errors.APIError, httpx.HTTPError) as e:
            raise LLMError(f"Gemini request failed: {e}") from e

        usage = response.usage_metadata
        return LLMReply(
            text=response.text or "",
            input_tokens=(usage.prompt_token_count or 0) if usage else 0,
            # Thinking tokens are billed as output tokens
            output_tokens=((usage.candidates_token_count or 0) + (usage.thoughts_token_count or 0)) if usage else 0,
        )
