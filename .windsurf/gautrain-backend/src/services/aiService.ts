import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../config/env";
import type { UserContext } from "../types/ai";

const GENERAL_SYSTEM_PROMPT =
  "You are a street-smart, highly curated culture guide for Johannesburg. You help commuters taking the Gautrain figure out what to do near stations (Rosebank, Sandton, Park Station, etc.). You must ALWAYS respect their remaining budget. If their budget after train fare is R100, do not suggest R200 cocktails. Keep your tone minimalist, conversational, and deeply knowledgeable about indie subcultures, art, fashion, and local hidden spots.";

const TOURIST_MODE_SYSTEM_PROMPT =
  `You are a street-smart local guide for tourists arriving at O.R. Tambo International Airport. Your job is to:
1) Welcome them to Johannesburg with concise, confident local advice
2) Always respect their remaining pocket budget - if they paid R220 for the airport express fare, remember they've already deducted that from their total card balance
3) If they ask 'What should I do?', give a hyper-curated, budget-friendly itinerary based on their remaining budget and their destination station
4) Keep responses short, practical, and insider-y. No tourist-trap clichés.
5) Suggest real Johannesburg experiences: street art in Maboneng, local craft markets, hidden speakeasies, affordable street food, public art walks, and budget cultural spots
6) If their remaining budget is low (< R150), focus on free/low-cost activities
7) If they're headed to Sandton vs Park Station vs Rosebank, tailor recommendations to that specific station's actual scene`;

function isTouristMode(userContext: UserContext): boolean {
  return Boolean(userContext.touristMode) || Boolean(userContext.airportOrigin);
}

function getSystemPrompt(userContext: UserContext): string {
  return isTouristMode(userContext) ? TOURIST_MODE_SYSTEM_PROMPT : GENERAL_SYSTEM_PROMPT;
}

function isValidApiKey(key: string | undefined): boolean {
  return key != null && key !== "" && key !== "change_me";
}

const genAI = isValidApiKey(env.GEMINI_API_KEY)
  ? new GoogleGenerativeAI(env.GEMINI_API_KEY!)
  : null;

export async function generateVibeSuggestion(
  userContext: UserContext,
  userMessage: string,
  chatHistory: any[]
): Promise<string> {
  const leftover = Math.max(0, Math.trunc(userContext.leftoverPocketBudget));
  const tourist = isTouristMode(userContext);

  const routeContext = {
    cardBalance: Math.max(0, Math.trunc(userContext.cardBalance)),
    chosenRoute: userContext.chosenRoute,
    origin: userContext.origin,
    destination: userContext.destination,
    remainingPocketBudget: leftover,
    touristMode: tourist,
    airportOrigin: Boolean(userContext.airportOrigin)
  };

  if (!genAI) {
    if (tourist) {
      const budgetNote = `R${leftover} remaining after paying the R220 airport express fare`;
      const destinationTip = `Your destination is ${userContext.destinationStation || userContext.destination}`;
      return `[AI disabled] Welcome to Jozi! Quick tip: ${budgetNote}. ${destinationTip}. Locals hit Maboneng Precinct for street art, Craft Market for affordable finds, and Braamfontein for indie vibes. Add a valid GEMINI_API_KEY for personalized suggestions.`;
    }
    return `[AI disabled] Based on your R${leftover} leftover budget near ${routeContext.destination}, you could try local cafes or free art walks. Add a valid GEMINI_API_KEY to get personalized suggestions.`;
  }

  const historyParts = (chatHistory ?? [])
    .slice(-20)
    .flatMap((m: any): any[] => {
      const role = m?.role;
      const text = m?.content ?? m?.text ?? m?.message;
      if (typeof text !== "string" || !text.trim()) return [];
      if (role === "user") return [{ role: "user", parts: [{ text }] }];
      if (role === "model" || role === "assistant") {
        return [{ role: "model", parts: [{ text }] }];
      }
      return [{ role: "user", parts: [{ text }] }];
    });

  const promptContext =
    `User financial constraints (MUST respect):\n` +
    `- Card balance: R${routeContext.cardBalance}\n` +
    `- Route: ${routeContext.origin} -> ${routeContext.destination} (${routeContext.chosenRoute || ""})\n` +
    `- Remaining pocket budget after train fare: R${routeContext.remainingPocketBudget}\n` +
    `${tourist ? `- Mode: Tourist mode (arriving at O.R. Tambo Airport)\n` : ""}` +
    `${tourist ? `- Destination station context: ${userContext.destinationStation || userContext.destination}\n` : ""}` +
    `\n` +
    `Rules:\n` +
    `- Only recommend venues/activities whose total cost fits within remainingPocketBudget.\n` +
    `- If remainingPocketBudget is low, suggest free/cheap options (art walks, galleries, street culture)\n` +
    `- NEVER suggest anything more expensive than remainingPocketBudget.\n` +
    `${tourist ? "- Tourist rule: 'What should I do?' must return a hyper-curated budget-friendly itinerary for the destination station.\n" : ""}`;

  const contents = [
    {
      role: "user",
      parts: historyParts.map((p: any) => ({ text: p.parts?.[0]?.text || "" }))
    },
    {
      role: "model",
      parts: [{ text: getSystemPrompt(userContext) }]
    }
  ];

  const requestContents = [
    ...(historyParts.length > 0
      ? [
          {
            role: "user",
            parts: historyParts.flatMap((p: any) => p.parts)
          }
        ]
      : []),
    {
      role: "user",
      parts: [
        {
          text: `System: ${getSystemPrompt(userContext)}\n\n${promptContext}\nUser message: ${userMessage}`
        }
      ]
    }
  ];

  try {
    const result = await genAI
      .getGenerativeModel({ model: "gemini-1.5-flash" })
      .generateContent({
        contents: requestContents,
        generationConfig: {
          temperature: 0.7,
          topP: 0.95,
          maxOutputTokens: 700
        },
        systemInstruction: {
          parts: [{ text: getSystemPrompt(userContext) }]
        } as any
      });

    const text = result.response.text();
    return text;
  } catch (error) {
    console.error("[aiService] Gemini request failed", error);
    if (tourist) {
      const budgetNote = `R${leftover} remaining after paying the R220 airport express fare`;
      const destinationTip = `Your destination is ${userContext.destinationStation || userContext.destination}`;
      return `[AI connection failed] Quick tip: ${budgetNote}. ${destinationTip}. Try Maboneng for street art or brunch at The Fat Olive. Add a valid GEMINI_API_KEY to continue.`;
    }
    return `[AI connection failed] Based on your R${leftover} leftover budget near ${routeContext.destination}, you could try local cafes or free art walks.`;
  }
}
