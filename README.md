# GitHub README Generator AI

![Language](https://img.shields.io/badge/language-TypeScript-blue?style=flat-square)
![Framework](https://img.shields.io/badge/framework-React-61DAFB?style=flat-square)
![Build Tool](https://img.shields.io/badge/build%20tool-Vite-yellow?style=flat-square)
![AI Model](https://img.shields.io/badge/AI%20Model-Google%20Gemini-blueviolet?style=flat-square)

An AI-powered tool to generate professional GitHub `README.md` files for your projects. Upload or drag and drop your project folder, let Google Gemini analyze your codebase, and preview or export a structured README directly from your browser.

## ✨ Features

- **🤖 AI-Powered Generation:** Utilizes Google Gemini (`@google/genai`) to thoroughly inspect project structures and codebases to generate context-aware documentation.
- **🔒 Browser-First Processing:** Files are read locally inside the browser. Only the necessary project metadata and file content are securely sent to the Gemini API.
- **📁 Folder & Drag-and-Drop Upload:** Easily select directories or drag and drop project folders right into the interface.
- **👀 Live Markdown Preview:** Inspect rendered Markdown output instantly before copying or downloading.
- **📋 Copy & Export:** Instantly copy raw Markdown to your clipboard or download a standalone `README.md` file in one click.
- **🌓 Dark & Light Themes:** Toggle seamlessly between dark and light modes for comfortable viewing.

## 📚 Tech Stack

- **Frontend:** React 19
- **Language:** TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS (via CDN)
- **AI Integration:** Google Gemini API (`@google/genai`)

## 📁 Project Structure

```text
GitHub-README-Generator-main/
├── .gitignore
├── App.tsx
├── index.html
├── index.tsx
├── metadata.json
├── package.json
├── README.md
├── tsconfig.json
├── types.ts
├── vite.config.ts
├── components/
│   ├── FileUploader.tsx
│   ├── Loader.tsx
│   ├── ReadmeDisplay.tsx
│   └── icons.tsx
└── services/
    └── geminiService.ts
```

## 🚀 Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/TawhidulIslam0/GitHub-README-Generator.git
   cd GitHub-README-Generator
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   - Obtain a Google Gemini API key from [Google AI Studio](https://aistudio.google.com/).
   - Create a `.env` file in the root directory.
   - Add your API key:
     ```env
     GEMINI_API_KEY=YOUR_API_KEY
     ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. Open your browser and navigate to `http://localhost:5173`.

## ▶️ Usage

1. **Launch the application:** Start the local dev server using `npm run dev`.
2. **Upload Files:** Click **"Select Folder"** or drag and drop your project directory into the designated upload area. The app will parse and inspect your files locally while filtering out ignored files (e.g., `node_modules`, lock files, binaries).
3. **Generate README:** Select your preferred README mode (Fresh or Merge) and tone (Detailed, Concise, or Quickstart), then click **Generate README**.
4. **Preview & Export:** View the generated Markdown in real-time. Copy it to your clipboard or download it as `README.md` for your target repository.

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check out the issues page or submit a pull request.

## 📝 License

No license file was detected in this project.
