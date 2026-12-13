export default function handler(
  _req: unknown,
  res: { status: (code: number) => { json: (body: unknown) => void } }
) {
  res.status(200).json({
    ok: true,
    runtime: 'vercel-serverless',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    timestampUtc: new Date().toISOString(),
  });
}
