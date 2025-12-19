
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Article, ArticleDetails } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const fetchArticlesForDate = async (date: string, languageName: string): Promise<Article[]> => {
  const prompt = `Search for "Dharmlok Gujarat Samachar" articles published on ${date}. 
  Find the titles and brief descriptions of at least 5 articles from that specific issue.
  
  CRITICAL: Translate all article titles and snippets into ${languageName}. 
  Even if the original source is in Gujarati or English, the output in the JSON must be in ${languageName}.
  
  Return the results as a list of articles.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: `The title translated into ${languageName}` },
            snippet: { type: Type.STRING, description: `A brief summary translated into ${languageName}` },
            url: { type: Type.STRING }
          },
          required: ["title", "snippet"]
        }
      }
    }
  });

  try {
    const data = JSON.parse(response.text || "[]");
    return data.map((item: any, index: number) => ({
      ...item,
      id: `article-${date}-${index}`,
      date
    }));
  } catch (e) {
    console.error("Failed to parse articles JSON", e);
    return [];
  }
};

export const generateArticleDetails = async (
  article: Article, 
  targetLanguage: string
): Promise<ArticleDetails> => {
  const prompt = `Using Google Search for context if needed, analyze the article "${article.title}" from Dharmlok magazine (Gujarat Samachar) dated ${article.date}.
  
  Please provide the following in ${targetLanguage}:
  1. The complete full text of the article (reconstructed based on available content).
  2. A comprehensive list of all important points covered in the article.
  3. A concise summary.
  4. A list of key lessons or spiritual takeaways.
  5. A detailed prompt for an image generator to create a spiritual/cultural infographic representation of this article's theme.
  
  Ensure the tone is respectful and appropriate for a religious/cultural magazine.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          fullText: { type: Type.STRING },
          importantPoints: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING } 
          },
          summary: { type: Type.STRING },
          lessons: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING } 
          },
          infographicPrompt: { type: Type.STRING }
        },
        required: ["fullText", "importantPoints", "summary", "lessons", "infographicPrompt"]
      }
    }
  });

  return JSON.parse(response.text || "{}") as ArticleDetails;
};

export const generateInfographic = async (prompt: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [{ text: `Create a highly artistic, spiritual infographic style image representing the following theme: ${prompt}. Use warm colors, elegant typography, and traditional Indian spiritual motifs. No text on the image itself, just the artistic representation.` }]
    },
    config: {
      imageConfig: {
        aspectRatio: "1:1"
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return '';
};

export const generateSpeech = async (text: string, voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' = 'Kore'): Promise<Uint8Array> => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("No audio data returned");
  
  const binaryString = atob(base64Audio);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

export async function decodeAudioBuffer(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}
