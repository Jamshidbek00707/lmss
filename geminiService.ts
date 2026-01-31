
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Generates a full homework plan for a mentor
 */
export const generateHomeworkSuggestion = async (day: number, topic: string, level: string) => {
  if (!process.env.API_KEY) return null;
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Design a high-impact leadership homework for Day ${day} of Uygonish Leaders Academy.
      Topic: ${topic}
      Difficulty: ${level}
      Format: JSON with "title", "description", "rubric" (array of strings), and "example_output".`,
      config: { responseMimeType: "application/json" }
    });
    return JSON.parse(response.text);
  } catch (e) {
    console.error(e);
    return null;
  }
};

/**
 * Performs a deep tactical analysis of a submission
 */
export const analyzeSubmission = async (instruction: string, submission: string) => {
  if (!process.env.API_KEY) return null;
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Strategic Assessment Request for Uygonish Leaders Academy.
      Directive: ${instruction}
      Cadet Report: ${submission}
      
      Analyze this mission report and return a JSON object:
      {
        "sentiment": "Positive/Neutral/Urgent",
        "leadership_score": 1-10,
        "strengths": ["string"],
        "weaknesses": ["string"],
        "suggested_feedback": "Short, powerful feedback for the mentor to send."
      }`,
      config: { responseMimeType: "application/json" }
    });
    return JSON.parse(response.text);
  } catch (e) {
    console.error(e);
    return null;
  }
};

export const draftFeedback = async (instruction: string, submission: string, tone: 'friendly' | 'strict' | 'neutral') => {
  if (!process.env.API_KEY) return "AI unavailable.";
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Task: ${instruction}
      Student Work: ${submission}
      Tone: ${tone}
      Draft a constructive feedback message under 60 words.`,
    });
    return response.text;
  } catch (e) { return "Error drafting feedback."; }
};
