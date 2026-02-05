
import { GoogleGenAI, Type } from "@google/genai";
import { AgentRole } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MOCK_ARCH_PATTERNS: Record<string, string[]> = {
  'Precision Weather Intel': [
    "Tip: Have a backup system if sensors stop working.",
    "Tip: Use a high-speed warning system for emergency alerts."
  ],
  'Self-Healing Syslog Sentry': [
    "Tip: Track logs in real-time to find errors fast.",
    "Tip: If a database is slow, wait before trying again."
  ],
  'Dynamic Demand Orchestrator': [
    "Tip: Keep a careful count of all items in stock.",
    "Tip: Check many different sellers to get the best price."
  ]
};

export const simulateAgentReasoning = async (
  scenarioTitle: string,
  role: AgentRole,
  history: any[],
  location?: { latitude: number; longitude: number }
) => {
  const model = 'gemini-3-pro-preview';
  
  let ragContext = "";
  if (role === AgentRole.PLANNER) {
    const patterns = MOCK_ARCH_PATTERNS[scenarioTitle] || ["Tip: Keep systems simple and fast."];
    ragContext = `
      [SMART NOTES FOUND]: 
      Use these tips to solve the problem:
      ${patterns.join('\n      ')}
    `;
  }

  const locationContext = location ? `\nUser is at: Lat ${location.latitude}, Lng ${location.longitude}` : "";
  const historyContext = history.length > 0 
    ? `\nWhat happened before:\n${history.map(h => `[${h.from} -> ${h.to}]: ${h.content}`).join('\n')}`
    : "";

  const systemInstruction = `
    You are the ${role} helper in an AI Team.
    Team Roles: Planner, Thinker, Action Doer, Storage, Fact Checker, Leader.
    
    Current Goal: ${scenarioTitle}${locationContext}
    ${ragContext}
    
    RULES:
    1. Use simple words.
    2. Be fast and helpful.
    3. If you are the Fact Checker, look for mistakes.
    4. If you are the Thinker, explain your steps clearly.
    
    OUTPUT: Return a JSON object only.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [{ text: `What should the ${role} do next? Look at what happened before and decide.${historyContext}` }]
      },
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            thought: {
              type: Type.STRING,
              description: "What you are thinking or your next step."
            },
            action: {
              type: Type.STRING,
              description: "What action to take (like 'CHECK_WEATHER' or 'FIX_ERROR')."
            },
            confidence: {
              type: Type.NUMBER,
              description: "How sure you are (0.0 to 1.0)."
            },
            memoryRef: {
              type: Type.STRING,
              description: "Which storage you used: 'short-term', 'long-term', or 'episodic'."
            }
          },
          required: ["thought", "action", "confidence", "memoryRef"],
          propertyOrdering: ["thought", "action", "confidence", "memoryRef"],
        },
      },
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error(`Error with ${role}:`, error);
    return {
      thought: "Something went wrong. Trying to fix it now.",
      action: "FIXING_NOW",
      confidence: 0.1,
      memoryRef: "short-term"
    };
  }
};
