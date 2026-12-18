import { GoogleGenerativeAI } from "@google/generative-ai";

function stripCodeFences(text) {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

export async function askModelForJSON(systemPrompt, userMessage) {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.AI_API_KEY ||
    ""
  ).trim();

  if (
    !apiKey ||
    apiKey === "your_gemini_api_key" ||
    apiKey === "tumhari_gemini_api_key"
  ) {
    console.error(
      "[FraudRadar AI] Missing or placeholder GEMINI_API_KEY / AI_API_KEY environment variable."
    );
    throw new Error(
      "AI service is not configured. Please set GEMINI_API_KEY (or AI_API_KEY) in environment variables."
    );
  }

  const modelName = (process.env.AI_MODEL || "gemini-3.5-flash-lite").trim();
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: systemPrompt,
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2,
    },
  });

  const prompt = `Analyze the following message for scam or phishing indicators and return only the requested JSON object.\n\n<MESSAGE>\n${userMessage}\n</MESSAGE>`;

  const result = await model.generateContent(prompt);
  const rawText = result.response.text();

  if (!rawText) {
    throw new Error("AI model returned an empty response");
  }

  const cleaned = stripCodeFences(rawText);

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI model did not return valid JSON");
  }
}
