// CBT prototype: questions and answers are stored locally as JSON.
const STORAGE_KEY = "cbt-question-bank-v1";
const ANSWERS_KEY = "cbt-current-answers-v1";
const EXAM_DURATION_SECONDS = 30 * 60;

// Sample data is used only when no question bank has been saved yet.
const SAMPLE_QUESTIONS = [
  { id: 1, question: "What is the SI unit of force?", options: ["Joule", "Newton", "Watt", "Pascal"], answer: 1 },
  { id: 2, question: "Which process do green plants use to make food?", options: ["Respiration", "Photosynthesis", "Fermentation", "Digestion"], answer: 1 },
  { id: 3, question: "What is the value of 7 × 8?", options: ["48", "54", "56", "64"], answer: 2 },
  { id: 4, question: "Which of these is a programming language?", options: ["HTML", "CSS", "JavaScript", "HTTP"], answer: 2 },
  { id: 5, question: "At standard atmospheric pressure, water boils at approximately:", options: ["50°C", "75°C", "100°C", "150°C"], answer: 2 }
];

const exam = {
  questions: [],
  answers: {},
  currentQuestion: 0,
  timeRemaining: EXAM_DURATION_SECONDS,
  started: false,
  ended: false,
  timerId: null,
  listenersActive: false,
  terminationReason: ""
};

const $ = (selector) => document.querySelector(selector);
const welcomeSection = $("#welcome");
const examSection = $("#exam");
const resultsSection = $("#results");
const instructionsModal = $("#instructionsModal");
const terminationModal = $("#terminationModal");

function initializePage() {
  exam.questions = loadQuestions();
  $("#openInstructions").addEventListener("click", () => showModal(instructionsModal));
  $("#cancelStart").addEventListener("click", () => hideModal(instructionsModal));
  $("#startButton").addEventListener("click", startExam);
  $("#previousButton").addEventListener("click", () => changeQuestion(-1));
  $("#nextButton").addEventListener("click", () => changeQuestion(1));
  $("#submitButton").addEventListener("click", () => endExam("Submitted by user"));
  $("#showResultsButton").addEventListener("click", showResults);
  $("#restartButton").addEventListener("click", resetToWelcome);
  $("#options").addEventListener("click", handleOptionClick);
  renderWelcome();
}

function loadQuestions() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_QUESTIONS));
      return SAMPLE_QUESTIONS;
    }
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Question bank must be a non-empty array.");
    parsed.forEach((item, index) => {
      if (!item.question || !Array.isArray(item.options) || item.options.length < 2 ||
          !Number.isInteger(item.answer) || item.answer < 0 || item.answer >= item.options.length) {
        throw new Error(`Question ${index + 1} has an invalid structure.`);
      }
    });
    return parsed;
  } catch (error) {
    console.error("Could not load question bank:", error);
    $("#headerStatus").textContent = "Question data error";
    return SAMPLE_QUESTIONS;
  }
}

function renderWelcome() {
  welcomeSection.classList.remove("hidden");
  examSection.classList.add("hidden");
  resultsSection.classList.add("hidden");
  $("#headerStatus").textContent = "Not started";
}

function showModal(modal) { modal.classList.remove("hidden"); }
function hideModal(modal) { modal.classList.add("hidden"); }

async function startExam() {
  $("#startError").textContent = "";
  if (!document.documentElement.requestFullscreen) {
    $("#startError").textContent = "Fullscreen is not supported by this browser.";
    return;
  }

  try {
    await document.documentElement.requestFullscreen();
    if (!document.fullscreenElement) throw new Error("Fullscreen was not activated.");

    hideModal(instructionsModal);
    welcomeSection.classList.add("hidden");
    examSection.classList.remove("hidden");

    initializeExam();
  } catch (error) {
    console.error("Fullscreen request failed:", error);
    $("#startError").textContent = "Fullscreen could not be activated. Please try again and allow fullscreen.";
  }
}

function initializeExam() {
  exam.answers = {};
  exam.currentQuestion = 0;
  exam.timeRemaining = EXAM_DURATION_SECONDS;
  exam.started = true;
  exam.ended = false;
  exam.terminationReason = "";
  localStorage.setItem(ANSWERS_KEY, JSON.stringify(exam.answers));

  renderQuestion();
  updateTimerDisplay();
  activateExamListeners();
  exam.timerId = window.setInterval(() => {
    if (!exam.started || exam.ended) return;
    exam.timeRemaining -= 1;
    updateTimerDisplay();
    if (exam.timeRemaining <= 0) endExam("Time expired");
  }, 1000);

  $("#headerStatus").textContent = "In progress";
}

function activateExamListeners() {
  if (exam.listenersActive) return;
  document.addEventListener("fullscreenchange", handleFullscreenChange);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("blur", handleWindowBlur);
  exam.listenersActive = true;
}

function deactivateExamListeners() {
  if (!exam.listenersActive) return;
  document.removeEventListener("fullscreenchange", handleFullscreenChange);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  window.removeEventListener("blur", handleWindowBlur);
  exam.listenersActive = false;
}

function handleFullscreenChange() {
  if (exam.started && !exam.ended && !document.fullscreenElement) {
    endExam("Fullscreen mode was exited");
  }
}

function handleVisibilityChange() {
  if (exam.started && !exam.ended && document.visibilityState === "hidden") {
    endExam("The exam tab or page became hidden");
  }
}

function handleWindowBlur() {
  if (exam.started && !exam.ended) {
    endExam("The exam window lost focus");
  }
}

function checkExamStatus() {
  if (!exam.started || exam.ended) return false;
  if (!document.fullscreenElement) {
    endExam("Fullscreen mode is no longer active");
    return false;
  }
  if (document.visibilityState !== "visible") {
    endExam("The exam page is no longer visible");
    return false;
  }
  return true;
}

function handleOptionClick(event) {
  const option = event.target.closest("[data-option-index]");
  if (!option || !checkExamStatus()) return;
  const selectedIndex = Number(option.dataset.optionIndex);
  exam.answers[exam.questions[exam.currentQuestion].id] = selectedIndex;
  localStorage.setItem(ANSWERS_KEY, JSON.stringify(exam.answers));
  renderQuestion();
}

function changeQuestion(direction) {
  if (!checkExamStatus()) return;
  const nextIndex = exam.currentQuestion + direction;
  if (nextIndex < 0 || nextIndex >= exam.questions.length) return;
  exam.currentQuestion = nextIndex;
  renderQuestion();
}

function renderQuestion() {
  const question = exam.questions[exam.currentQuestion];
  const selected = exam.answers[question.id];
  $("#subjectTitle").textContent = "General Questions";
  $("#questionText").textContent = question.question;
  $("#questionCounter").textContent = `Question ${exam.currentQuestion + 1} of ${exam.questions.length}`;
  $("#answeredCounter").textContent = `${Object.keys(exam.answers).length} answered`;
  $("#progressBar").style.width = `${(Object.keys(exam.answers).length / exam.questions.length) * 100}%`;

  $("#options").innerHTML = "";
  question.options.forEach((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `option${selected === index ? " selected" : ""}`;
    button.dataset.optionIndex = String(index);
    button.setAttribute("aria-pressed", String(selected === index));

    const letter = document.createElement("span");
    letter.className = "option-letter";
    letter.textContent = String.fromCharCode(65 + index);
    const text = document.createElement("span");
    text.textContent = label;
    button.append(letter, text);
    $("#options").append(button);
  });

  $("#previousButton").disabled = exam.currentQuestion === 0;
  $("#nextButton").textContent = exam.currentQuestion === exam.questions.length - 1 ? "Last question" : "Next";
  $("#nextButton").disabled = exam.currentQuestion === exam.questions.length - 1;
}

function updateTimerDisplay() {
  const minutes = Math.floor(exam.timeRemaining / 60);
  const seconds = exam.timeRemaining % 60;
  $("#timer").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function endExam(reason) {
  if (!exam.started || exam.ended) return;
  exam.ended = true;
  exam.started = false;
  exam.terminationReason = reason;
  window.clearInterval(exam.timerId);
  deactivateExamListeners();
  localStorage.setItem(ANSWERS_KEY, JSON.stringify(exam.answers));
  $("#terminationReason").textContent = reason;
  $("#headerStatus").textContent = "Ended";
  showModal(terminationModal);
}

function calculateScore() {
  return exam.questions.reduce((score, question) => {
    return score + (exam.answers[question.id] === question.answer ? 1 : 0);
  }, 0);
}

function showResults() {
  hideModal(terminationModal);
  examSection.classList.add("hidden");
  welcomeSection.classList.add("hidden");
  resultsSection.classList.remove("hidden");

  const score = calculateScore();
  $("#resultTitle").textContent = "Your result";
  $("#resultMessage").textContent = `${exam.terminationReason}. You answered ${Object.keys(exam.answers).length} of ${exam.questions.length} questions.`;
  $("#score").textContent = `${score} / ${exam.questions.length}`;
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch((error) => console.warn("Could not exit fullscreen:", error));
  }
}

function resetToWelcome() {
  hideModal(terminationModal);
  hideModal(instructionsModal);
  exam.answers = {};
  exam.currentQuestion = 0;
  exam.timeRemaining = EXAM_DURATION_SECONDS;
  exam.started = false;
  exam.ended = false;
  exam.terminationReason = "";
  localStorage.removeItem(ANSWERS_KEY);
  renderWelcome();
}

document.addEventListener("DOMContentLoaded", initializePage);
