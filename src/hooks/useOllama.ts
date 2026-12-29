import { useState } from 'react';

export interface OllamaMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export const useOllama = (modelName: string = 'llama3') => {
  const [response, setResponse] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const generateMockResponse = (prompt: string): string => {
    let userCmd = prompt;
    const match = prompt.match(/User Command: "(.*)"/);
    if (match && match[1]) {
      userCmd = match[1];
    }
    const lowerCmd = userCmd.toLowerCase();

    if (lowerCmd.includes('summarize') || lowerCmd.includes('session') || lowerCmd.includes('timeline')) {
      return `[SIMULATED AI RESPONSE - LOCAL OLLAMA OFFLINE]\n\nEnvironment Digest:\n- Focus Zone: Code Editing (VS Code / WorkspaceContext.tsx)\n- Session Duration: 24m (Active)\n- Cognitive Load: Balanced\n\nTask Recommendation: You are making solid progress on your development tasks. Focus on your pending item: "Create Futuristic AntiGravity Cards".`;
    }

    if (lowerCmd.includes('focus') || lowerCmd.includes('distraction') || lowerCmd.includes('distract')) {
      return `[SIMULATED AI RESPONSE - LOCAL OLLAMA OFFLINE]\n\nFocus Analysis:\n- Current distraction index: 0.12 (Very Low)\n- Restrictive sites visited: None\n- Continuity: High (VS Code remains active for 15+ minutes). You are in a flow state.`;
    }

    return `[SIMULATED AI RESPONSE - LOCAL OLLAMA OFFLINE]\n\nI received your query: "${userCmd}".\n\nTo activate native local AI execution, please start Ollama on your machine (\`ollama serve\`) and verify that Llama 3 is downloaded (\`ollama pull ${modelName}\`). Once active, I will process queries locally at http://localhost:11434 with zero-latency response generation.`;
  };

  const queryOllama = async (prompt: string, systemPrompt?: string) => {
    setLoading(true);
    setError(null);
    setResponse('');

    const messages: OllamaMessage[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    try {
      // Keep the timeout active until the response body has been parsed as well.
      const controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch('http://localhost:11434/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelName,
          messages,
          stream: false,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      const content = typeof data.message?.content === 'string' && data.message.content.trim()
        ? data.message.content
        : 'No response content.';
      setResponse(content);
      return content;
    } catch (err: unknown) {
      console.warn('Ollama server offline or unreachable. Falling back to local simulation mode.', err);
      // Generate a mock response
      const simulated = generateMockResponse(prompt);
      setResponse(simulated);
      return simulated;
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
      setLoading(false);
    }
  };

  return { queryOllama, response, loading, error };
};
