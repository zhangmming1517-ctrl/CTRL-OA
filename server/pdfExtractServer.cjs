const express = require('express');
const pdfParse = require('pdf-parse');

const app = express();
const port = Number(process.env.PDF_EXTRACT_PORT || 8787);

app.use(express.json({ limit: '10mb' }));

app.post('/api/pdf/extract-text', async (req, res) => {
  try {
    const { base64Data } = req.body || {};
    if (!base64Data || typeof base64Data !== 'string') {
      return res.status(400).json({ error: 'MISSING_BASE64_DATA' });
    }

    const buffer = Buffer.from(base64Data, 'base64');
    const parsed = await pdfParse(buffer);
    const text = (parsed?.text || '').trim();

    if (!text) {
      return res.status(422).json({ error: 'PDF_TEXT_EXTRACTION_FAILED' });
    }

    return res.json({ text });
  } catch (error) {
    return res.status(500).json({
      error: 'PDF_TEXT_EXTRACTION_FAILED',
      details: error instanceof Error ? error.message : 'Unknown server error',
    });
  }
});

app.listen(port, () => {
  console.log(`[pdf-extract-server] listening on http://localhost:${port}`);
});
