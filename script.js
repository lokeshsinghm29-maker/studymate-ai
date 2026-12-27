// ============================================
// STUDYMATE AI - FRONTEND JAVASCRIPT
// Version 3.0
// ============================================

// Public Cloudflare Worker endpoint.
// Never put Gemini API keys or n8n secrets here.

const API_URL =
  "https://studymate-ai-gemini.lokeshlsm54.workers.dev/";

const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "studymate_profile_v1";

let profile = {};
let tutorBusy = false;
let assignmentBusy = false;
let selectedPdfUrl = null;
let activeQuiz = [];

// ============================================
// INITIALIZATION
// ============================================

$("year").textContent = new Date().getFullYear();

try {
  profile = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
} catch {
  profile = {};
}

loadProfile();
updateDashboard();

// ============================================
// MOBILE NAVIGATION
// ============================================

$("menuToggle").addEventListener("click", () => {
  const nav = $("mainNav");
  const open = nav.classList.toggle("open");

  $("menuToggle").setAttribute("aria-expanded", String(open));
});

document.querySelectorAll("#mainNav a").forEach(link => {
  link.addEventListener("click", () => {
    $("mainNav").classList.remove("open");
    $("menuToggle").setAttribute("aria-expanded", "false");
  });
});

// ============================================
// WORKSPACE NAVIGATION
// ============================================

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

  $("workspace").scrollIntoView({ behavior: "smooth" });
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

// ============================================
// STUDENT ONBOARDING
// ============================================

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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));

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
  $("preferredLanguage").value = profile.language || "English";
  $("explanationLevel").value = profile.level || "Beginner";
  $("tutorLanguage").value = profile.language || "English";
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

// ============================================
// SAFE MARKDOWN FORMATTING
// ============================================

// Escape untrusted HTML before applying
// a limited set of Markdown formatting rules.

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

  // Inline code
  safe = safe.replace(
    /`([^`]+)`/g,
    "<code>$1</code>"
  );

  // Bold text
  safe = safe.replace(
    /\*\*(.+?)\*\*/g,
    "<strong>$1</strong>"
  );

  // Italic text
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

    // Fenced code blocks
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

    // Blank lines
    if (!trimmed) {
      flushParagraph();
      closeList();
      continue;
    }

    // Markdown headings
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

    // Horizontal separators
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      flushParagraph();
      closeList();
      html += "<hr>";
      continue;
    }

    // Lists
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
// CHAT MESSAGE DISPLAY
// ============================================

function addChatMessage(sender, text) {
  const box = $("chatMessages");

  const empty = box.querySelector(".empty-state");

  if (empty) empty.remove();

  const message = document.createElement("div");

  message.className = "chat-message " + sender;

  if (sender === "ai") {
    message.classList.add("ai-answer");

    // Only formatter-generated markup is inserted.
    // Raw AI HTML is escaped first.
    message.innerHTML = formatAIAnswer(text);
  } else {
    message.textContent = text;
  }

  box.appendChild(message);
  box.scrollTop = box.scrollHeight;
}

// ============================================
// SHARED AI API CONNECTION
// ============================================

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

    if (
      typeof data.answer !== "string" ||
      !data.answer.trim()
    ) {
      throw new Error(
        "AI returned an empty response."
      );
    }

    return data.answer;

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

// ============================================
// AI PERSONAL TUTOR
// ============================================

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
    const answer = await requestAI({
      mode: "tutor",
      question,
      subject: $("tutorSubject").value.trim(),
      language: $("tutorLanguage").value,
      level: profile.level || "Beginner"
    });

    addChatMessage("ai", answer);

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

// ============================================
// ASSIGNMENT ASSISTANT
// ============================================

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
      .querySelector("button[type=submit]");

    assignmentBusy = true;
    button.disabled = true;

    result.textContent = "";
    result.classList.remove("ai-answer");

    status.textContent =
      "Generating assignment guidance...";

    try {
      const answer = await requestAI({
        mode: "assignment",
        question,
        subject,
        assignmentType,
        level,
        language: profile.language || "English"
      });

      result.classList.add("ai-answer");

      result.innerHTML = formatAIAnswer(answer);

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

// ============================================
// COPY ASSIGNMENT GUIDANCE
// ============================================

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

// ============================================
// SAMPLE EXAM QUESTION BANK
// ============================================

const questionBank = {
  Python: [
    {
      question: "Which keyword defines a function in Python?",
      options: ["function", "def", "func", "define"],
      answer: 1,
      explanation: "Python uses the def keyword."
    },
    {
      question: "Which data type stores True or False?",
      options: ["str", "int", "bool", "list"],
      answer: 2,
      explanation: "Boolean values use the bool type."
    },
    {
      question: "Which symbol begins a Python comment?",
      options: ["//", "#", "/*", "--"],
      answer: 1,
      explanation: "Python comments begin with #."
    },
    {
      question: "What does len('AI') return?",
      options: ["1", "2", "3", "Error"],
      answer: 1,
      explanation: "The string contains two characters."
    },
    {
      question: "Which structure stores key-value pairs?",
      options: ["List", "Tuple", "Dictionary", "Set"],
      answer: 2,
      explanation: "Dictionaries store key-value pairs."
    }
  ],

  General: [
    {
      question: "What is active recall?",
      options: [
        "Rereading notes",
        "Retrieving information from memory",
        "Highlighting text",
        "Copying notes"
      ],
      answer: 1,
      explanation:
        "Active recall involves retrieving information."
    },
    {
      question: "What is spaced repetition?",
      options: [
        "One long session",
        "Reviewing at increasing intervals",
        "Never reviewing",
        "Only reading summaries"
      ],
      answer: 1,
      explanation:
        "Spaced repetition schedules reviews over time."
    },
    {
      question: "What is the first step in an assignment?",
      options: [
        "Ignore instructions",
        "Understand the question",
        "Copy an answer",
        "Skip planning"
      ],
      answer: 1,
      explanation:
        "Understanding the question helps planning."
    },
    {
      question: "How can you test your understanding?",
      options: [
        "Explain in your own words",
        "Only reread notes",
        "Avoid questions",
        "Memorize without context"
      ],
      answer: 0,
      explanation:
        "Explaining concepts reveals knowledge gaps."
    },
    {
      question: "What should you do after a wrong answer?",
      options: [
        "Ignore it",
        "Review the explanation",
        "Stop studying",
        "Delete the question"
      ],
      answer: 1,
      explanation:
        "Reviewing mistakes improves understanding."
    }
  ]
};

// ============================================
// START QUIZ
// ============================================

$("quizSetup").addEventListener("submit", event => {
  event.preventDefault();

  const subject = $("quizSubject").value;
  const count = Number($("quizCount").value);

  activeQuiz = (questionBank[subject] || [])
    .slice(0, count);

  const area = $("quizArea");

  area.replaceChildren();
  area.hidden = false;

  $("quizResult").hidden = true;

  const form = document.createElement("form");

  activeQuiz.forEach((item, index) => {
    const fieldset = document.createElement("fieldset");

    fieldset.className = "quiz-question";

    const legend = document.createElement("legend");

    legend.textContent =
      (index + 1) + ". " + item.question;

    fieldset.appendChild(legend);

    item.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");

      label.className = "quiz-option";

      const radio = document.createElement("input");

      radio.type = "radio";
      radio.name = "question" + index;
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

  form.addEventListener("submit", submitQuiz);

  area.appendChild(form);
});

// ============================================
// QUIZ SCORING
// ============================================

function submitQuiz(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const data = new FormData(form);

  let score = 0;

  const result = $("quizResult");

  result.replaceChildren();

  activeQuiz.forEach((item, index) => {
    const selected = Number(
      data.get("question" + index)
    );

    const correct = selected === item.answer;

    if (correct) score++;

    const paragraph = document.createElement("p");

    paragraph.textContent =
      (index + 1) + ". " +
      (correct ? "✅ Correct. " : "❌ Incorrect. ") +
      item.explanation;

    result.appendChild(paragraph);
  });

  const heading = document.createElement("h3");

  heading.textContent =
    "Your Score: " + score + " / " + activeQuiz.length;

  result.prepend(heading);

  result.hidden = false;

  form.querySelectorAll("input, button").forEach(element => {
    element.disabled = true;
  });

  result.scrollIntoView({ behavior: "smooth" });
}

// ============================================
// PDF VALIDATION AND PREVIEW
// ============================================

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

  $("uploadStatus").textContent = "No file selected.";
});