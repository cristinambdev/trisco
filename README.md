<!-- Introduces Trisco and explains how to use it and run it locally. -->
# Trisco

**Text adaptation, glossaries, and reading comprehension in one step.**

Trisco helps teachers create printable worksheets that support reading at grade E under Sweden’s Lgr22 and Gy25 curricula. The goal is to make texts easier to read while preserving key facts and subject terminology.

## How to use Trisco

The interface is in Swedish. The steps below include the labels you’ll see in the app.

1. Paste text, upload a file, or select **Testa med exempeltext** (Try sample text) to use a Swedish sample. An attached file takes precedence over pasted text.
2. Choose the school year or education level, subject, and source language. Glossary definitions and questions can be in Swedish or in the source language (**Målspråket**).
3. Choose a text mode and which reading aids to include: a glossary, comprehension questions, and sentence starters.
4. Click **Anpassa** (Adapt) and review the worksheet. Select **Redigera** (Edit) to add images and captions. You can upload or paste your own images, search ARASAAC for pictograms, or pick photos from Wikimedia Commons.
5. Select **Skriv ut / Spara PDF** (Print / Save PDF) for an A4 worksheet, or **Kopiera text** (Copy text) to paste the worksheet text into a document or learning management system.

### Text modes

- **Simplified text** (*Förenklad helhetstext*): Rewrites the passage for grade E using shorter sentences and clear subheadings.
- **Section by section** (*Uppdelad i delar*): Splits the passage into 3–5 short sections, each followed by its own check-in questions. This mode does not add a separate set of questions at the end.
- **Original text** (*Originaltext*): Keeps the text unchanged. If the source is a photo or screenshot, Trisco transcribes the visible text. You can still add reading aids.

### Sources and limits

- Pasted text and text extracted from `.txt`, `.pdf`, or `.docx` files can contain up to **12,000 characters**.
- Source photos and screenshots can be up to **5 MB** and must be in `.jpg`, `.jpeg`, `.png`, or `.webp` format.
- Trisco cannot extract text from a scanned PDF without a text layer. Upload a clear screenshot of the page or paste the text instead.

## Run locally

Use Python 3.10 or later and Node.js with npm (24.15 or later in the 24.x series, or 26+). To generate worksheets, you also need a [Gemini API key](https://aistudio.google.com/apikey). Run the backend and frontend in separate terminals, starting from the project root in each.

### 1. Start the backend

Create `backend/.env` and replace the placeholder below with your key. Git ignores this file. Keep the key out of the frontend.

```dotenv
GEMINI_API_KEY=your_api_key
```

Windows (PowerShell):

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```

macOS or Linux:

```sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn main:app --reload
```

The API runs at `http://127.0.0.1:8000`. Both `GET /health` and `GET /api/health` return `{"status":"ok"}` without calling Gemini. See [`/docs`](http://127.0.0.1:8000/docs) for the API reference, including `POST /api/adapt`, which accepts `multipart/form-data` and returns the worksheet as validated JSON.

### 2. Start the frontend

```sh
cd frontend
npm ci
npm run dev -- --strictPort
```

On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`. Open `http://localhost:5173`, select **Testa med exempeltext** (Try sample text), then click **Anpassa** (Adapt).

If the frontend runs on a different origin, set `CORS_ORIGINS` in `backend/.env` and restart the backend. Separate multiple origins with commas. If the API address changes, also update `API_BASE_URL` in the [frontend API client](frontend/src/services/adaptApi.ts).

## Tests and build

From `backend/`, install `pytest` with `python -m pip install pytest`, then run `python -m pytest`. If the virtual environment is not activated, replace `python` with the path to its Python executable from the setup step above. The backend tests do not require a Gemini API key.

From `frontend/`, after `npm ci`:

```sh
npm test
npm run lint
npm run build
```

## Project structure

- [`backend/`](backend/) serves the FastAPI endpoints, extracts text from documents, and calls Gemini. The [Pydantic schemas](backend/schemas.py) validate the AI response.
- [`frontend/`](frontend/) uses React, TypeScript, and Vite for the input form, worksheet preview, and print layout. The [TypeScript types](frontend/src/types/trisco.ts) mirror the API contract.
- The [project principles](constitution.md) and [feature specification](specs/001-e-level-adapter/spec.md) describe the educational and technical requirements.

## Privacy and external services

Trisco does not use a database to store uploads or worksheets. To generate a worksheet, Trisco sends the source text or source image to Google Gemini. Avoid submitting personal student information or other sensitive material.

Images added in the preview are not saved in Trisco, but they are included when you print or save the worksheet as a PDF. Image search uses external services. Check the license and attribution requirements before sharing a worksheet with images from ARASAAC or Wikimedia Commons.