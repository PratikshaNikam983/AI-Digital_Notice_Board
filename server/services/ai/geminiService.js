process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Supported models priority list (official Google Generative AI production models)
const CANDIDATE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-pro-latest'
];

const withTimeout = (promise, ms = 30000) => {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Gemini request timed out after ${ms}ms`)), ms)
    )
  ]);
};

const NOTICE_ANALYSIS_PROMPT = `
You are an expert official college notice analysis assistant.
Analyze the provided notice document or image thoroughly.
The notice may be in English, Marathi, Hindi, or a mix of languages.
Your goal is to produce an ultra-concise, crystal-clear summary so students immediately grasp what the notice is about, its timelines, and its deadlines without unnecessary length or fluff.

Extract:
1. Notice title: Crisp, accurate official title (in English, or original title with English meaning).
2. Short summary: EXACTLY 1 single brief, punchy sentence (maximum 15-20 words). State only the core purpose and audience (e.g. "Schedule and mandatory guidelines for CodeChef Test-II for SY & TY CSE students."). Do NOT write multiple sentences.
3. Important points: Exactly 3 to 4 concise, high-impact bullet points (max 15-20 words each). Focus strictly on essential operational facts: fee amounts, critical procedures, venue, or submission criteria.
4. Dates: All key dates mentioned (Notice Date, Event Date, Last Date, etc.) with labels.
5. Deadline: Exact submission or payment deadline date and time, or "Not specified in the notice".
6. Required action: Single clear, direct imperative instruction (e.g., "Pay examination fee of Rs. 4000 via student portal on or before 25 Oct 2026").
7. Eligibility: Short target group (e.g., "All SY & TY B.Tech students").
8. Contact information: Names, designations, phone numbers, or emails if mentioned.
9. Important links: Official portals, URLs, or registration links if mentioned.

IMPORTANT RULES:
- Keep the summary short, sharp, and easy to grasp in 5 seconds.
- Never invent information or hallucinate details.
- Extract actual names, numbers, amounts, and dates directly from the document.
- If information is missing, use "Not specified in the notice".
- Return ONLY valid JSON format with the following exact structure:
{
  "title": "string",
  "summary": "string",
  "importantPoints": ["string"],
  "dates": [{"label": "string", "date": "string"}],
  "deadline": {"date": "string", "time": "string"},
  "requiredAction": "string",
  "eligibility": "string",
  "contactInformation": ["string"],
  "links": ["string"]
}
`;

const parseJsonResponse = (textResponse) => {
  let cleaned = (textResponse || '').trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/```\s*$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    return JSON.parse(jsonMatch[0]);
  }
  return JSON.parse(cleaned);
};

const callGeminiWithFallback = async (genAI, contentParts) => {
  let lastError = null;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await withTimeout(model.generateContent(contentParts), 30000);
      const response = await result.response;
      const textResponse = response.text().trim();
      return parseJsonResponse(textResponse);
    } catch (err) {
      lastError = err;
      console.warn(`Gemini model ${modelName} failed (${err.message}). Trying next candidate...`);
    }
  }

  throw lastError || new Error('All Gemini candidate models failed');
};

const generateSummary = async (text) => {
  if (!process.env.AI_API_KEY) {
    throw new Error('AI API KEY is missing');
  }

  const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY);
  const prompt = `${NOTICE_ANALYSIS_PROMPT}\n\nNotice Content:\n${text}`;
  return await callGeminiWithFallback(genAI, prompt);
};

/**
 * Multimodal vision analysis directly from raw image buffer or file path
 */
const generateSummaryFromMedia = async (fileSource, mimeType = 'image/jpeg') => {
  if (!process.env.AI_API_KEY) {
    throw new Error('AI API KEY is missing');
  }

  const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY);
  let base64Data = '';

  if (Buffer.isBuffer(fileSource)) {
    base64Data = fileSource.toString('base64');
  } else if (typeof fileSource === 'string') {
    const fullPath = path.resolve(fileSource);
    const fileBuffer = fs.readFileSync(fullPath);
    base64Data = fileBuffer.toString('base64');
  } else {
    throw new Error('Invalid fileSource passed to generateSummaryFromMedia');
  }

  const mediaPart = {
    inlineData: {
      data: base64Data,
      mimeType: mimeType || 'image/jpeg'
    }
  };

  return await callGeminiWithFallback(genAI, [NOTICE_ANALYSIS_PROMPT, mediaPart]);
};

const translateContent = async (contentJson, targetLanguage) => {
  if (!process.env.AI_API_KEY) {
    throw new Error('AI API KEY is missing');
  }

  const genAI = new GoogleGenerativeAI(process.env.AI_API_KEY);
  const prompt = `
You are an expert translator specializing in college circulars and official notices.
Translate the text values of this structured notice JSON into natural, fluent, native ${targetLanguage} (using native scripts such as Devanagari for Marathi and Hindi, Gujarati script for Gujarati, etc.).
Specifically translate:
- "title": translate the notice title into ${targetLanguage}
- "summary": translate the summary sentence into clear, natural ${targetLanguage}
- "importantPoints": translate each bullet point into ${targetLanguage}
- "dates": translate each "label" into ${targetLanguage} (keep the date string intact)
- "requiredAction": translate the required action into ${targetLanguage}
- "eligibility": translate the eligibility into ${targetLanguage}

CRITICAL RULES:
- Translate the actual text into ${targetLanguage} vocabulary and native script.
- Preserve dates, times, numerical values, currency (₹, Rs), URLs, and emails in their original factual form.
- Keep the exact JSON key names untouched.
- Output ONLY valid, parseable JSON matching the input schema.

JSON to translate:
${JSON.stringify(contentJson)}
`;

  return await callGeminiWithFallback(genAI, prompt);
};

module.exports = { generateSummary, generateSummaryFromMedia, translateContent };

