const { OpenAI } = require('openai');

const generateSummary = async (text) => {
  if (!process.env.AI_API_KEY) {
    throw new Error('AI_API_KEY is missing');
  }

  const openai = new OpenAI({ apiKey: process.env.AI_API_KEY });

  const prompt = `
You are an official college notice analysis assistant.
Analyze ONLY the information present in the provided notice.
Your goal is to produce an ultra-concise, crystal-clear summary so students immediately grasp what the notice is about, its timelines, and its deadlines.

Extract:
1. "title": Crisp official notice title.
2. "summary": EXACTLY 1 single brief, punchy sentence (maximum 15-20 words). State only the core purpose and audience. Do NOT write multiple sentences.
3. "importantPoints": Exactly 3 to 4 concise, high-impact bullet points only (max 15-20 words each). Focus strictly on fees, critical procedures, venue, or submission criteria.
4. "dates": All key dates mentioned with labels.
5. "deadline": Exact submission or payment deadline (date and time), or "Not specified in the notice".
6. "requiredAction": Single clear, direct imperative instruction.
7. "eligibility": Target student group.
8. "contactInformation": Names, designations, phone numbers, or emails if mentioned.
9. "links": Official portals, URLs, or registration links if mentioned.

IMPORTANT RULES:
- Keep the summary short, sharp, and easy to grasp in 5 seconds.
- Never invent information or guess deadlines.
- If information is missing, return "Not specified in the notice".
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

Notice Text:
${text}
`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    });
    
    return JSON.parse(response.choices[0].message.content);
  } catch (error) {
    console.error('OpenAI API Error:', error?.status, error?.message || error);
    if (error?.status === 429 || error?.code === 'insufficient_quota') {
      const err = new Error('OpenAI Quota Exhausted (429): You have no credits remaining. Please add credits at https://platform.openai.com/settings/organization/billing or switch to a Gemini API key.');
      err.status = 429;
      err.code = 'insufficient_quota';
      throw err;
    }
    if (error?.status === 401) {
      const err = new Error('OpenAI Authentication Error (401): The provided AI_API_KEY is invalid or expired.');
      err.status = 401;
      throw err;
    }
    throw new Error(error?.message || 'Failed to generate summary from AI');
  }
};

const translateContent = async (contentJson, targetLanguage) => {
  if (!process.env.AI_API_KEY) {
    throw new Error('AI_API_KEY is missing');
  }

  const openai = new OpenAI({ apiKey: process.env.AI_API_KEY });

  const prompt = `
Translate the following JSON object's text values into ${targetLanguage}.
IMPORTANT RULES:
- Do NOT translate dates, numbers, URLs, email addresses, or names.
- Maintain the exact same JSON keys, ONLY translate the values.
- Return ONLY valid JSON.

JSON to translate:
${JSON.stringify(contentJson)}
`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    });
    
    return JSON.parse(response.choices[0].message.content);
  } catch (error) {
    console.error('OpenAI Translation Error:', error?.status, error?.message || error);
    if (error?.status === 429 || error?.code === 'insufficient_quota') {
      const err = new Error('OpenAI Quota Exhausted (429): You have no credits remaining on your account.');
      err.status = 429;
      err.code = 'insufficient_quota';
      throw err;
    }
    throw new Error(error?.message || 'Failed to translate content');
  }
};

module.exports = { generateSummary, translateContent };
