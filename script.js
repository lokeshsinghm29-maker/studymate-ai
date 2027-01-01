// =====================================================
// STUDYMATE AI - COMPLETE FRONTEND JAVASCRIPT
// Version 4.0
// AI Tutor + Assignment Assistant + AI Exam Preparation
// =====================================================

// Public Cloudflare Worker endpoint.
// Never put Gemini API keys or private secrets here.

const API_URL =
  "https://studymate-ai-gemini.lokeshlsm54.workers.dev/";

const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "studymate_profile_v1";

let profile = {};
let tutorBusy = false;
let assignmentBusy = false;
let quizBusy = false;

let activeQuiz = [];
let selectedPdfUrl = null;


// =====================================================
// INITIALIZATION
// =====================================================

$("year").textContent = new Date().getFullYear();

try {
  profile = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
} catch {
  profile = {};
}

loadProfile();
updateDashboard();


// =====================================================
// MOBILE NAVIGATION
// =====================================================

$("menuToggle").addEventListener("click", () => {
  const nav = $("mainNav");

  const open = nav.classList.toggle("open");

  $("menuToggle").setAttribute(
    "aria-expanded",
    String(open)
  );
});

document.querySelectorAll("#mainNav a").forEach(link => {
  link.addEventListener("click", () => {
    $("mainNav").classList.remove("open");

    $("menuToggle").setAttribute(
      "aria-expanded",
      "false"
    );
  });
});


// =====================================================
// WORKSPACE NAVIGATION
// =====================================================

function openPage(page) {
  const target = $("page-" + page);

  if (!target) return;

  document.querySelectorAll(".app-page").forEach(section => {
    section.classList.remove("active");
  });

  target.classList.add("active");

  document.querySelectorAll(".side-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  $("workspace").scrollIntoView({
    behavior: "smooth"
  });
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-open]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.open);
  });
});


// =====================================================
// STUDENT ONBOARDING
// =====================================================

$("onboardingForm").addEventListener("submit", event => {
  event.preventDefault();

  profile = {
    name: $("studentName").value.trim(),
    degree: $("degree").value,
    year: $("academicYear").value,
    semester: $("semester").value,
    subjects: $("subjects").value.trim(),
    language: $("preferredLanguage").value,
    level: $("explanationLevel").value
  };

  if (
    !profile.name ||
    !profile.degree ||
    !profile.year ||
    !profile.semester
  ) {
    $("onboardingStatus").textContent =
      "Please complete all required fields.";
    return;
  }

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(profile)
    );

    $("onboardingStatus").textContent =
      "Preferences saved successfully!";

  } catch {
    $("onboardingStatus").textContent =
      "Preferences could not be saved.";
  }

  $("tutorLanguage").value = profile.language;

  updateDashboard();
  openPage("dashboard");
});

function loadProfile() {
  $("studentName").value = profile.name || "";
  $("degree").value = profile.degree || "";
  $("academicYear").value = profile.year || "";
  $("semester").value = profile.semester || "";
  $("subjects").value = profile.subjects || "";
  $("preferredLanguage").value =
    profile.language || "English";
  $("explanationLevel").value =
    profile.level || "Beginner";
  $("tutorLanguage").value =
    profile.language || "English";
}

function updateDashboard() {
  $("welcomeName").textContent =
    "Hello, " + (profile.name || "Student") + "! 👋";

  $("dashDegree").textContent =
    profile.degree || "Not selected";

  $("dashSemester").textContent =
    profile.semester || "Not selected";

  $("dashLanguage").textContent =
    profile.language || "English";

  const details = $("profileDetails");
  details.replaceChildren();

  const fields = [
    ["Name", profile.name],
    ["Degree", profile.degree],
    ["Academic Year", profile.year],
    ["Semester", profile.semester],
    ["Subjects", profile.subjects],
    ["Language", profile.language],
    ["Explanation Level", profile.level]
  ];

  fields.forEach(([label, value]) => {
    const paragraph = document.createElement("p");
    const strong = document.createElement("strong");

    strong.textContent = label + ": ";

    paragraph.append(
      strong,
      document.createTextNode(value || "Not selected")
    );

    details.appendChild(paragraph);
  });
}

$("clearProfile").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);

  profile = {};

  $("onboardingForm").reset();

  loadProfile();
  updateDashboard();

  alert("Saved preferences have been deleted.");
});


// =====================================================
// SAFE AI ANSWER FORMATTING
// =====================================================

function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatInline(text) {
  let safe = escapeHTML(text);

  safe = safe.replace(
    /`([^`]+)`/g,
    "<code>$1</code>"
  );

  safe = safe.replace(
    /\*\*(.+?)\*\*/g,
    "<strong>$1</strong>"
  );

  safe = safe.replace(
    /\*([^*\n]+)\*/g,
    "<em>$1</em>"
  );

  return safe;
}

function formatAIAnswer(text) {
  const lines = String(text)
    .replace(/\r\n/g, "\n")
    .split("\n");

  let html = "";
  let paragraph = [];
  let listType = null;
  let inCode = false;
  let codeLines = [];

  function flushParagraph() {
    if (!paragraph.length) return;

    html += "<p>" +
      paragraph.map(formatInline).join("<br>") +
      "</p>";

    paragraph = [];
  }

  function closeList() {
    if (!listType) return;

    html += "</" + listType + ">";
    listType = null;
  }

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      flushParagraph();
      closeList();

      if (inCode) {
        html += "<pre><code>" +
          escapeHTML(codeLines.join("\n")) +
          "</code></pre>";

        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }

      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (!trimmed) {
      flushParagraph();
      closeList();
      continue;
    }

    const heading = trimmed.match(
      /^(#{1,3})\s+(.+)$/
    );

    if (heading) {
      flushParagraph();
      closeList();

      const level = heading[1].length;

      html += `<h${level}>` +
        formatInline(heading[2]) +
        `</h${level}>`;

      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      flushParagraph();
      closeList();
      html += "<hr>";
      continue;
    }

    const unordered = trimmed.match(
      /^[-*]\s+(.+)$/
    );

    const ordered = trimmed.match(
      /^\d+[.)]\s+(.+)$/
    );

    if (unordered || ordered) {
      flushParagraph();

      const type = unordered ? "ul" : "ol";

      if (listType !== type) {
        closeList();
        html += "<" + type + ">";
        listType = type;
      }

      html += "<li>" +
        formatInline((unordered || ordered)[1]) +
        "</li>";

      continue;
    }

    closeList();
    paragraph.push(trimmed);
  }

  flushParagraph();
  closeList();

  if (inCode) {
    html += "<pre><code>" +
      escapeHTML(codeLines.join("\n")) +
      "</code></pre>";
  }

  return html;
}

// ============================================
// STUDYMATE AI - MATHEMATICAL FORMULA RENDERING
// ============================================

function renderMathInAnswer(element) {
  if (!element) return;

  if (typeof renderMathInElement !== "function") {
    console.warn("KaTeX auto-render is not available.");
    return;
  }

  renderMathInElement(element, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false },
      { left: "$", right: "$", display: false }
    ],
    throwOnError: false,
    strict: "ignore"
  });
}

// =====================================================
// CHAT MESSAGE DISPLAY
// =====================================================

function addChatMessage(sender, text) {
  const box = $("chatMessages");

  const empty = box.querySelector(".empty-state");

  if (empty) empty.remove();

  const message = document.createElement("div");

  message.className = "chat-message " + sender;

  if (sender === "ai") {
    message.classList.add("ai-answer");

    message.innerHTML = formatAIAnswer(text);
  } else {
    message.textContent = text;
  }

  box.appendChild(message);
  box.scrollTop = box.scrollHeight;
}


// =====================================================
// SHARED API REQUEST FUNCTION
// =====================================================

async function requestAI(payload) {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, 30000);

  try {
    const response = await fetch(API_URL, {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(payload),

      signal: controller.signal
    });

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error(
        "Invalid response from AI server."
      );
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          "Too many requests. Please try again later."
        );
      }

      throw new Error(
        data.error || "AI service is unavailable."
      );
    }

    return data;

  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(
        "The AI request timed out."
      );
    }

    throw error;

  } finally {
    clearTimeout(timer);
  }
}


// =====================================================
// AI PERSONAL TUTOR
// =====================================================

$("tutorForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (tutorBusy) return;

  const question = $("tutorQuestion").value.trim();

  if (!question) return;

  addChatMessage("user", question);
  $("tutorQuestion").value = "";

  tutorBusy = true;
  $("tutorSend").disabled = true;
  $("tutorStatus").textContent = "Thinking...";

  try {
    const data = await requestAI({
      mode: "tutor",
      question,
      subject: $("tutorSubject").value.trim(),
      language: $("tutorLanguage").value,
      level: profile.level || "Beginner"
    });

    if (
      typeof data.answer !== "string" ||
      !data.answer.trim()
    ) {
      throw new Error("AI returned an empty response.");
    }

    addChatMessage("ai", data.answer);

    $("tutorStatus").textContent =
      "Response received successfully";

  } catch (error) {
    console.error("Tutor error:", error);

    addChatMessage(
      "ai",
      "Sorry! " + error.message
    );

    $("tutorStatus").textContent = "Request failed";

  } finally {
    tutorBusy = false;
    $("tutorSend").disabled = false;
  }
});


// =====================================================
// ASSIGNMENT ASSISTANT
// =====================================================

$("assignmentForm").addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    if (assignmentBusy) return;

    const question =
      $("assignmentQuestion").value.trim();

    const subject =
      $("assignmentSubject").value.trim();

    const assignmentType =
      $("assignmentType").value;

    const level =
      $("assignmentLevel").value;

    if (!question || !subject) {
      $("assignmentStatus").textContent =
        "Please enter a subject and question.";
      return;
    }

    const result = $("assignmentResult");
    const status = $("assignmentStatus");

    const button = $("assignmentForm")
      .querySelector('button[type="submit"]');

    assignmentBusy = true;
    button.disabled = true;

    result.textContent = "";
    result.classList.remove("ai-answer");

    status.textContent =
      "Generating assignment guidance...";

    try {
      const data = await requestAI({
        mode: "assignment",
        question,
        subject,
        assignmentType,
        level,
        language: profile.language || "English"
      });

      if (
        typeof data.answer !== "string" ||
        !data.answer.trim()
      ) {
        throw new Error(
          "AI returned an empty response."
        );
      }

      result.classList.add("ai-answer");
      result.innerHTML = formatAIAnswer(data.answer);

      status.textContent =
        "Assignment guidance generated successfully!";

    } catch (error) {
      console.error("Assignment error:", error);

      result.classList.remove("ai-answer");

      result.textContent =
        "Unable to generate guidance. " +
        error.message;

      status.textContent = "Request failed";

    } finally {
      assignmentBusy = false;
      button.disabled = false;
    }
  }
);


// =====================================================
// COPY ASSIGNMENT GUIDANCE
// =====================================================

$("copyAssignment").addEventListener(
  "click",
  async () => {
    const text = $("assignmentResult").innerText;

    if (!text.trim()) {
      $("assignmentStatus").textContent =
        "No guidance available to copy.";
      return;
    }

    try {
      await navigator.clipboard.writeText(text);

      $("assignmentStatus").textContent =
        "Guidance copied successfully!";

    } catch {
      $("assignmentStatus").textContent =
        "Copy unavailable. Copy manually.";
    }
  }
);


// =====================================================
// AI EXAM PREPARATION
// =====================================================

$("quizSetup").addEventListener("submit", async event => {
  event.preventDefault();

  if (quizBusy) return;

  const subject = $("quizSubject").value;
  const topic = $("quizTopic").value.trim();
  const level = $("quizDifficulty").value;
  const count = Number($("quizCount").value);

  const area = $("quizArea");
  const result = $("quizResult");

  const button = $("quizSetup")
    .querySelector('button[type="submit"]');

  if (!subject) {
    alert("Please select a subject.");
    return;
  }

  quizBusy = true;
  button.disabled = true;
  button.textContent = "Generating Quiz...";

  area.hidden = false;
  result.hidden = true;

  area.replaceChildren();

  const loading = document.createElement("p");
  loading.textContent =
    "🤖 Gemini is generating your practice questions...";

  area.appendChild(loading);

  try {
    const data = await requestAI({
      mode: "exam",
      subject,
      topic: topic || "General",
      level,
      count,
      language: profile.language || "English"
    });

    if (
      !Array.isArray(data.questions) ||
      data.questions.length !== count
    ) {
      throw new Error("Invalid quiz received from AI.");
    }

    const valid = data.questions.every(item =>
      typeof item.question === "string" &&
      item.question.trim().length > 0 &&
      Array.isArray(item.options) &&
      item.options.length === 4 &&
      item.options.every(option =>
        typeof option === "string" &&
        option.trim().length > 0
      ) &&
      Number.isInteger(item.answer) &&
      item.answer >= 0 &&
      item.answer <= 3 &&
      typeof item.explanation === "string"
    );

    if (!valid) {
      throw new Error(
        "Quiz questions are incorrectly formatted."
      );
    }

    activeQuiz = data.questions;

    renderAIQuiz();

  } catch (error) {
    console.error("Exam preparation error:", error);

    area.replaceChildren();

    const message = document.createElement("p");
    message.textContent = "❌ " + error.message;

    area.appendChild(message);

  } finally {
    quizBusy = false;
    button.disabled = false;
    button.textContent = "Start Practice Quiz →";
  }
});


// =====================================================
// DISPLAY AI-GENERATED QUIZ
// =====================================================

function renderAIQuiz() {
  const area = $("quizArea");
  area.replaceChildren();

  const form = document.createElement("form");

  activeQuiz.forEach((item, index) => {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "quiz-question";

    const legend = document.createElement("legend");
    legend.textContent =
      `${index + 1}. ${item.question}`;

    fieldset.appendChild(legend);

    item.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "quiz-option";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = `question${index}`;
      radio.value = String(optionIndex);
      radio.required = true;

      label.append(
        radio,
        document.createTextNode(option)
      );

      fieldset.appendChild(label);
    });

    form.appendChild(fieldset);
  });

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "btn primary";
  submit.textContent = "Submit Answers";

  form.appendChild(submit);

  form.addEventListener("submit", submitAIQuiz);

  area.appendChild(form);
}


// =====================================================
// EVALUATE QUIZ
// =====================================================

function submitAIQuiz(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const data = new FormData(form);

  let score = 0;

  const result = $("quizResult");
  result.replaceChildren();

  const details = document.createElement("div");

  activeQuiz.forEach((item, index) => {
    const selected = Number(
      data.get(`question${index}`)
    );

    const correct = selected === item.answer;

    if (correct) score++;

    const section = document.createElement("div");
    section.className = "quiz-question";

    const heading = document.createElement("h3");
    heading.textContent =
      `${index + 1}. ${item.question}`;

    const outcome = document.createElement("p");
    outcome.textContent = correct
      ? "✅ Correct!"
      : "❌ Incorrect.";

    const correctAnswer = document.createElement("p");
    correctAnswer.textContent =
      "Correct answer: " + item.options[item.answer];

    const explanation = document.createElement("p");
    explanation.textContent =
      "Explanation: " + item.explanation;

    section.append(
      heading,
      outcome,
      correctAnswer,
      explanation
    );

    details.appendChild(section);
  });

  const heading = document.createElement("h3");
  heading.textContent =
    `Your Score: ${score} / ${activeQuiz.length}`;

  const percentage = document.createElement("p");
  percentage.textContent =
    `Percentage: ${Math.round(
      score / activeQuiz.length * 100
    )}%`;

  result.append(
    heading,
    percentage,
    details
  );

  result.hidden = false;

  form.querySelectorAll("input, button").forEach(element => {
    element.disabled = true;
  });

  result.scrollIntoView({
    behavior: "smooth"
  });
}


// =====================================================
// PDF VALIDATION AND PREVIEW
// =====================================================

$("pdfInput").addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  const maxSize = 10 * 1024 * 1024;

  const isPdf =
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf");

  if (!isPdf) {
    $("uploadStatus").textContent =
      "Please select a PDF file.";

    event.target.value = "";
    return;
  }

  if (file.size > maxSize) {
    $("uploadStatus").textContent =
      "File exceeds the 10 MB limit.";

    event.target.value = "";
    return;
  }

  if (selectedPdfUrl) {
    URL.revokeObjectURL(selectedPdfUrl);
  }

  selectedPdfUrl = URL.createObjectURL(file);

  $("fileName").textContent = file.name;

  $("fileSize").textContent =
    (file.size / (1024 * 1024)).toFixed(2) + " MB";

  $("fileDetails").hidden = false;

  $("uploadStatus").textContent =
    "PDF selected locally. No server upload performed.";
});

$("previewPdf").addEventListener("click", () => {
  if (!selectedPdfUrl) return;

  window.open(
    selectedPdfUrl,
    "_blank",
    "noopener,noreferrer"
  );
});

$("deletePdf").addEventListener("click", () => {
  if (selectedPdfUrl) {
    URL.revokeObjectURL(selectedPdfUrl);
  }

  selectedPdfUrl = null;

  $("pdfInput").value = "";
  $("fileDetails").hidden = true;

  $("uploadStatus").textContent =
    "No file selected.";
});


// ============================================
// STUDYMATE AI - PDF TEXT EXTRACTION
// ============================================

let extractedPdfText = "";
let pdfProcessing = false;

// Configure PDF.js
if (typeof pdfjsLib !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

// ============================================
// EXTRACT TEXT FROM PDF
// ============================================

// ============================================
// STUDYMATE AI - PDF EXTRACTION WITH OCR
// ============================================

async function extractPdfText(file) {
  if (typeof pdfjsLib === "undefined") {
    throw new Error("PDF.js library failed to load.");
  }

  const buffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(buffer)
  }).promise;

  const pages = [];

  // Process up to 20 pages.
  const maxPages = Math.min(pdf.numPages, 20);

  let ocrWorker = null;

  try {
    for (
      let pageNumber = 1;
      pageNumber <= maxPages;
      pageNumber++
    ) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      const lines = [];
      let currentLine = [];
      let previousY = null;

      // Extract normal PDF text.
      for (const item of content.items) {
        if (typeof item.str !== "string") continue;

        const value = item.str.trim();
        if (!value) continue;

        const y = item.transform?.[5];

        if (
          previousY !== null &&
          Number.isFinite(y) &&
          Math.abs(y - previousY) > 3
        ) {
          lines.push(currentLine.join(" "));
          currentLine = [];
        }

        currentLine.push(value);

        if (Number.isFinite(y)) {
          previousY = y;
        }

        if (item.hasEOL) {
          lines.push(currentLine.join(" "));
          currentLine = [];
          previousY = null;
        }
      }

      if (currentLine.length) {
        lines.push(currentLine.join(" "));
      }

      let text = lines.join("\n").trim();

      // Ignore scanner watermark when checking for readable text.
      const meaningfulText = text
        .replace(/Scanned by CamScanner/gi, "")
        .trim();

      // Run OCR if there is little readable text.
      if (meaningfulText.length < 80) {
        if (typeof Tesseract === "undefined") {
          throw new Error(
            "Tesseract.js is not loaded. Check index.html."
          );
        }

        if (!ocrWorker) {
          ocrWorker = await Tesseract.createWorker("eng");
        }

        $("pdfAIStatus").textContent =
          `Running OCR on page ${pageNumber} of ${maxPages}...`;

        // Render scanned page at higher resolution.
        const viewport = page.getViewport({
          scale: 2
        });

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        await page.render({
          canvasContext: context,
          viewport
        }).promise;

        // Recognize printed text in the scanned image.
        const result = await ocrWorker.recognize(canvas);

        text = result.data.text.trim();

        // Release canvas memory.
        canvas.width = 0;
        canvas.height = 0;
      }

      pages.push(`Page ${pageNumber}\n${text}`);
    }

    return pages.join("\n\n");

  } finally {
    if (ocrWorker) {
      await ocrWorker.terminate();
    }
  }
}

// ============================================
// PROCESS SELECTED PDF
// ============================================

$("pdfInput").addEventListener("change", async event => {

  const file = event.target.files[0];

  if (!file || pdfProcessing) return;

  extractedPdfText = "";
  pdfProcessing = true;

  $("pdfAIStatus").textContent =
    "Reading PDF document...";

  try {

    const maxSize = 10 * 1024 * 1024;

    if (file.size > maxSize) {
      throw new Error("PDF exceeds the 10 MB limit.");
    }

    const text = await extractPdfText(file);

    if (!text.trim()) {
      throw new Error(
        "No readable text found. Scanned PDFs are not supported yet."
      );
    }

    extractedPdfText = text;

    $("pdfAIStatus").textContent =
      `PDF ready! Extracted ${text.length} characters.`;

  } catch (error) {

    console.error("PDF extraction error:", error);

    $("pdfAIStatus").textContent = error.message;

  } finally {
    pdfProcessing = false;
  }

});


// ============================================
// STUDYMATE AI - PDF AI INTEGRATION
// ============================================

const DOCUMENT_API_URL =
  "https://studymate-ai-document.lokeshlsm54.workers.dev/";

const MAX_DOCUMENT_CHARS = 5500;

let documentAIBusy = false;


// ============================================
// SELECT PDF TEXT EXCERPT
// ============================================
function getDocumentExcerpt(action, question = "") {
  if (
    typeof extractedPdfText !== "string" ||
    !extractedPdfText.trim()
  ) {
    throw new Error("Please select a readable PDF first.");
  }

  const text = extractedPdfText.trim();

  if (action !== "ask") {
    return text.slice(0, MAX_DOCUMENT_CHARS);
  }

  // Detect question number from student request.
  const numberMatch = question.match(
    /\b(?:question|q)\s*\.?\s*(?:no\.?\s*)?(\d{1,3})\b/i
  );

  if (numberMatch) {
    const number = Number(numberMatch[1]);

    // Match Q21, Question 21, 21., 21)
    // even when embedded in extracted text.
   const pattern = new RegExp(
  "(?:^|\\n)\\s*" +
  "(?:Q(?:uestion)?\\s*\\.?\\s*)?" +
  number +
  "(?=\\s|[.)])",
  "gim"
);

    const matches = [...text.matchAll(pattern)];

    if (matches.length) {
      const start = matches[0].index;

      return text.slice(
        start,
        start + MAX_DOCUMENT_CHARS
      );
    }

    throw new Error(
      "Question " + number +
      " was not found in the extracted PDF text."
    );
  }

  // General keyword-based retrieval.
  const terms = question.toLowerCase()
    .match(/[\p{L}\p{N}]{3,}/gu) || [];

  const chunks = text.match(/[\s\S]{1,2500}/g) || [];

  let bestChunk = chunks[0] || "";
  let bestScore = -1;

  for (const chunk of chunks) {
    const lower = chunk.toLowerCase();

    const score = terms.filter(term =>
      lower.includes(term)
    ).length;

    if (score > bestScore) {
      bestScore = score;
      bestChunk = chunk;
    }
  }

  return bestChunk.slice(0, MAX_DOCUMENT_CHARS);
}



// ============================================
// SEND PDF TEXT TO GEMINI
// ============================================

async function requestDocumentAI(action, question = "") {

  const excerpt = getDocumentExcerpt(action, question);

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 30000);

  try {

    const response = await fetch(DOCUMENT_API_URL, {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        action,
        text: excerpt,
        question,
        language: profile.language || "English"
      }),

      signal: controller.signal
    });

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error("Invalid response from Document AI.");
    }

    if (!response.ok) {

      if (response.status === 429) {
        throw new Error(
          "Too many requests. Please try again later."
        );
      }

      throw new Error(
        data.error || "Document AI request failed."
      );
    }

    if (
      typeof data.answer !== "string" ||
      !data.answer.trim()
    ) {
      throw new Error("Gemini returned an empty answer.");
    }

    return data.answer;

  } catch (error) {

    if (error.name === "AbortError") {
      throw new Error("Document AI request timed out.");
    }

    throw error;

  } finally {
    clearTimeout(timeout);
  }
}


// ============================================
// DISPLAY FORMATTED PDF ANSWER
// ============================================

function displayDocumentAIResult(answer) {

  const result = $("pdfAIResult");

  result.hidden = false;
  result.classList.add("ai-answer");

  result.innerHTML = formatAIAnswer(answer);
}


// ============================================
// RUN PDF AI ACTION
// ============================================

async function runDocumentAI(action) {

  if (documentAIBusy || pdfProcessing) return;

  const question = action === "ask"
    ? $("pdfQuestion").value.trim()
    : "";

  if (action === "ask" && !question) {
    $("pdfAIStatus").textContent =
      "Please enter a question about your PDF.";
    return;
  }

  if (!extractedPdfText.trim()) {
    $("pdfAIStatus").textContent =
      "Please select a readable PDF first.";
    return;
  }

  documentAIBusy = true;

  const buttons = [
    $("summarizePdf"),
    $("importantPoints"),
    $("askPdf")
  ];

  buttons.forEach(button => {
    button.disabled = true;
  });

  $("pdfAIStatus").textContent =
    "Gemini is analyzing the selected PDF excerpt...";

  $("pdfAIResult").hidden = true;

  try {

    const answer = await requestDocumentAI(
      action,
      question
    );

    displayDocumentAIResult(answer);

    $("pdfAIStatus").textContent =
      "Analysis complete. Results are based on a selected PDF excerpt.";

  } catch (error) {

    console.error("Document AI error:", error);

    $("pdfAIStatus").textContent = error.message;

  } finally {

    documentAIBusy = false;

    buttons.forEach(button => {
      button.disabled = false;
    });
  }
}


// ============================================
// CONNECT PDF BUTTONS
// ============================================

$("summarizePdf").addEventListener("click", () => {
  runDocumentAI("summary");
});

$("importantPoints").addEventListener("click", () => {
  runDocumentAI("important");
});

$("askPdf").addEventListener("click", () => {
  runDocumentAI("ask");
});


// ============================================
// STUDYMATE AI - QUESTION PAPER DETECTION
// ============================================

// ============================================
// DETECT QUESTIONS IN NORMAL AND SCANNED PDFS
// ============================================

// ============================================
// STUDYMATE AI - FLEXIBLE QUESTION DETECTOR
// ============================================

// ============================================
// STUDYMATE AI - QUESTION DETECTION
// Normal PDFs + Scanned PDFs
// ============================================

function detectQuestionCandidates() {
  if (
    typeof extractedPdfText !== "string" ||
    !extractedPdfText.trim()
  ) {
    throw new Error("Please upload a readable PDF first.");
  }

  const text = extractedPdfText;
  const matches = [];

  // Recognize numbered questions at the beginning of lines.
  // Supports: 1 Question, 1. Question, Q1, Question 1
  const linePattern =
    /(?:^|\n)[ \t]*(?:Q(?:uestion)?[ \t]*\.?[ \t]*)?(\d{1,3})[ \t]*[.):]?[ \t]+(?=[A-Za-z(])/gim;

  // Recognize embedded headings in scanned OCR text.
  // Example: "(True/False) 3. Attempt any two parts"
  const headingPattern =
    /\b(\d{1,3})[ \t]*[.):]?[ \t]+(?=(?:Attempt|Answer|Solve|Explain|Describe|Discuss|Fill\s+in|Write\s+short|Find|Calculate)\b)/gi;

  function addMatches(pattern, source) {
    let match;

    while ((match = pattern.exec(text)) !== null) {
      const number = Number(match[1]);

      if (number < 1 || number > 200) continue;

      const numberOffset = match[0].indexOf(match[1]);
      const start = match.index + numberOffset;

      const preview = text
        .slice(start, start + 200)
        .trim()
        .replace(/\s+/g, " ");

      if (
        /^\d+\s+Page\s+\d+/i.test(preview) ||
        /Scanned by CamScanner/i.test(preview.slice(0, 50))
      ) {
        continue;
      }

      matches.push({
        number,
        start,
        preview,
        source
      });
    }
  }

  addMatches(linePattern, "line");
  addMatches(headingPattern, "heading");

  // Remove duplicate positions.
  const unique = new Map();

  for (const item of matches) {
    const key = item.number + ":" + item.start;

    if (!unique.has(key)) {
      unique.set(key, item);
    }
  }

  const ordered = [...unique.values()]
    .sort((a, b) => a.start - b.start);

  // Keep the first plausible occurrence of each number.
  const seen = new Set();
  const candidates = [];

  for (const item of ordered) {
    if (seen.has(item.number)) continue;

    seen.add(item.number);

    candidates.push({
      number: item.number,
      start: item.start,
      preview: item.preview
    });
  }

  return candidates;
}


// ============================================
// EXTRACT QUESTION SECTIONS
// ============================================

function extractQuestionSections() {
  const candidates = detectQuestionCandidates();
  const sections = [];

  for (let i = 0; i < candidates.length; i++) {
    const current = candidates[i];
    const next = candidates[i + 1];

    const start = current.start;

    const end = next
      ? next.start
      : extractedPdfText.length;

    const questionText = extractedPdfText
      .slice(start, end)
      .trim();

    if (!questionText) continue;

    sections.push({
      number: current.number,
      text: questionText
    });
  }

  return sections;
}

// ============================================
// PREVIEW QUESTION CANDIDATES
// ============================================

function previewQuestionCandidates() {
  try {
    const candidates = detectQuestionCandidates();

    console.table(
      candidates.map(item => ({
        question: item.number,
        preview: item.preview
      }))
    );

    alert(
      "Detected " +
      candidates.length +
      " possible questions. Check the browser Console."
    );

  } catch (error) {
    alert(error.message);
  }
}


// ============================================
// STUDYMATE AI - QUESTION PAPER SOLVER
// FIRST TEST: QUESTIONS 1-3 ONLY
// ============================================

let solvedQuestionAnswers = [];
let questionPaperSolving = false;

const SOLVER_TEST_LIMIT = 200;
const SOLVER_BATCH_SIZE = 5;
const SOLVER_BATCH_DELAY = 5000;

const SOLVER_MAX_CHARS = 5500;

// ============================================
// DISPLAY SOLVED QUESTIONS SAFELY
// ============================================

function showSolvedQuestionPaper() {
  const result = document.getElementById("pdfAIResult");

  if (!result) {
    throw new Error("PDF result area was not found.");
  }

  result.hidden = false;
  result.classList.add("ai-answer");

  // Clear previous results.
  result.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = "Solved Question Paper";
  result.appendChild(heading);

  for (const item of solvedQuestionAnswers) {
    const section = document.createElement("section");
    section.className = "solved-question";

    const title = document.createElement("h3");
    title.textContent = "Question " + item.number;

    const answer = document.createElement("div");
    answer.className = "solved-answer";

    // Plain text prevents unsafe HTML injection.
    answer.innerHTML = formatAIAnswer(item.answer);

    renderMathInAnswer(answer);

    section.appendChild(title);
    section.appendChild(answer);

    result.appendChild(section);
    // Enable download when at least one valid answer exists.
const downloadButton = $("downloadSolvedPdf");

if (downloadButton && !questionPaperSolving) {
  downloadButton.disabled =
    !solvedQuestionAnswers.some(
      item =>
        typeof item.answer === "string" &&
        item.answer.trim() &&
        !item.answer.startsWith("Unable to solve:") &&
        !item.answer.startsWith("Question exceeds")
    );
}
  }
}

// ============================================
// SOLVE FIRST THREE QUESTIONS
// ============================================

// ============================================
// SOLVE QUESTION PAPER IN BATCHES
// ============================================

async function solveQuestionPaperTest() {
  const status = $("pdfAIStatus");
  const solveButton = $("solveQuestionPaper");
  const downloadButton = $("downloadSolvedPdf");

  if (questionPaperSolving || documentAIBusy) return;

  if (pdfProcessing) {
    status.textContent = "Please wait for PDF extraction.";
    return;
  }

  if (!questionsConfirmed || !reviewedQuestions.length) {
  status.textContent =
    "Please review and confirm questions before solving.";
  return;
}

const questions = reviewedQuestions;

  const selectedQuestions = questions
    .filter(q =>
      q.number >= 1 &&
      q.number <= SOLVER_TEST_LIMIT
    )
    .sort((a, b) => a.number - b.number);

  if (!selectedQuestions.length) {
    status.textContent = "No questions were detected.";
    return;
  }

  const confirmed = confirm(
    "Solve " + selectedQuestions.length +
    " questions using Gemini?\n\n" +
    "This may take several minutes and use your API quota."
  );

  if (!confirmed) return;

  questionPaperSolving = true;
  solveButton.disabled = true;
  downloadButton.disabled = true;
  

  solvedQuestionAnswers = [];

  $("pdfAIResult").hidden = true;

  let completed = 0;
  let stoppedEarly = false;

  const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

  try {
    for (
      let start = 0;
      start < selectedQuestions.length;
      start += SOLVER_BATCH_SIZE
    ) {
      const batch = selectedQuestions.slice(
        start,
        start + SOLVER_BATCH_SIZE
      );

      const batchNumber =
        Math.floor(start / SOLVER_BATCH_SIZE) + 1;

      for (const question of batch) {
        status.textContent =
          "Solving Question " + question.number +
          " (" + completed + "/" +
          selectedQuestions.length + " processed)...";

        if (question.text.length > SOLVER_MAX_CHARS) {
          solvedQuestionAnswers.push({
            number: question.number,
            answer:
              "Question exceeds the current AI request limit."
          });

          completed++;
          showSolvedQuestionPaper();
          continue;
        }

        try {
          const answer =
            await requestDocumentAIForQuestion(question);

          solvedQuestionAnswers.push({
            number: question.number,
            answer
          });

        } catch (error) {
          console.error(
            "Question " + question.number + " failed:",
            error
          );

          solvedQuestionAnswers.push({
            number: question.number,
            answer: "Unable to solve: " + error.message
          });

          if (
            /429|quota|rate limit|too many requests/i.test(
              error.message
            )
          ) {
            stoppedEarly = true;
          }
        }

        completed++;
        showSolvedQuestionPaper();

        if (stoppedEarly) break;
      }

      if (stoppedEarly) break;

      const moreQuestions =
        start + SOLVER_BATCH_SIZE <
        selectedQuestions.length;

      if (moreQuestions) {
        status.textContent =
          "Batch " + batchNumber +
          " complete. Waiting 5 seconds...";

        await sleep(SOLVER_BATCH_DELAY);
      }
    }

    status.textContent = stoppedEarly
      ? "Stopped due to an API request limit. " +
        completed + " questions processed."
      : "Processing finished. " +
        completed + " questions processed.";

} finally {
  questionPaperSolving = false;
  solveButton.disabled = false;

  const hasAnswers = solvedQuestionAnswers.some(
    item =>
      typeof item.answer === "string" &&
      item.answer.trim() &&
      !item.answer.startsWith("Unable to solve:") &&
      !item.answer.startsWith("Question exceeds")
  );

  downloadButton.disabled = !hasAnswers;
}
}

// ============================================
// SEND INDIVIDUAL QUESTION TO GEMINI
// ============================================

async function requestDocumentAIForQuestion(question) {
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    30000
  );

  try {
    const response = await fetch(DOCUMENT_API_URL, {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        action: "ask",
        text: question.text.slice(0, SOLVER_MAX_CHARS),
        question:
          "Solve Question " + question.number +
          ". Provide the correct answer and explanation.",
        language:
          typeof profile !== "undefined"
            ? profile.language || "English"
            : "English"
      }),

      signal: controller.signal
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Document AI request failed."
      );
    }

    if (!data.answer || typeof data.answer !== "string") {
      throw new Error("Gemini returned an empty answer.");
    }

    return data.answer;

  
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("AI request timed out.");
    }

    throw error;

  } finally {
    clearTimeout(timeout);
  }
}


// ============================================
// CONNECT SOLVE QUESTION PAPER BUTTON
// ============================================

$("solveQuestionPaper").addEventListener("click", () => {
  solveQuestionPaperTest();
});

// ============================================
// DOWNLOAD FORMATTED SOLVED ANSWERS AS PDF
// ============================================

function downloadSolvedAnswers() {
  const result = $("pdfAIResult");

  const solvedSections = result.querySelectorAll(
    ".solved-question"
  );

  if (!solvedSections.length) {
    alert("Please solve the question paper first.");
    return;
  }

  const printableWindow = window.open("", "_blank");

  if (!printableWindow) {
    alert("Please allow pop-ups to save the PDF.");
    return;
  }

  const title = "StudyMate AI - Solved Question Paper";

  // Copy formatted HTML, including rendered KaTeX.
  const formattedAnswers = Array.from(solvedSections)
    .map(section => section.outerHTML)
    .join("");

  printableWindow.document.open();

  printableWindow.document.write(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${title}</title>

      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"
      >

      <style>
        body {
          font-family: Arial, sans-serif;
          color: #222;
          max-width: 850px;
          margin: 35px auto;
          padding: 20px;
          line-height: 1.7;
        }

        h1 {
          color: #2563eb;
          border-bottom: 2px solid #2563eb;
          padding-bottom: 12px;
        }

        h2, h3 {
          color: #0891b2;
          margin-top: 22px;
        }

        .solved-question {
          margin-bottom: 30px;
          padding-bottom: 20px;
          border-bottom: 1px solid #ddd;
          break-inside: avoid-page;
        }

        .katex-display {
          overflow-x: auto;
          overflow-y: hidden;
          padding: 12px 0;
        }

        @page {
          size: A4;
          margin: 15mm;
        }

        @media print {
          body {
            margin: 0;
            padding: 0;
          }

          .solved-question {
            break-inside: auto;
          }

          h2, h3 {
            break-after: avoid;
          }
        }
      </style>
    </head>

    <body>
      <h1>${title}</h1>
      <p>Generated with StudyMate AI</p>

      ${formattedAnswers}
    </body>
    </html>
  `);

  printableWindow.document.close();

  // Wait for the document and fonts to load.
  printableWindow.onload = async () => {
    try {
      await printableWindow.document.fonts.ready;
    } catch {
      // Continue if font readiness is unavailable.
    }

    printableWindow.focus();
    printableWindow.print();
  };
}


// ============================================
// CONNECT DOWNLOAD BUTTON
// ============================================

$("downloadSolvedPdf").addEventListener(
  "click",
  downloadSolvedAnswers
);



// ============================================
// STUDYMATE AI - QUESTION REVIEW SYSTEM
// ============================================

let reviewedQuestions = [];
let questionsConfirmed = false;

function createReviewRow(question) {
  const row = document.createElement("div");
  row.className = "question-review-row";

  const numberLabel = document.createElement("label");
  numberLabel.textContent = "Question Number";

  const numberInput = document.createElement("input");
  numberInput.type = "number";
  numberInput.min = "1";
  numberInput.max = "999";
  numberInput.value = question.number;
  numberInput.className = "review-question-number";

  const textLabel = document.createElement("label");
  textLabel.textContent = "Question Text";

  const textInput = document.createElement("textarea");
  textInput.rows = 5;
  textInput.value = question.text;
  textInput.className = "review-question-text";

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "btn btn-outline";
  removeButton.textContent = "Remove";

  removeButton.addEventListener("click", () => {
    row.remove();
    questionsConfirmed = false;
  });

  row.append(
    numberLabel,
    numberInput,
    textLabel,
    textInput,
    removeButton
  );

  return row;
}


// ============================================
// OPEN QUESTION REVIEW
// ============================================

$("reviewQuestions").addEventListener("click", () => {
  if (pdfProcessing || questionPaperSolving) {
    $("pdfAIStatus").textContent =
      "Please wait for processing to finish.";
    return;
  }

  let questions;

  try {
    questions = extractQuestionSections();
  } catch (error) {
    $("pdfAIStatus").textContent = error.message;
    return;
  }

  const list = $("questionReviewList");
  list.replaceChildren();

  questions.forEach(question => {
    list.appendChild(createReviewRow(question));
  });

  reviewedQuestions = [];
  questionsConfirmed = false;

  $("questionReviewArea").hidden = false;

  $("pdfAIStatus").textContent =
    questions.length +
    " possible questions detected. Review them before solving.";
});


// ============================================
// ADD MISSING QUESTION
// ============================================

$("addMissingQuestion").addEventListener("click", () => {
  $("questionReviewList").appendChild(
    createReviewRow({
      number: "",
      text: ""
    })
  );

  questionsConfirmed = false;
});


// ============================================
// CONFIRM REVIEWED QUESTIONS
// ============================================

$("confirmReviewedQuestions").addEventListener("click", () => {
  const rows = document.querySelectorAll(
    "#questionReviewList .question-review-row"
  );

  const confirmed = [];
  const seen = new Set();

  for (const row of rows) {
    const number = Number(
      row.querySelector(".review-question-number").value
    );

    const text = row.querySelector(
      ".review-question-text"
    ).value.trim();

    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > 999
    ) {
      alert("Please enter valid question numbers.");
      return;
    }

    if (!text) {
      alert("Question " + number + " has no text.");
      return;
    }

    if (seen.has(number)) {
      alert("Duplicate question number: " + number);
      return;
    }

    seen.add(number);

    confirmed.push({
      number,
      text
    });
  }

  if (!confirmed.length) {
    alert("Please add at least one question.");
    return;
  }

  reviewedQuestions = confirmed.sort(
    (a, b) => a.number - b.number
  );

  questionsConfirmed = true;

  $("pdfAIStatus").textContent =
    reviewedQuestions.length +
    " questions confirmed and ready to solve.";

  alert("Questions confirmed successfully!");
});



