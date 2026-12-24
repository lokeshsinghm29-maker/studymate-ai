// ============================================
// STUDYMATE AI - FRONTEND JAVASCRIPT
// ============================================

// Later, replace this with your PUBLIC secure API endpoint.
// Do not use a private n8n webhook or secret API key here.

const API_URL =
  "https://studymate-ai-api.lokeshlsm54.workers.dev/";

const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "studymate_profile_v1";

let profile = {};
let currentPage = "dashboard";
let tutorBusy = false;
let selectedPdf = null;
let selectedPdfUrl = null;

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

  currentPage = page;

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

  if (!profile.name || !profile.degree ||
      !profile.year || !profile.semester) {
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
      "Preferences could not be saved in this browser.";
  }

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

  $("dashDegree").textContent = profile.degree || "Not selected";
  $("dashSemester").textContent = profile.semester || "Not selected";
  $("dashLanguage").textContent = profile.language || "English";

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
    const p = document.createElement("p");
    const strong = document.createElement("strong");

    strong.textContent = label + ": ";
    p.append(strong, document.createTextNode(value || "Not selected"));
    details.appendChild(p);
  });
}

$("clearProfile").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  profile = {};
  $("onboardingForm").reset();
  loadProfile();
  updateDashboard();
  alert("Saved academic preferences have been deleted.");
});

// ============================================
// SAFE CHAT MESSAGE DISPLAY
// ============================================

function addChatMessage(sender, text) {
  const box = $("chatMessages");

  const empty = box.querySelector(".empty-state");
  if (empty) empty.remove();

  const message = document.createElement("div");
  message.className = "chat-message " + sender;

  // Safe: AI responses are displayed as text, not HTML.
  message.textContent = text;

  box.appendChild(message);
  box.scrollTop = box.scrollHeight;
}

// ============================================
// SECURE API REQUEST HELPER
// ============================================

async function requestAI(payload) {
  if (!API_URL) {
    throw new Error("DEMO_MODE");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("Server error: " + response.status);
    }

    const data = await response.json();

    if (typeof data.answer !== "string" || !data.answer.trim()) {
      throw new Error("Invalid response");
    }

    return data.answer;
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

  if (!API_URL) {
    addChatMessage(
      "ai",
      "Demo mode: Your question was received. " +
      "Real explanations will be available after we connect the AI backend."
    );
    return;
  }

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
    $("tutorStatus").textContent = "Response received";
  } catch (error) {
    console.error(error);
    addChatMessage("ai", "Unable to get an AI response. Please try again.");
    $("tutorStatus").textContent = "Connection error";
  } finally {
    tutorBusy = false;
    $("tutorSend").disabled = false;
  }
});

// ============================================
// ASSIGNMENT ASSISTANT
// ============================================

$("assignmentForm").addEventListener("submit", async event => {
  event.preventDefault();

  const question = $("assignmentQuestion").value.trim();
  if (!question) return;

  const result = $("assignmentResult");
  const status = $("assignmentStatus");
  const button = $("assignmentForm").querySelector("button[type=submit]");

  if (!API_URL) {
    result.textContent =
      "DEMO GUIDANCE\n\n" +
      "1. Read the assignment question carefully.\n" +
      "2. Identify the main topic and instructions.\n" +
      "3. List the concepts you need to understand.\n" +
      "4. Create an outline for your own answer.\n" +
      "5. Add examples and check your work.\n\n" +
      "This is general sample guidance, not an AI-generated answer.";
    status.textContent = "Demo guidance displayed";
    return;
  }

  button.disabled = true;
  status.textContent = "Generating guidance...";

  try {
    result.textContent = await requestAI({
      mode: "assignment",
      question,
      subject: $("assignmentSubject").value.trim(),
      assignmentType: $("assignmentType").value,
      level: $("assignmentLevel").value,
      language: profile.language || "English"
    });

    status.textContent = "Guidance received";
  } catch (error) {
    console.error(error);
    result.textContent = "Could not generate guidance. Please try again.";
    status.textContent = "Connection error";
  } finally {
    button.disabled = false;
  }
});

$("copyAssignment").addEventListener("click", async () => {
  const text = $("assignmentResult").textContent;

  try {
    await navigator.clipboard.writeText(text);
    $("assignmentStatus").textContent = "Copied successfully!";
  } catch {
    $("assignmentStatus").textContent =
      "Copy unavailable. Select the text and copy manually.";
  }
});

// ============================================
// SAMPLE EXAM QUESTION BANK
// ============================================

const questionBank = {
  Python: [
    {
      question: "Which keyword defines a function in Python?",
      options: ["function", "def", "func", "define"],
      answer: 1,
      explanation: "Python uses the def keyword to define functions."
    },
    {
      question: "Which data type stores True or False?",
      options: ["str", "int", "bool", "list"],
      answer: 2,
      explanation: "The bool type represents Boolean values."
    },
    {
      question: "Which symbol starts a comment in Python?",
      options: ["//", "#", "/*", "--"],
      answer: 1,
      explanation: "Python single-line comments begin with #."
    },
    {
      question: "What is the output of len('AI')?",
      options: ["1", "2", "3", "Error"],
      answer: 1,
      explanation: "The string AI contains two characters."
    },
    {
      question: "Which structure stores key-value pairs?",
      options: ["List", "Tuple", "Dictionary", "Set"],
      answer: 2,
      explanation: "A dictionary maps keys to values."
    }
  ],

  General: [
    {
      question: "What is active recall?",
      options: [
        "Rereading notes",
        "Retrieving information from memory",
        "Highlighting every sentence",
        "Copying a textbook"
      ],
      answer: 1,
      explanation: "Active recall involves trying to retrieve learned information."
    },
    {
      question: "What does spaced repetition involve?",
      options: [
        "One long session",
        "Reviewing at increasing intervals",
        "Never reviewing",
        "Only reading summaries"
      ],
      answer: 1,
      explanation: "Spaced repetition schedules reviews over time."
    },
    {
      question: "Which is a useful first step for an assignment?",
      options: [
        "Ignore instructions",
        "Understand the question",
        "Copy an answer",
        "Skip planning"
      ],
      answer: 1,
      explanation: "Understanding the question helps you plan relevant work."
    },
    {
      question: "What is a good way to test understanding?",
      options: [
        "Explain it in your own words",
        "Only reread it",
        "Avoid questions",
        "Memorize without context"
      ],
      answer: 0,
      explanation: "Explaining concepts can reveal gaps in understanding."
    },
    {
      question: "What should you do after a wrong practice answer?",
      options: [
        "Ignore it",
        "Review the explanation",
        "Stop studying",
        "Delete the question"
      ],
      answer: 1,
      explanation: "Reviewing errors helps improve understanding."
    }
  ]
};

let activeQuiz = [];

// ============================================
// START QUIZ
// ============================================

$("quizSetup").addEventListener("submit", event => {
  event.preventDefault();

  const subject = $("quizSubject").value;
  const count = Number($("quizCount").value);

  activeQuiz = questionBank[subject].slice(0, count);

  const area = $("quizArea");
  area.replaceChildren();
  area.hidden = false;
  $("quizResult").hidden = true;

  const form = document.createElement("form");

  activeQuiz.forEach((item, index) => {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "quiz-question";

    const legend = document.createElement("legend");
    legend.textContent = (index + 1) + ". " + item.question;
    fieldset.appendChild(legend);

    item.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "quiz-option";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "question" + index;
      radio.value = String(optionIndex);
      radio.required = true;

      label.append(radio, document.createTextNode(option));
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
    const selected = Number(data.get("question" + index));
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
// PDF FILE VALIDATION
// ============================================

$("pdfInput").addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  const maxSize = 10 * 1024 * 1024;

  const isPdf =
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf");

  if (!isPdf) {
    $("uploadStatus").textContent = "Please select a PDF file.";
    event.target.value = "";
    return;
  }

  if (file.size > maxSize) {
    $("uploadStatus").textContent = "File exceeds the 10 MB limit.";
    event.target.value = "";
    return;
  }

  if (selectedPdfUrl) {
    URL.revokeObjectURL(selectedPdfUrl);
  }

  selectedPdf = file;
  selectedPdfUrl = URL.createObjectURL(file);

  $("fileName").textContent = file.name;
  $("fileSize").textContent =
    (file.size / (1024 * 1024)).toFixed(2) + " MB";

  $("fileDetails").hidden = false;
  $("uploadStatus").textContent = "PDF selected locally.";

  // No file is uploaded to a server in this version.
});

$("previewPdf").addEventListener("click", () => {
  if (!selectedPdfUrl) return;

  window.open(selectedPdfUrl, "_blank", "noopener,noreferrer");
});

$("deletePdf").addEventListener("click", () => {
  if (selectedPdfUrl) URL.revokeObjectURL(selectedPdfUrl);

  selectedPdfUrl = null;
  selectedPdf = null;

  $("pdfInput").value = "";
  $("fileDetails").hidden = true;
  $("uploadStatus").textContent = "No file selected.";
});