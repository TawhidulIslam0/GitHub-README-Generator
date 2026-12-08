# GitHub-README-Generator using AI

![Language](https://img.shields.io/badge/language-TypeScript-blue?style=flat-square)
![Framework](https://img.shields.io/badge/framework-React-61DAFB?style=flat-square)
![Build Tool](https://img.shields.io/badge/build%20tool-Vite-yellow?style=flat-square)
![AI Model](https://img.shields.io/badge/AI%20Model-Google%20Gemini-blueviolet?style=flat-square)

An AI-powered tool to generate professional GitHub README files for your projects. Upload or drag and drop your project folder, let Google Gemini analyze your codebase, and preview or export a structured `README.md` directly from your browser.

## ✨ Features

- **AI-Powered Generation:** Uses Google Gemini (`@google/genai`) to inspect project structure and code and generate a tailored `README.md`.
- **Browser-First Processing:** Files are read locally in the browser; only the project structure and relevant file contents needed for generation are sent to the Gemini API.
- **Folder Upload Support:** Select a folder or drag and drop a project directory (support varies slightly by browser).
- **Live README Preview:** Inspect the rendered Markdown output before exporting.
- **Copy & Download:** Copy raw Markdown to the clipboard or download `README.md` in one click.
- **Clear UI States:** Feedback for file loading, generation in progress, success, and errors.

## 📚 Tech Stack

- **Frontend:** React
- **Language:** TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS (via CDN)
- **AI Integration:** Google Gemini API (`@google/genai`)

## 🚀 Installation

1. **Clone the repository:**

   ```bash
   git clone [https://github.com/TawhidulIslam0/GitHub-README-Generator.git](https://github.com/TawhidulIslam0/GitHub-README-Generator.git)
   cd GitHub-README-Generator
    ```

2.  **Install dependencies:**

    ```bash
    npm install
    ```

3.  **Set up Google Gemini API Key:**
    *   Obtain a Google Gemini API key from the [Google AI Studio](https://aistudio.google.com/).
    *   use the `.env` file in the root of the project.
    *   Add your API key to the file:

    ```dotenv
    GEMINI_API_KEY=YOUR_API_KEY
    ```

4.  **Run the development server:**

    ```bash
    npm run dev
    ```

5.  Open your browser and navigate to `http://localhost:5173` (or the address shown in your terminal).

▶️ Usage

1.  **Launch the application:** Run the development server (`npm run dev`).
2.  **Upload Files:** On the homepage, click the "Select Folder" button or drag and drop your project folder onto the designated area. The application will read the structure and content of your files locally.
3.  **Generate README:** Once the files are loaded, a list of files will be displayed. Click the "Generate README" button. The AI will analyze your project and generate the README content.
4.  **Preview and Actions:** The generated README.md will be displayed in a preview area. You can then:
    *   Copy the Markdown content to your clipboard using the copy icon.
    *   Download the content as a `README.md` file using the download icon.
    *   Click "Back to Start" to generate a README for another project.
