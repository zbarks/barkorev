
import { GoogleGenAI, Type } from "@google/genai";
import { Question, GradingResult } from "../types";

const API_KEY = process.env.API_KEY || '';

export const analyzePdfContent = async (text: string): Promise<Question[]> => {
  const ai = new GoogleGenAI({ apiKey: API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `Analyze the following text which contains exam-style questions and marking solutions. 
    Strictly extract every single question and its corresponding marking/solution criteria.
    
    RULES:
    1. Do NOT invent questions.
    2. Do NOT use outside knowledge.
    3. Return only the JSON list of objects.
    
    TEXT:
    ${text}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            questionText: { type: Type.STRING },
            markingScheme: { type: Type.STRING }
          },
          required: ["id", "questionText", "markingScheme"]
        }
      }
    }
  });

  try {
    const questions = JSON.parse(response.text || '[]');
    return questions;
  } catch (e) {
    console.error("Failed to parse questions", e);
    return [];
  }
};

export const gradeAnswer = async (
  question: Question, 
  userAnswer: string
): Promise<GradingResult> => {
  const ai = new GoogleGenAI({ apiKey: API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `You are an expert examiner. Grade the user's answer based STRICTLY on the provided marking scheme.
    
    QUESTION: ${question.questionText}
    MARKING SCHEME: ${question.markingScheme}
    USER ANSWER: ${userAnswer}
    
    RULES:
    - Only use the provided marking scheme for grading.
    - Provide a score from 0 to 10 (10 being perfect).
    - Provide constructive feedback.
    - If the score is 5 or above (50%), mark isPassed as true.
    
    Return a JSON object.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER },
          feedback: { type: Type.STRING },
          isPassed: { type: Type.BOOLEAN }
        },
        required: ["score", "feedback", "isPassed"]
      }
    }
  });

  try {
    return JSON.parse(response.text || '{}');
  } catch (e) {
    return { score: 0, feedback: "Error processing grade.", isPassed: false };
  }
};
