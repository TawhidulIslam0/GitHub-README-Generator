import { GoogleGenAI } from "@google/genai";
import { ProjectFile, ReadmeMode, ReadmeTone } from "../types";

const apiKey = process.env.API_KEY;
if (!apiKey) {
  throw new Error("API_KEY environment variable not set. Please set it in your .env file.");
}

const ai = new GoogleGenAI({ apiKey });

const MODEL_NAME = "gemini-3.5-flash-lite";
const MAX_CONTENT_LENGTH = 50000;
const MAX_SINGLE_FILE_CHARS = 8000;
const MAX_TREE_LINES = 200;
const REQUEST_TIMEOUT_MS = 90000;

const PRIORITY_FILENAMES = new Set([
  "package.json",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "requirements.txt",
  "pyproject.toml",
  "setup.py",
  "Gemfile",
  "composer.json",
  "go.mod",
  "Cargo.toml",
  "docker-compose.yml",
  "docker-compose.yaml",
  "Dockerfile",
  "README.md",
  "readme.md",
]);

const ENTRYPOINT_BASENAMES = new Set([
  "index",
  "app",
  "main",
  "server",
  "mod",
  "lib",
]);

function getPriorityScore(file: ProjectFile): number {
  if (PRIORITY_FILENAMES.has(file.name)) return 0;
  const dotIdx = file.name.lastIndexOf(".");
  const base = (dotIdx >= 0 ? file.name.slice(0, dotIdx) : file.name).toLowerCase();
  if (ENTRYPOINT_BASENAMES.has(base)) return 1;
  const depth = file.path.split("/").length;
  return depth <= 2 ? 2 : 3;
}

function formatProjectFiles(
  files: ProjectFile[],
  mode: ReadmeMode
): {
  summary: string;
  existingReadme: string | null;
} {
  const existingReadmeFile =
    files.find((f) => f.name.toLowerCase() === "readme.md") || null;

  const filesForContext =
    mode === "merge" && existingReadmeFile
      ? files.filter((f) => f !== existingReadmeFile)
      : files;

  const sortedFiles = [...filesForContext].sort(
    (a, b) => getPriorityScore(a) - getPriorityScore(b)
  );

  const treeLines = filesForContext.slice(0, MAX_TREE_LINES).map((f) => `- ${f.path}`);
  if (filesForContext.length > MAX_TREE_LINES) {
    treeLines.push(`- ... (${filesForContext.length - MAX_TREE_LINES} more files)`);
  }

  const rootNote =
    mode === "merge" && existingReadmeFile
      ? "\n(Note: An existing README.md at the root is provided separately for merging.)"
      : "";

  let combinedContent =
    `Project file structure (${filesForContext.length} files):${rootNote}\n` +
    `${treeLines.join("\n")}\n\nKey file contents:\n\n`;

  for (const file of sortedFiles) {
    const remainingBudget = MAX_CONTENT_LENGTH - combinedContent.length;
    if (remainingBudget <= 250) {
      console.warn(
        `Skipping content of ${file.name} and remaining files to stay within token limits.`
      );
      break;
    }

    const allowedChars = Math.min(MAX_SINGLE_FILE_CHARS, remainingBudget - 120);
    const trimmedContent =
      file.content.length > allowedChars
        ? `${file.content.slice(0, allowedChars)}\n... [truncated]`
        : file.content;

    combinedContent += `--- FILE: ${file.path} ---\n${trimmedContent}\n\n`;
  }

  const trimmedExistingReadme = existingReadmeFile
    ? existingReadmeFile.content.slice(0, 6000)
    : null;

  return {
    summary: combinedContent,
    existingReadme: trimmedExistingReadme,
  };
}

function getToneInstruction(tone: ReadmeTone): string {
  switch (tone) {
    case "concise":
      return "Keep the README crisp, punchy, and concise with short bullet points and minimal prose.";
    case "quickstart":
      return "Prioritize fast setup: make Installation, environment setup, and Usage/run commands front and center, keeping background sections brief.";
    case "detailed":
    default:
      return "Provide thorough, clear, portfolio-ready documentation covering architecture, features, tech stack, setup, usage, and project structure.";
  }
}

const generateReadmePrompt = (
  filesSummary: string,
  mode: ReadmeMode,
  tone: ReadmeTone,
  existingReadme: string | null
): string => {
  const modeSection =
    mode === "merge" && existingReadme
      ? `
    **Existing README Mode (Update & Merge):**
    An existing README.md was found. Keep accurate existing details such as author/contributor names, live demo/repo URLs, and custom project notes, while updating technical details, features, installation/usage steps, and directory structure to match the current project files. Keep sections such as Project Structure (updated to reflect actual paths like frontend/client) when relevant.
    Existing README.md:
    \`\`\`markdown
    ${existingReadme}
    \`\`\`
    `
      : `
    **Fresh README Mode:**
    Generate a clean, well-structured README.md from scratch based on the project files, including a concise Project Structure tree when helpful.
    `;

  return `
    You are an expert software engineer specializing in creating clear, accurate GitHub README.md files.
    Your task is to analyze the following project files and generate a README.md file in Markdown format.

    **Tone & Style:**
    ${getToneInstruction(tone)}

    **Instructions:**
1. **Analyze the Code:** Infer the project's purpose, main language, framework, build tool, and key dependencies strictly from the file structure and contents (treat package manifests, scripts, and config files as ground truth—never guess Create React App if Vite or another bundler is configured).
2. **Avoid Invented Facts:** Do NOT assume a specific license (such as MIT) unless a LICENSE file, manifest, or existing README explicitly states one; if none is found, state that no license file was detected. Do NOT guess live/deployed URLs unless present in the project files or existing README.
3. **Use Markdown:** Output ONLY valid Markdown. Do not wrap the entire output in \`\`\`markdown fences or JSON. Avoid excessive blank lines.
4. **Include Relevant Badges:** Add shields.io badges only for technologies or facts clearly supported by the project files.
5. **Structure and Embellish:** Include relevant sections with clear headings and helpful emojis, and omit sections that do not apply:
  - Project Title (H1)
  - Description
  - ✨ Features
  - 📚 Tech Stack
  - 📁 Project Structure
  - 🚀 Installation
  - ▶️ Usage
  - 🤝 Contributing
  - 📝 License

    ${modeSection}

    **Project Files Data:**
    ${filesSummary}

    Now, generate the complete README.md file.
  `;
};

function cleanMarkdownOutput(rawText: string): string {
  let cleaned = rawText.trim();
  const fenceRegex = /^```(?:markdown|md)?\s*\n([\s\S]*?)\n\s*```$/i;
  const match = cleaned.match(fenceRegex);
  if (match && match[1]) {
    cleaned = match[1].trim();
  }
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");
  return cleaned;
}

function isAbortError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as { name?: string; message?: string };
  return (
    errObj.name === "AbortError" ||
    (typeof errObj.message === "string" &&
      errObj.message.toLowerCase().includes("aborted"))
  );
}

function formatFriendlyError(error: unknown): Error {
  if (isAbortError(error)) {
    return new Error("README generation was cancelled.");
  }

  const errObj = error as { status?: number; message?: string };
  const status = errObj?.status;
  const rawMessage = errObj?.message || String(error || "");

  if (
    status === 429 ||
    rawMessage.includes("429") ||
    rawMessage.includes("RESOURCE_EXHAUSTED")
  ) {
    const retryMatch =
      rawMessage.match(/retry in\s+([\d.]+)s/i) ||
      rawMessage.match(/"retryDelay":"(\d+)s"/i);
    const waitText = retryMatch
      ? ` Please wait ~${Math.ceil(Number(retryMatch[1]))} seconds and try again.`
      : " Please wait a moment and try again.";
    return new Error(`Gemini rate or input-token limit exceeded (429).${waitText}`);
  }

  if (
    status === 401 ||
    status === 403 ||
    rawMessage.toLowerCase().includes("api key")
  ) {
    return new Error(
      "Invalid or missing Gemini API key. Check your .env configuration and try again."
    );
  }

  if (rawMessage.toLowerCase().includes("timed out")) {
    return new Error(
      "Request timed out while generating the README. Try a smaller folder or retry."
    );
  }

  if (rawMessage.toLowerCase().includes("empty response")) {
    return new Error(
      "Gemini returned an empty response. Please try generating again."
    );
  }

  return new Error(`Failed to generate README: ${rawMessage}`);
}

async function callGeminiWithTimeout(
  prompt: string,
  signal?: AbortSignal
): Promise<string> {
  if (signal?.aborted) {
    throw new DOMException("The operation was aborted.", "AbortError");
  }

  let timeoutId: number | undefined;
  let onAbort: (() => void) | undefined;

  const abortPromise = new Promise<never>((_, reject) => {
    timeoutId = window.setTimeout(() => {
      reject(new Error("Request timed out while waiting for Gemini."));
    }, REQUEST_TIMEOUT_MS);

    if (signal) {
      onAbort = () => {
        reject(new DOMException("The operation was aborted.", "AbortError"));
      };
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
      }),
      abortPromise,
    ]);

    const text = response?.text;
    if (!text || !text.trim()) {
      throw new Error("Gemini returned an empty response.");
    }

    return cleanMarkdownOutput(text);
  } finally {
    if (timeoutId !== undefined) {
      window.clearTimeout(timeoutId);
    }
    if (signal && onAbort) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}

export const generateReadme = async (
  files: ProjectFile[],
  mode: ReadmeMode = "fresh",
  tone: ReadmeTone = "detailed",
  signal?: AbortSignal
): Promise<string> => {
  if (!files || files.length === 0) {
    throw new Error("No files provided.");
  }

  const { summary, existingReadme } = formatProjectFiles(files, mode);
  const prompt = generateReadmePrompt(summary, mode, tone, existingReadme);
  const sleep = (ms: number) =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException("The operation was aborted.", "AbortError"));
        return;
      }
      const id = window.setTimeout(() => {
        cleanup();
        resolve();
      }, ms);
      const onAbort = () => {
        window.clearTimeout(id);
        cleanup();
        reject(new DOMException("The operation was aborted.", "AbortError"));
      };
      const cleanup = () => signal?.removeEventListener("abort", onAbort);
      signal?.addEventListener("abort", onAbort, { once: true });
    });

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await callGeminiWithTimeout(prompt, signal);
    } catch (error) {
      if (isAbortError(error)) {
        throw formatFriendlyError(error);
      }
      const friendlyError = formatFriendlyError(error);
      const is429 = friendlyError.message.includes("(429)");
      if (is429 && attempt === 0) {
        await sleep(9000);
        continue;
      }
      console.error("Error generating README from Gemini:", error);
      throw friendlyError;
    }
  }

  throw new Error("Failed to generate README after retrying due to rate limits.");
};