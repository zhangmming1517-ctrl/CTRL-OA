<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/0506bda5-d05b-4a18-8f2f-cf1636db3730

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## PDF preprocessing (local/server)

For small text-first PDF resumes, the app supports preprocessing before AI calls:

- Flow: Extract text -> Put text into prompt -> Send to AI
- Server tool: `pdf-parse` (Node.js)
- Client fallback: `pdfjs-dist` (browser)

Start the PDF extraction server in another terminal:

`npm run dev:pdf-server`

Then start the Vite app as usual:

`npm run dev`
