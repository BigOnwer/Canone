import OpenAI, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
  RateLimitError,
} from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

const DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1";
const DEFAULT_MODEL = "thinkingmachines/inkling";

let client: OpenAI | null = null;

export class AIConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIConfigurationError";
  }
}

function getClient() {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  if (!apiKey) {
    throw new AIConfigurationError(
      "Configure NVIDIA_API_KEY no ambiente do servidor para habilitar a IA.",
    );
  }

  client ??= new OpenAI({
    apiKey,
    baseURL: process.env.NVIDIA_AI_BASE_URL?.trim() || DEFAULT_BASE_URL,
    timeout: 60_000,
    maxRetries: 2,
  });

  return client;
}

export function getAIModel() {
  return process.env.NVIDIA_AI_MODEL?.trim() || DEFAULT_MODEL;
}

export async function createAIText({
  system,
  messages,
  maxTokens = 2_048,
  temperature = 0.2,
}: {
  system: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  maxTokens?: number;
  temperature?: number;
}) {
  const completionMessages: ChatCompletionMessageParam[] = [
    { role: "system", content: system },
    ...messages.map((message) => ({
      role: message.role,
      content: message.content,
    } satisfies ChatCompletionMessageParam)),
  ];

  const completion = await getClient().chat.completions.create({
    model: getAIModel(),
    messages: completionMessages,
    max_tokens: maxTokens,
    temperature,
  });

  const content = completion.choices[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("O modelo não retornou conteúdo.");
  }

  return {
    content,
    model: completion.model || getAIModel(),
    usage: completion.usage
      ? {
          promptTokens: completion.usage.prompt_tokens,
          completionTokens: completion.usage.completion_tokens,
          totalTokens: completion.usage.total_tokens,
        }
      : null,
  };
}

export function parseAIJson(value: string): unknown {
  const withoutFence = value
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(withoutFence);
  } catch {
    const firstObject = withoutFence.indexOf("{");
    const lastObject = withoutFence.lastIndexOf("}");
    if (firstObject >= 0 && lastObject > firstObject) {
      return JSON.parse(withoutFence.slice(firstObject, lastObject + 1));
    }
    throw new Error("A IA retornou uma resposta em formato inválido.");
  }
}

export function getAIErrorResponse(error: unknown) {
  if (error instanceof AIConfigurationError) {
    return { status: 503, code: "AI_NOT_CONFIGURED", message: error.message };
  }
  if (error instanceof AuthenticationError) {
    return {
      status: 503,
      code: "AI_AUTHENTICATION_FAILED",
      message: "A credencial do provedor de IA foi recusada.",
    };
  }
  if (error instanceof RateLimitError) {
    return {
      status: 429,
      code: "AI_RATE_LIMITED",
      message: "A IA atingiu o limite temporário do provedor. Tente novamente em instantes.",
    };
  }
  if (error instanceof APIConnectionTimeoutError) {
    return {
      status: 504,
      code: "AI_TIMEOUT",
      message: "A IA demorou demais para responder. Tente novamente.",
    };
  }
  if (error instanceof APIConnectionError) {
    return {
      status: 502,
      code: "AI_CONNECTION_FAILED",
      message: "Não foi possível conectar ao provedor de IA.",
    };
  }
  if (error instanceof APIError) {
    return {
      status: 502,
      code: "AI_PROVIDER_ERROR",
      message: "O provedor de IA não conseguiu processar a solicitação.",
    };
  }
  return {
    status: 500,
    code: "AI_INTERNAL_ERROR",
    message: error instanceof Error ? error.message : "Erro interno ao executar a IA.",
  };
}
