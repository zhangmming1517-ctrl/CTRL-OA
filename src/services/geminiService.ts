import { GoogleGenAI, Type } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;
let currentModel = "gemini-3-flash-preview";
let currentBaseUrl = "https://generativelanguage.googleapis.com";
let currentProvider = "Google Gemini";
let currentApiKey = "";

function isGeminiProvider(provider: string) {
  return provider === "Google Gemini";
}

function buildChatCompletionsUrl(baseUrl: string) {
  const normalized = baseUrl.replace(/\/$/, "");
  return `${normalized}/chat/completions`;
}

function decodeBase64ToUint8Array(base64Data: string) {
  const binary = atob(base64Data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function extractPdfText(base64Data: string) {
  try {
    const pdfjsLib: any = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const pdfData = decodeBase64ToUint8Array(base64Data);
    const loadingTask = pdfjsLib.getDocument({ data: pdfData });
    const pdf = await loadingTask.promise;

    const pageTexts: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const text = (textContent.items || [])
        .map((item: any) => item?.str || "")
        .join(" ")
        .trim();
      if (text) {
        pageTexts.push(text);
      }
    }

    return pageTexts.join("\n\n");
  } catch {
    throw new Error("PDF_TEXT_EXTRACTION_FAILED");
  }
}

async function extractPdfTextOnServer(base64Data: string) {
  try {
    const response = await fetch('/api/pdf/extract-text', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ base64Data }),
    });

    if (!response.ok) {
      return '';
    }

    const data = await response.json();
    return (data?.text || '').trim();
  } catch {
    return '';
  }
}

async function extractPdfTextWithFallback(base64Data: string) {
  const serverText = await extractPdfTextOnServer(base64Data);
  if (serverText) {
    return serverText;
  }
  return extractPdfText(base64Data);
}

async function callOpenAICompatible(prompt: string) {
  if (!currentApiKey) {
    throw new Error("API key is not configured.");
  }

  const response = await fetch(buildChatCompletionsUrl(currentBaseUrl), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${currentApiKey}`,
    },
    body: JSON.stringify({
      model: currentModel,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.2,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API request failed (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

async function callOpenAICompatibleWithImage(prompt: string, base64Data: string, mimeType: string) {
  if (!currentApiKey) {
    throw new Error("API key is not configured.");
  }
  if (!mimeType.startsWith("image/")) {
    throw new Error("Current provider only supports image parsing in this app. Please use Gemini for PDF parsing.");
  }

  const response = await fetch(buildChatCompletionsUrl(currentBaseUrl), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${currentApiKey}`,
    },
    body: JSON.stringify({
      model: currentModel,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: prompt,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType};base64,${base64Data}`,
              },
            },
          ],
        },
      ],
      temperature: 0.2,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API request failed (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

async function callTextModel(prompt: string) {
  if (isGeminiProvider(currentProvider)) {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: currentModel,
      contents: prompt,
    });
    return response.text || "";
  }
  return callOpenAICompatible(prompt);
}

function getAI() {
  if (!aiInstance) {
    aiInstance = new GoogleGenAI({ 
      apiKey: currentApiKey || process.env.GEMINI_API_KEY || "",
      baseUrl: currentBaseUrl
    } as any);
  }
  return aiInstance;
}

export const geminiService = {
  /**
   * Configure the service with a custom API key and model
   */
  configure(apiKey: string, model: string, apiUrl?: string, provider?: string) {
    if (provider) {
      currentProvider = provider;
    }
    if (apiUrl) {
      currentBaseUrl = apiUrl;
    }
    currentApiKey = apiKey || "";
    if (apiKey) {
      if (isGeminiProvider(currentProvider)) {
        aiInstance = new GoogleGenAI({ 
          apiKey,
          baseUrl: currentBaseUrl
        } as any);
      } else {
        aiInstance = null;
      }
    }
    if (model) {
      currentModel = model;
    }
  },

  async testConnection(provider: string, apiKey: string, model: string, apiUrl: string) {
    const previous = {
      provider: currentProvider,
      apiKey: currentApiKey,
      model: currentModel,
      apiUrl: currentBaseUrl,
      ai: aiInstance,
    };

    try {
      this.configure(apiKey, model, apiUrl, provider);
      const text = await callTextModel("Reply with: OK");
      const success = typeof text === "string" && text.length > 0;
      return {
        success,
        message: success ? "Connection successful" : "No response text received",
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Connection failed",
      };
    } finally {
      currentProvider = previous.provider;
      currentApiKey = previous.apiKey;
      currentModel = previous.model;
      currentBaseUrl = previous.apiUrl;
      aiInstance = previous.ai;
    }
  },

  /**
   * Helper to parse JSON from AI response
   */
  parseJson(text: string) {
    try {
      // Try direct parse
      return JSON.parse(text);
    } catch (e) {
      // Try to extract from markdown code blocks
      const match = text.match(/```json\n([\s\S]*?)\n```/) || text.match(/```([\s\S]*?)```/);
      if (match && match[1]) {
        try {
          return JSON.parse(match[1].trim());
        } catch (e2) {
          console.error("Failed to parse extracted JSON", e2);
        }
      }
      // Fallback: try to find the first '{' and last '}'
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        try {
          return JSON.parse(text.substring(start, end + 1));
        } catch (e3) {
          console.error("Failed to parse substring JSON", e3);
        }
      }
      throw new Error("Could not parse valid JSON from AI response");
    }
  },

  /**
   * Step 1: Structure raw experience dump into a Master Document
   */
  async structureExperience(rawText: string, lang: string) {
    const prompt = `You are an expert career coach. Transform the following raw experience dump into a structured JSON Master Experience Document. 
      
      CRITICAL INSTRUCTIONS:
      1. Remove all "filler talk", "filler words", and redundant conversational phrases.
      2. Focus on professional achievements and responsibilities.
      3. Organize into a clean, structured format.
      4. Respond in ${lang === 'zh-CN' ? 'Chinese' : 'English'}.
      5. Return only valid JSON with this shape:
      {
        "personalInfo": { "name": "", "email": "", "phone": "", "links": [] },
        "experiences": [{ "id": "", "title": "", "company": "", "period": "", "description": "", "achievements": [] }],
        "education": [{ "school": "", "degree": "", "period": "" }],
        "skills": []
      }
      
      Raw Text:
      ${rawText}`;

    if (isGeminiProvider(currentProvider)) {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: currentModel,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              personalInfo: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  email: { type: Type.STRING },
                  phone: { type: Type.STRING },
                  links: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
              experiences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    company: { type: Type.STRING },
                    period: { type: Type.STRING },
                    description: { type: Type.STRING },
                    achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              education: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    school: { type: Type.STRING },
                    degree: { type: Type.STRING },
                    period: { type: Type.STRING },
                  },
                },
              },
              skills: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      return this.parseJson(response.text || "{}");
    }

    const text = await callOpenAICompatible(prompt);
    return this.parseJson(text || "{}");
  },

  /**
   * Process uploaded file (PDF or Image) to extract experience data
   */
  async processFile(base64Data: string, mimeType: string, lang: string) {
    const prompt = `Extract all professional experience, education, and skills from this document. Structure it as a JSON Master Experience Document.
    Return only valid JSON with this shape:
    {
      "personalInfo": { "name": "", "email": "", "phone": "", "links": [] },
      "experiences": [{ "id": "", "title": "", "company": "", "period": "", "description": "", "achievements": [] }],
      "education": [{ "school": "", "degree": "", "period": "" }],
      "skills": []
    }
    Remove any irrelevant information. Respond in ${lang === 'zh-CN' ? 'Chinese' : 'English'}.`;

    if (isGeminiProvider(currentProvider)) {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: currentModel,
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType,
              },
            },
            {
              text: prompt,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              personalInfo: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  email: { type: Type.STRING },
                  phone: { type: Type.STRING },
                  links: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
              experiences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    company: { type: Type.STRING },
                    period: { type: Type.STRING },
                    description: { type: Type.STRING },
                    achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              education: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    school: { type: Type.STRING },
                    degree: { type: Type.STRING },
                    period: { type: Type.STRING },
                  },
                },
              },
              skills: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      return this.parseJson(response.text || "{}");
    }

    if (mimeType === "application/pdf") {
      const extractedText = await extractPdfTextWithFallback(base64Data);
      if (!extractedText.trim()) {
        throw new Error("PDF_TEXT_EXTRACTION_FAILED");
      }

      const textPrompt = `${prompt}\n\nPDF Content:\n${extractedText}`;
      const text = await callOpenAICompatible(textPrompt);
      return this.parseJson(text || "{}");
    }

    const text = await callOpenAICompatibleWithImage(prompt, base64Data, mimeType);
    return this.parseJson(text || "{}");
  },

  /**
   * Step 2: Generate resume draft based on Master Doc and JD
   */
  async generateTailoredResume(masterDoc: any, jd: string, lang: string) {
    const prompt = `ROLE: Result-oriented recruitment expert.
      OBJECTIVE: Maximize resume pass rate (ATS + Human).
      
      STRICT RULES:
      1. NEVER fabricate, fictionalize, or exaggerate experiences.
      2. NO flattery, comfort, or echoing of values.
      3. NO emotional language.
      4. Output must be clear, specific, and actionable.
      5. STRICTLY ONE A4 PAGE.
      6. Respond in ${lang === 'zh-CN' ? 'Chinese' : 'English'}.
      
      DATA INTEGRITY:
      - If required info is missing, use placeholders like [Your Name], [GitHub Link], etc.
      - Do NOT stop optimization. If input is sparse, create the best possible professional draft and add a polite "Suggestions for Improvement" section at the end.
      
      FORMAT:
      - STRICTLY ONE A4 PAGE (210mm x 297mm), Portrait.
      - Adjust density, font size (within readability), and line spacing to fit.
      
      Master Document:
      ${JSON.stringify(masterDoc)}
      
      Job Description:
      ${jd}`;

    return callTextModel(prompt);
  },

  /**
   * Step 3: Diagnose the resume with structured critiques
   */
  async diagnoseResume(resume: string, jd: string, lang: string) {
    const prompt = `ROLE: Result-oriented recruitment expert.
      STYLE: Calm, precise, direct, technical. NO flattery.
      
      Analyze the following resume against the target JD. Provide exactly 5 "brutal but actionable" critiques.
      Respond in ${lang === 'zh-CN' ? 'Chinese' : 'English'}.
      
      Each critique must have:
      - level: "Fatal", "Important", or "Minor".
      - message: Specific problem.
      - advice: Clear, actionable suggestion.
      
      Resume:
      ${resume}
      
      JD:
      ${jd}

      Return ONLY a JSON array with exactly 5 items.`;

    if (isGeminiProvider(currentProvider)) {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: currentModel,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                level: { type: Type.STRING, enum: ["Fatal", "Important", "Minor"] },
                message: { type: Type.STRING },
                advice: { type: Type.STRING },
              },
              required: ["level", "message", "advice"],
            },
          },
        },
      });

      return this.parseJson(response.text || "[]");
    }

    const text = await callOpenAICompatible(prompt);
    return this.parseJson(text || "[]");
  },

  /**
   * Final Step: Strict ATS Polish
   */
  async finalATSPolish(resume: string, jd: string, lang: string) {
    const prompt = `ROLE: Result-oriented recruitment expert.
      OBJECTIVE: Final strict ATS optimization.
      
      STRICT RULES:
      1. STRICTLY ONE A4 PAGE. If content is too long, prioritize the most relevant experiences for the JD and summarize others.
      2. NEVER fabricate, fictionalize, or exaggerate.
      3. NO flattery or emotional language.
      4. Quantify achievements (metrics, numbers).
      5. Highlight hard and soft skills from JD.
      6. Use clean Markdown, machine-readable headings.
      7. Respond in ${lang === 'zh-CN' ? 'Chinese' : 'English'}.
      
      Current Resume:
      ${resume}
      
      JD:
      ${jd}`;

    return callTextModel(prompt);
  },

  /**
   * Step 4: Iterative polish
   */
  async polishResume(currentResume: string, jd: string, feedback: string, lang: string) {
    const prompt = `ROLE: Result-oriented recruitment expert.
      STYLE: Calm, precise, direct, helpful.
      
      Update the resume based on feedback. 
      STRICT RULES:
      1. ONE A4 PAGE.
      2. NO fabrication.
      3. NO flattery.
      4. If the user provides new experiences or details, integrate them truthfully.
      5. If the user's feedback is unclear or more info is needed (like GitHub links, specific dates, or project details), politely ask for them in a "Suggestions" section at the end of your response, but still provide the best updated resume draft possible.
      6. Respond in ${lang === 'zh-CN' ? 'Chinese' : 'English'}.
      
      Current Resume:
      ${currentResume}
      
      JD:
      ${jd}
      
      Feedback:
      ${feedback}`;

    return callTextModel(prompt);
  },
};

