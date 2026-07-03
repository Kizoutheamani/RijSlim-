//  Hoeveel vragen per oefenronde
const ROUND_LENGTH = {
  "Verkeersregels": 10,
  "Verkeersborden": 10,
  "Mini-examen": 12
};

//  Haalt vragen op uit Node.js endpoint
async function fetchQuestions(categorie) {
  let endpoint;
  if (categorie === "Verkeersborden") {
    endpoint = "/theorievragen/borden";
  } else if (categorie === "Verkeersregels") {
    endpoint = "/theorievragen/regels";
  } else {
    endpoint = "/theorievragen"; // default mini-examen
  }

  const response = await fetch(endpoint);
  if (!response.ok) throw new Error("Vragen konden niet worden opgehaald");
  return await response.json();
}

//  Shuffle helpers
function shuffleArray(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function shuffleAnswers(question) {
  const order = shuffleArray([0, 1, 2]);
  return {
    question: question.question,
    answers: order.map((i) => question.answers[i]),
    correct: order.indexOf(question.correct),
    image: question.image
  };
}

//  Quiz builder
async function buildQuizRound(category) {
  const pool = await fetchQuestions(category);
  const amount = Math.min(ROUND_LENGTH[category] || 10, pool.length);
  const selected = shuffleArray(pool).slice(0, amount);
  return selected.map(shuffleAnswers);
}

//  Quiz UI elements
const modal = document.getElementById("quizModal");
const closeModal = document.getElementById("closeModal");
const questionText = document.getElementById("questionText");
const questionImage = document.getElementById("questionImage");
const answersContainer = document.getElementById("answers");
const feedback = document.getElementById("feedback");
const nextButton = document.getElementById("nextButton");
const quizCategory = document.getElementById("quizCategory");
const questionCounter = document.getElementById("questionCounter");
const quizProgress = document.getElementById("quizProgress");

let activeQuiz = [];
let selectedCategory = "";
let currentQuestion = 0;
let score = 0;
let answered = false;

//  Quiz start buttons
document.querySelectorAll(".start-quiz").forEach((button) => {
  button.addEventListener("click", async () => {
    selectedCategory = button.dataset.category;
    activeQuiz = await buildQuizRound(selectedCategory);
    currentQuestion = 0;
    score = 0;
    modal.classList.add("active");
    loadQuestion();
  });
});

closeModal.addEventListener("click", closeQuiz);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeQuiz();
});

function closeQuiz() {
  modal.classList.remove("active");
}

function loadQuestion() {
  const current = activeQuiz[currentQuestion];
  answered = false;
  feedback.textContent = "";
  nextButton.classList.remove("show");

  quizCategory.textContent = selectedCategory;
  questionCounter.textContent = `Vraag ${currentQuestion + 1} van ${activeQuiz.length}`;
  quizProgress.style.width = `${((currentQuestion + 1) / activeQuiz.length) * 100}%`;

  questionText.textContent = current.question;

  if (current.image) {
    questionImage.src = current.image;
    questionImage.alt = current.question;
    questionImage.classList.add("show");
  } else {
    questionImage.classList.remove("show");
    questionImage.src = "";
  }

  answersContainer.innerHTML = "";
  current.answers.forEach((answer, index) => {
    const answerButton = document.createElement("button");
    answerButton.className = "answer";
    answerButton.textContent = answer;
    answerButton.addEventListener("click", () => checkAnswer(index, answerButton));
    answersContainer.appendChild(answerButton);
  });
}

function checkAnswer(selectedIndex, selectedButton) {
  if (answered) return;
  answered = true;

  const current = activeQuiz[currentQuestion];
  const allAnswers = document.querySelectorAll(".answer");

  allAnswers.forEach((button, index) => {
    button.disabled = true;
    if (index === current.correct) button.classList.add("correct");
  });

  if (selectedIndex === current.correct) {
    score++;
    feedback.textContent = "Goed gedaan!";
  } else {
    selectedButton.classList.add("wrong");
    feedback.textContent = "Bijna! Bekijk het juiste antwoord hierboven.";
  }

  nextButton.classList.add("show");
  nextButton.textContent = currentQuestion === activeQuiz.length - 1
    ? "Bekijk resultaat"
    : "Volgende vraag →";
}

nextButton.addEventListener("click", () => {
  if (currentQuestion < activeQuiz.length - 1) {
    currentQuestion++;
    loadQuestion();
  } else {
    showResult();
  }
});

function showResult() {
  const total = activeQuiz.length;
  const percentage = Math.round((score / total) * 100);

  questionCounter.textContent = "Oefening afgerond";
  quizProgress.style.width = "100%";
  questionText.textContent = `Jouw score: ${score} van ${total} (${percentage}%)`;
  questionImage.classList.remove("show");
  questionImage.src = "";

  answersContainer.innerHTML = `
    <div style="padding: 20px; background: #edf4ff; border-radius: 14px; color: #3f4d66; line-height: 1.6;">
      ${percentage >= 70
        ? "🎉 Heel goed! Je bent goed op weg naar je theorie-examen."
        : "💪 Blijf oefenen. Elke vraag helpt je verder."
      }
    </div>
  `;

  feedback.textContent = "";
  nextButton.textContent = "Opnieuw oefenen";
  nextButton.classList.add("show");

  saveResult(total, percentage);

  nextButton.onclick = async () => {
    activeQuiz = await buildQuizRound(selectedCategory);
    currentQuestion = 0;
    score = 0;
    nextButton.onclick = null;
    loadQuestion();
  };
}

//  Registration & Login
document.addEventListener("DOMContentLoaded", () => {
  const registerForm = document.getElementById("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const naam = document.getElementById("name").value;
      const email = document.getElementById("email").value;
      const wachtwoord = document.getElementById("password").value;

      try {
        const response = await fetch("/registreren", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ naam, email, wachtwoord })
        });
        const result = await response.text();
        alert(result);
      } catch (err) {
        console.error("Registration failed:", err);
        alert("Er ging iets mis bij het registreren.");
      }
    });
  }

  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("loginEmail").value;
      const wachtwoord = document.getElementById("loginPassword").value;

      try {
        const response = await fetch("/inloggen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, wachtwoord })
        });
        const result = await response.json();
        if (response.ok) {
          localStorage.setItem("token", result.token);
          alert("Welkom! Je bent ingelogd.");
        } else {
          alert(result);
        }
      } catch (err) {
        console.error("Login failed:", err);
        alert("Er ging iets mis bij het inloggen.");
      }
    });
  }
});

//  Save quiz results
async function saveResult(total, percentage) {
  const token = localStorage.getItem("token");
  if (!token) {
    console.warn("Geen token gevonden. Student moet inloggen.");
    return;
  }

  try {
    const response = await fetch("/results", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": token
      },
      body: JSON.stringify({
        category: selectedCategory,
        score: score,
        total: total,
        percentage: percentage
      })
    });
    const result = await response.text();
    console.log("Resultaat opgeslagen:", result);
  } catch (err) {
    console.error("Kon resultaat niet opslaan:", err);
  }
}