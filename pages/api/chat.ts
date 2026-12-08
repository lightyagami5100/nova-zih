import { DEFAULT_SYSTEM_PROMPT, DEFAULT_TEMPERATURE } from '@/utils/app/const';
import { OllamaError, OllamaStream } from '@/utils/server';
import { resolveOllamaHost } from '@/utils/server/ollamaHost';

import { ChatApiMessage, ChatBody } from '@/types/chat';

export const config = {
  runtime: 'edge',
};

const handler = async (req: Request): Promise<Response> => {
  try {
    const body = (await req.json()) as ChatBody;
    const { model, system, messages, options, prompt, images, ollamaHost } = body;

    if (!model) {
      return new Response(
        JSON.stringify({
          error: 'Model Required',
          message: 'Please select an installed Ollama model before sending a message.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const host = resolveOllamaHost(req, ollamaHost);
    const systemPrompt = system && system.trim().length > 0 ? system : DEFAULT_SYSTEM_PROMPT;

    const apiMessages: ChatApiMessage[] =
      Array.isArray(messages) && messages.length > 0
        ? messages
        : [
            {
              role: 'user',
              content: prompt || '',
              ...(images && images.length > 0 ? { images } : {}),
            },
          ];

    const stream = await OllamaStream({
      host,
      model,
      systemPrompt,
      messages: apiMessages,
      options: {
        ...options,
        temperature: options?.temperature ?? DEFAULT_TEMPERATURE,
      },
      signal: req.signal,
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (error) {
    console.error('Chat API error:', error);
    if (error instanceof OllamaError) {
      return new Response(
        JSON.stringify({
          error: 'Ollama Error',
          message: error.message,
          suggestion: error.message.includes('connect')
            ? 'Run "ollama serve" locally or check your Ollama Host URL in Settings.'
            : 'Verify the selected model is installed in Models Hub.',
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    return new Response(
      JSON.stringify({
        error: 'Internal Server Error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
};

export default handler;
