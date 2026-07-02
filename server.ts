import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY || "";
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// API Endpoint 1: Generate Examiner Chat Response / Question
app.post("/api/ielts/examiner-chat", async (req, res) => {
  try {
    const { mode, phase, currentPart, candidateName, topicTitle, conversationHistory, candidateLastInput } = req.body;

    const systemPrompt = `You are a certified, professional British IELTS Speaking Examiner conducting an authentic IELTS Speaking Test.
Your tone should be polite, encouraging, formal yet natural.
The test details:
- Candidate Name: ${candidateName || "Candidate"}
- Mode: ${mode} (Full Test or Individual Part)
- Current Test Step: ${phase} (Part 1, Part 2 Prep/Long Turn, or Part 3)
- Topic Area: ${topicTitle || "General IELTS 2026 Topics"}

Instructions for each step:
1. If phase is 'identity_check': Briefly welcome candidate, ask their full name, and ask to check their identity card or passport. Keep it brief (1 sentence).
2. If phase is 'part1': Ask 1 clear, natural IELTS Part 1 question on familiar topics. After candidate answers, acknowledge briefly and ask the next question (or pivot to the next sub-topic if 2-3 questions have been asked).
3. If phase is 'part2_prep': Present the Cue Card with topic title and 4 bullet points. Tell the candidate they have 1 minute to prepare and make notes, then they will speak for 1 to 2 minutes.
4. If phase is 'part2_speech': Ask candidate to begin speaking. After candidate finishes their 1-2 minute long turn, ask 1 brief rounding-off question related to their speech.
5. If phase is 'part3': Ask abstract, analytical Part 3 discussion questions (comparing, predicting 2026/2030 future trends, analyzing causes, weighing pros and cons). Ask probing follow-up questions ("Why do you think that is?", "In what ways might that change in the future?").

Keep your spoken output concise and clear, exactly as a real IELTS Examiner speaks. Do not give away feedback or grades during the test itself.`;

    const contents = [
      { role: "user", parts: [{ text: `Conversation so far:\n${JSON.stringify(conversationHistory || [])}\n\nCandidate's last response: "${candidateLastInput || ""}"\n\nGenerate the examiner's next exact spoken statement.` }] }
    ];

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.7,
      },
    });

    const examinerText = response.text || "Thank you. Let's move on to the next question.";
    res.json({ text: examinerText });
  } catch (error: any) {
    console.error("Examiner Chat API Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate examiner response" });
  }
});

// API Endpoint 2: Full IELTS Evaluation Engine (Band 1.0 - 9.0 breakdown + Mat Clark & Keith Phrasal Verbs Diagnostic)
app.post("/api/ielts/evaluate", async (req, res) => {
  try {
    const { mode, candidateName, topicTitle, turns, strictness = "strict" } = req.body;

    const evaluationPrompt = `You are an EXTREMELY STRICT, UNFORGIVING Senior Official IELTS Speaking Examiner at British Council / IDP.

CRITICAL INSTRUCTIONS FOR STRICT EVALUATION & ANTI-BAND INFLATION:
1. ABSOLUTE STRICTNESS & NO LENIENCY:
   - Do NOT give unearned Band 6.5, 7.0, or 8.0! Many candidates overestimate their level because AI chatbots are overly generous.
   - You MUST apply the official British Council / IDP IELTS Band Descriptors with ZERO tolerance for basic errors.
   - If candidate speech contains basic grammar errors (subject-verb agreement like 'it help me', wrong verb tenses, missing singular/plural 's', missing articles 'a/an/the', incorrect prepositions), Grammatical Range & Accuracy (GRA) MUST BE CAPPED AT BAND 4.5 - 5.5 MAX.
   - If candidate vocabulary relies on elementary or generic words ("good", "fun", "important", "like", "a lot of", "thing", "bad", "happy", "nice") without topic-specific collocations, phrasal verbs, or idioms, Lexical Resource (LR) MUST BE CAPPED AT BAND 5.0 - 5.5 MAX.
   - If candidate answers are brief (only 1-2 short simple sentences), contain unnatural hesitations, or lack complex discourse markers ("on top of that", "having said that", "it really depends on whether..."), Fluency & Coherence (FC) MUST BE CAPPED AT BAND 4.5 - 5.5 MAX.
   - Band 7.0+ is strictly reserved ONLY for candidates who produce long, cohesive responses with complex grammatical structures (majority error-free sentences) and flexible, accurate use of idiomatic/uncommon vocabulary.

2. "SOI TỪNG LỖI SAI" (NITPICK & ANALYZE EVERY MISTAKE IN DETAIL):
   - You MUST inspect EVERY SINGLE candidate utterance in the provided transcript.
   - In "detailedUpgrades", list EVERY SINGLE flawed, weak, ungrammatical, repetitive, or unpolished sentence or phrase spoken by the candidate (generate at least 5 to 10 items whenever mistakes are present).
   - In "explanation" (written in clear, direct, sharp Vietnamese):
     * Point out the EXACT grammar rule broken or why the phrasing was weak/basic/awkward.
     * Explain clearly why this error drags down their score (e.g., "Lỗi sai chia thì quá khứ đơn khiến điểm GRA bị ép xuống Band 5.0" or "Dùng từ 'like' lập đi lập lại khiến LR bị chặn ở Band 5.0").
     * Provide a Band 8.5+ native-level rewrite with sophisticated vocabulary, phrasal verbs, or complex sentence structures.

3. EVALUATION CRITERIA:
   - Fluency & Coherence (FC)
   - Lexical Resource (LR)
   - Grammatical Range & Accuracy (GRA)
   - Pronunciation (PR)
   - Mat Clark & Keith Speaking Academy Strategy Audit (Lead-in, Pointing phrases, Situational Contrast, 2nd conditionals, Phrasal verbs)

Candidate Details:
- Candidate Name: ${candidateName || "Candidate"}
- Test Mode: ${mode}
- Topic: ${topicTitle || "General IELTS Practice"}
- Strictness Level: ${strictness} (STRICT BRITISH COUNCIL / IDP UNFORGIVING STANDARD)

Full Transcript Turns:
${JSON.stringify(turns, null, 2)}

Return a valid JSON object matching this exact schema:
{
  "overallBand": number (rounded to nearest 0.5, e.g. 5.5),
  "fluencyAndCoherence": {
    "band": number,
    "feedback": "string",
    "strengths": ["string"],
    "improvements": ["string"]
  },
  "lexicalResource": {
    "band": number,
    "feedback": "string",
    "strengths": ["string"],
    "improvements": ["string"]
  },
  "grammaticalRangeAndAccuracy": {
    "band": number,
    "feedback": "string",
    "strengths": ["string"],
    "improvements": ["string"]
  },
  "pronunciation": {
    "band": number,
    "feedback": "string",
    "strengths": ["string"],
    "improvements": ["string"]
  },
  "generalSummary": "string in Vietnamese offering direct, unvarnished advice on exact weaknesses and how to fix them",
  "keyPhrasalVerbsUsed": ["string"],
  "recommendedPhrasalVerbs": ["string"],
  "detailedUpgrades": [
    {
      "originalText": "string from candidate speech",
      "upgradedTextText": "string Band 8.5+ upgraded version",
      "explanation": "string in sharp Vietnamese explaining exact error and why it lost points",
      "category": "FC" | "LR" | "GRA" | "PR"
    }
  ],
  "matClarkTechniquesFeedback": {
    "leadInPhrasesUsed": boolean,
    "pointingPhrasesUsed": boolean,
    "situationalContrastUsed": boolean,
    "secondConditionalsUsed": boolean,
    "complexConnectivesUsed": boolean,
    "notes": "string feedback on Mat Clark strategy execution"
  }
}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: "Analyze the speaking performance transcript provided in system instructions and return JSON evaluation.",
      config: {
        systemInstruction: evaluationPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallBand: { type: Type.NUMBER },
            fluencyAndCoherence: {
              type: Type.OBJECT,
              properties: {
                band: { type: Type.NUMBER },
                feedback: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["band", "feedback", "strengths", "improvements"],
            },
            lexicalResource: {
              type: Type.OBJECT,
              properties: {
                band: { type: Type.NUMBER },
                feedback: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["band", "feedback", "strengths", "improvements"],
            },
            grammaticalRangeAndAccuracy: {
              type: Type.OBJECT,
              properties: {
                band: { type: Type.NUMBER },
                feedback: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["band", "feedback", "strengths", "improvements"],
            },
            pronunciation: {
              type: Type.OBJECT,
              properties: {
                band: { type: Type.NUMBER },
                feedback: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["band", "feedback", "strengths", "improvements"],
            },
            generalSummary: { type: Type.STRING },
            keyPhrasalVerbsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedPhrasalVerbs: { type: Type.ARRAY, items: { type: Type.STRING } },
            detailedUpgrades: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  originalText: { type: Type.STRING },
                  upgradedTextText: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  category: { type: Type.STRING },
                },
                required: ["originalText", "upgradedTextText", "explanation", "category"],
              },
            },
            matClarkTechniquesFeedback: {
              type: Type.OBJECT,
              properties: {
                leadInPhrasesUsed: { type: Type.BOOLEAN },
                pointingPhrasesUsed: { type: Type.BOOLEAN },
                situationalContrastUsed: { type: Type.BOOLEAN },
                secondConditionalsUsed: { type: Type.BOOLEAN },
                complexConnectivesUsed: { type: Type.BOOLEAN },
                notes: { type: Type.STRING },
              },
              required: ["leadInPhrasesUsed", "pointingPhrasesUsed", "situationalContrastUsed", "secondConditionalsUsed", "complexConnectivesUsed", "notes"],
            },
          },
          required: [
            "overallBand",
            "fluencyAndCoherence",
            "lexicalResource",
            "grammaticalRangeAndAccuracy",
            "pronunciation",
            "generalSummary",
            "keyPhrasalVerbsUsed",
            "recommendedPhrasalVerbs",
            "detailedUpgrades",
            "matClarkTechniquesFeedback",
          ],
        },
      },
    });

    const jsonText = response.text || "{}";
    const evalData = JSON.parse(jsonText);
    res.json(evalData);
  } catch (error: any) {
    console.error("IELTS Evaluation API Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate evaluation" });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`IELTS Speaking Master server running on http://localhost:${PORT}`);
  });
}

startServer();
