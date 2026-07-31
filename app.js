/**
 * PROBABILITY DISTRIBUTION SELF-EVALUATION SYSTEM
 * Core Application Script
 */

// Configuration
const DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwMKHkZPSxal4K6OfvnkIWU8xScNBLoyKutet15gqVLwaI0rCeNiL3_VlOyCGDxPwwzuA/exec"; // Placeholder, can be set in dashboard
const FACULTY_PASSCODE = "facultyCS2026";

// Application State
let state = {
    studentName: "",
    regNo: "",
    mode: "practice", // 'practice' or 'assessment'
    questions: [],    // 10 active questions
    answers: [],      // Student answers for each of the 10 questions
    currentQuestionIndex: 0,
    timeRemaining: 60 * 60, // 60 minutes in seconds
    timerInterval: null,
    questionTimerInterval: null,
    timeSpentOnCurrent: 0,
    isSubmitted: false,
    appsScriptUrl: localStorage.getItem("apps_script_url") || DEFAULT_APPS_SCRIPT_URL,
    spreadsheetUrl: localStorage.getItem("spreadsheet_url") || ""
};

// All available questions database (loaded from questions.json)
let questionBank = [];

// ==========================================================================
// MATHEMATICAL ENGINE (Probability Calculations)
// ==========================================================================

// Factorial function
function factorial(n) {
    if (n < 0) return 0;
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
}

// Combination function nCr
function combination(n, r) {
    if (r < 0 || r > n) return 0;
    return factorial(n) / (factorial(r) * factorial(n - r));
}

// Binomial Distribution Formulas
function binomialPMF(n, p, x) {
    if (x < 0 || x > n) return 0;
    return combination(n, x) * Math.pow(p, x) * Math.pow(1 - p, n - x);
}

function binomialCDF(n, p, x) {
    if (x < 0) return 0;
    if (x >= n) return 1;
    let sum = 0;
    for (let k = 0; k <= x; k++) {
        sum += binomialPMF(n, p, k);
    }
    return sum;
}

function calculateBinomial(n, p, x, expr) {
    switch (expr) {
        case "P(X=x)": return binomialPMF(n, p, x);
        case "P(X<=x)": return binomialCDF(n, p, x);
        case "P(X>=x)": return 1.0 - binomialCDF(n, p, x - 1);
        case "P(X<x)": return binomialCDF(n, p, x - 1);
        case "P(X>x)": return 1.0 - binomialCDF(n, p, x);
        default: return 0;
    }
}

// Poisson Distribution Formulas
function poissonPMF(lambda, x) {
    if (x < 0) return 0;
    return (Math.exp(-lambda) * Math.pow(lambda, x)) / factorial(x);
}

function poissonCDF(lambda, x) {
    if (x < 0) return 0;
    let sum = 0;
    for (let k = 0; k <= x; k++) {
        sum += poissonPMF(lambda, k);
    }
    return sum;
}

function calculatePoisson(lambda, x, expr) {
    switch (expr) {
        case "P(X=x)": return poissonPMF(lambda, x);
        case "P(X<=x)": return poissonCDF(lambda, x);
        case "P(X>=x)": return 1.0 - poissonCDF(lambda, x - 1);
        case "P(X<x)": return poissonCDF(lambda, x - 1);
        case "P(X>x)": return 1.0 - poissonCDF(lambda, x);
        default: return 0;
    }
}

// Geometric Distribution Formulas (Trials representation, x >= 1)
function geometricPMF(p, x) {
    if (x < 1) return 0;
    return p * Math.pow(1 - p, x - 1);
}

function geometricCDF(p, x) {
    if (x < 1) return 0;
    return 1.0 - Math.pow(1 - p, x);
}

function calculateGeometric(p, x, expr) {
    switch (expr) {
        case "P(X=x)": return geometricPMF(p, x);
        case "P(X<=x)": return geometricCDF(p, x);
        case "P(X>=x)": return Math.pow(1 - p, x - 1);
        case "P(X<x)": return 1.0 - Math.pow(1 - p, x - 1);
        case "P(X>x)": return Math.pow(1 - p, x);
        default: return 0;
    }
}

// Global Parser for fraction and decimal text inputs
function parseNumericInput(value) {
    if (!value) return NaN;
    value = value.trim();
    // Fraction parser (e.g. 469/2000)
    if (value.includes("/")) {
        const parts = value.split("/");
        if (parts.length === 2) {
            const num = parseFloat(parts[0]);
            const den = parseFloat(parts[1]);
            if (!isNaN(num) && !isNaN(den) && den !== 0) {
                return num / den;
            }
        }
        return NaN;
    }
    // Normal float parser
    return parseFloat(value);
}

// Helper to check answer matching with ±0.0001 tolerance
function isAnswerCorrect(studentVal, correctVal) {
    if (isNaN(studentVal) || isNaN(correctVal)) return false;
    return Math.abs(studentVal - correctVal) <= 0.0001;
}

// Calculate the correct probability for a question object
function getQuestionCorrectProbability(q) {
    const dist = q.distribution;
    const params = q.parameters;
    const expr = q.expression;

    if (dist === "Binomial") {
        return calculateBinomial(params.n, params.p, params.x, expr);
    } else if (dist === "Poisson") {
        return calculatePoisson(params.lambda, params.x, expr);
    } else if (dist === "Geometric") {
        return calculateGeometric(params.p, params.x, expr);
    }
    return 0;
}

// ==========================================================================
// MAIN INITIALIZATION & DOM EVENTS
// ==========================================================================

document.addEventListener("DOMContentLoaded", () => {
    loadQuestionBank();
    setupCoreDOMEvents();
    checkActiveExamSession();
});

// Load the questions JSON file
function loadQuestionBank() {
    fetch("questions.json")
        .then(res => res.json())
        .then(data => {
            questionBank = data;
            console.log(`Question Bank loaded successfully. Size: ${questionBank.length}`);
        })
        .catch(err => {
            console.error("Failed to load questions database. Generating fallback...", err);
            // Fallback generation logic if fetch fails (e.g. file protocol local issues)
            generateFallbackQuestionBank();
        });
}

function generateFallbackQuestionBank() {
    // Basic backup questions in case index is loaded via file:/// directly and fetch is blocked
    questionBank = [
        {
            id: "B1",
            distribution: "Binomial",
            text: "A factory manufactures light bulbs. The probability that a bulb is defective is 0.04. 15 bulbs are selected randomly. Find the probability that exactly 2 are defective.",
            parameters: { n: 15, p: 0.04, x: 2 },
            expression: "P(X=x)",
            difficulty: "Easy",
            category: "Factory Defects"
        },
        {
            id: "P1",
            distribution: "Poisson",
            text: "A server receives an average of 3 requests per minute. Find the probability that in a given minute, it receives exactly 2 requests.",
            parameters: { lambda: 3, x: 2 },
            expression: "P(X=x)",
            difficulty: "Easy",
            category: "Cloud Server Requests"
        },
        {
            id: "G1",
            distribution: "Geometric",
            text: "A fair six-sided die is rolled repeatedly until success. The probability of rolling a six is 0.1667. Find the probability that the first six occurs on the 3rd roll.",
            parameters: { p: 0.1667, x: 3 },
            expression: "P(X=x)",
            difficulty: "Easy",
            category: "Dice"
        }
    ];
}

// Bind DOM event listeners
function setupCoreDOMEvents() {
    const studentNameInput = document.getElementById("student-name");
    const regNoInput = document.getElementById("reg-no");
    const startBtn = document.getElementById("start-exam-btn");
    const loginForm = document.getElementById("login-form");

    // Enable Start Button only if fields are not empty
    const validateStartForm = () => {
        const nameVal = studentNameInput.value.trim();
        const regVal = regNoInput.value.trim();
        startBtn.disabled = !(nameVal.length > 0 && regVal.length > 0);
    };

    studentNameInput.addEventListener("input", validateStartForm);
    regNoInput.addEventListener("input", validateStartForm);

    loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const selectedMode = document.querySelector('input[name="exam-mode"]:checked').value;
        initializeExam(studentNameInput.value.trim(), regNoInput.value.trim(), selectedMode);
    });

    // Navigation and submit buttons
    document.getElementById("prev-question-btn").addEventListener("click", () => navigateQuestion(-1));
    document.getElementById("next-question-btn").addEventListener("click", () => navigateQuestion(1));
    document.getElementById("submit-exam-btn").addEventListener("click", confirmAndSubmitExam);
    document.getElementById("restart-exam-btn").addEventListener("click", returnToHome);

    // Faculty portal authentication modal
    const modal = document.getElementById("passcode-modal");
    document.getElementById("faculty-dashboard-btn").addEventListener("click", () => {
        modal.classList.add("active");
        document.getElementById("faculty-passcode").focus();
    });

    document.getElementById("close-modal-btn").addEventListener("click", () => {
        modal.classList.remove("active");
        document.getElementById("login-error-msg").classList.add("hidden");
    });

    document.getElementById("faculty-login-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const codeInput = document.getElementById("faculty-passcode");
        if (codeInput.value === FACULTY_PASSCODE) {
            modal.classList.remove("active");
            codeInput.value = "";
            showView("dashboard-view");
            loadDashboardData();
        } else {
            document.getElementById("login-error-msg").classList.remove("hidden");
        }
    });

    document.getElementById("close-dashboard-btn").addEventListener("click", () => {
        showView("home-view");
    });

    document.getElementById("download-excel-btn").addEventListener("click", downloadRecordsAsCSV);

    // Filter dashboard rows
    document.getElementById("student-search").addEventListener("input", filterDashboardTable);

    // Dynamic checks for inputs
    document.getElementById("check-answer-btn").addEventListener("click", handleSaveAnswerStage4);
    document.getElementById("save-params-btn").addEventListener("click", handleConfirmParametersStage2);

    // Set up option selections
    setupStageOptionListeners();

    // Prevent closing page during exam warning
    window.addEventListener("beforeunload", (e) => {
        if (state.questions.length > 0 && !state.isSubmitted) {
            e.preventDefault();
            e.returnValue = "You have an active examination session in progress. Leaving will lose your progress.";
            return e.returnValue;
        }
    });
}

// Show a specific view container
function showView(viewId) {
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    document.getElementById(viewId).classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

// Set up event delegation for stages selections
function setupStageOptionListeners() {
    // Stage 1 - Distribution Buttons
    const distButtons = document.querySelectorAll("#stage-1 .option-btn");
    distButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            if (state.mode === "practice" && state.answers[state.currentQuestionIndex].stage4 !== null) return; // Locked

            distButtons.forEach(b => b.classList.remove("selected"));
            btn.classList.add("selected");

            const selectedDist = btn.getAttribute("data-value");
            handleDistributionSelection(selectedDist);
        });
    });

    // Stage 3 - Expression Buttons
    const exprButtons = document.querySelectorAll("#stage-3 .expression-btn");
    exprButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            if (state.mode === "practice" && state.answers[state.currentQuestionIndex].stage4 !== null) return; // Locked

            exprButtons.forEach(b => b.classList.remove("selected"));
            btn.classList.add("selected");

            const selectedExpr = btn.getAttribute("data-value");
            handleExpressionSelection(selectedExpr);
        });
    });
}

// ==========================================================================
// EXAM SESSION HANDLERS
// ==========================================================================

function initializeExam(name, reg, mode) {
    state.studentName = name;
    state.regNo = reg;
    state.mode = mode;
    state.isSubmitted = false;
    state.currentQuestionIndex = 0;
    state.timeRemaining = 60 * 60; // 60 mins

    // Select questions randomly: 4 Binomial, 3 Poisson, 3 Geometric
    const binomials = questionBank.filter(q => q.distribution === "Binomial");
    const poissons = questionBank.filter(q => q.distribution === "Poisson");
    const geometrics = questionBank.filter(q => q.distribution === "Geometric");

    if (binomials.length < 4 || poissons.length < 3 || geometrics.length < 3) {
        alert("Question bank does not contain enough questions of each type. Please reload.");
        return;
    }

    const shuffledBin = shuffleArray([...binomials]).slice(0, 4);
    const shuffledPoi = shuffleArray([...poissons]).slice(0, 3);
    const shuffledGeo = shuffleArray([...geometrics]).slice(0, 3);

    // Merge and shuffle the 10 selected questions
    state.questions = shuffleArray([...shuffledBin, ...shuffledPoi, ...shuffledGeo]);

    // Initialize answer sheet structures
    state.answers = state.questions.map(q => ({
        questionId: q.id,
        stage1: null,
        stage1Mark: 0,
        stage2: null, // Will hold parameters input values object { n, p, x }
        stage2Mark: 0,
        stage3: null,
        stage3Mark: 0,
        stage4: null,
        stage4Mark: 0,
        correctAnswer: getQuestionCorrectProbability(q),
        totalMarks: 0,
        timeSpent: 0
    }));

    // Reset local timer trackers
    state.timeSpentOnCurrent = 0;

    // Save initial state to LocalStorage
    saveStateToLocalStorage();

    // Load GUI Headers
    document.getElementById("header-student-name").textContent = name;
    document.getElementById("header-reg-no").textContent = reg;
    const modeBadge = document.getElementById("header-mode-badge");
    modeBadge.textContent = mode === "practice" ? "Practice Mode" : "Assessment Mode";
    modeBadge.className = `info-tag mode-badge ${mode === 'practice' ? 'binomial-bg' : 'poisson-bg'}`;

    if (mode === "assessment") {
        document.getElementById("exam-timer-container").classList.remove("hidden");
        startExamTimer();
    } else {
        document.getElementById("exam-timer-container").classList.add("hidden");
    }

    // Set up sidebar navigation grid
    renderQuestionNavigationGrid();

    // Render first question
    loadQuestion(0);

    // Switch view to exam interface
    showView("exam-view");

    // Start per-question time tracking
    startQuestionTimer();
}

// Timers
function startExamTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = setInterval(() => {
        state.timeRemaining--;
        updateTimerDisplay();

        if (state.timeRemaining <= 0) {
            clearInterval(state.timerInterval);
            alert("Time limit reached! Your examination will be submitted automatically.");
            submitExamData(true); // Force Submit
        }

        // Save progress periodically
        if (state.timeRemaining % 10 === 0) {
            saveStateToLocalStorage();
        }
    }, 1000);
}

function updateTimerDisplay() {
    const mins = Math.floor(state.timeRemaining / 60);
    const secs = state.timeRemaining % 60;
    const displayStr = `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    document.getElementById("timer-display").textContent = displayStr;

    // Red warning if under 5 minutes
    if (state.timeRemaining < 300) {
        document.getElementById("exam-timer-container").style.color = "var(--danger)";
        document.getElementById("exam-timer-container").style.borderColor = "var(--danger)";
        document.getElementById("exam-timer-container").style.backgroundColor = "var(--danger-light)";
    } else {
        document.getElementById("exam-timer-container").style.color = "var(--warning)";
        document.getElementById("exam-timer-container").style.borderColor = "rgba(245, 158, 11, 0.2)";
        document.getElementById("exam-timer-container").style.backgroundColor = "var(--warning-light)";
    }
}

function startQuestionTimer() {
    if (state.questionTimerInterval) clearInterval(state.questionTimerInterval);
    state.timeSpentOnCurrent = 0;
    state.questionTimerInterval = setInterval(() => {
        state.timeSpentOnCurrent++;
        // Add to active answers tracker
        if (state.answers[state.currentQuestionIndex]) {
            state.answers[state.currentQuestionIndex].timeSpent++;
        }
    }, 1000);
}

// Question loading and stages rendering
function loadQuestion(index) {
    // Save timer spent on previous before switching
    if (state.questionTimerInterval) {
        clearInterval(state.questionTimerInterval);
    }

    state.currentQuestionIndex = index;
    const question = state.questions[index];
    const answer = state.answers[index];

    // Update active state in sidebar nav
    document.querySelectorAll(".q-nav-btn").forEach((btn, i) => {
        btn.classList.toggle("active", i === index);
    });

    // Update Labels
    document.getElementById("question-num-badge").textContent = `Question ${index + 1} of 10`;
    document.getElementById("question-category-badge").textContent = `${question.category}`;
    document.getElementById("question-text").textContent = question.text;

    // Reset all stage states
    resetStageUIElements();

    // Restore answers if already filled in
    restoreQuestionAnswersState(answer);

    // Practice mode explanation rendering
    const feedbackCard = document.getElementById("practice-feedback-card");
    if (state.mode === "practice" && answer.stage4 !== null) {
        feedbackCard.classList.remove("hidden");
        renderPracticeExplanation(question, answer);
        lockAllStagesInputs();
    } else {
        feedbackCard.classList.add("hidden");
    }

    // Toggle previous/next buttons availability
    document.getElementById("prev-question-btn").disabled = (index === 0);
    document.getElementById("next-question-btn").disabled = (index === 9);

    // Start timer for this question
    startQuestionTimer();
}

function resetStageUIElements() {
    // Stage 1 Reset — must be 'active' so pointer-events are enabled (CSS: .stage-box has pointer-events:none by default)
    document.getElementById("stage-1").className = "stage-box active";
    document.querySelectorAll("#stage-1 .option-btn").forEach(btn => {
        btn.className = "btn btn-outline option-btn";
        btn.disabled = false;
    });
    // Stage 2 Reset
    document.getElementById("parameters-form").innerHTML = "";
    document.getElementById("stage-2").className = "stage-box locked";

    // Stage 3 Reset
    document.querySelectorAll("#stage-3 .expression-btn").forEach(btn => {
        btn.className = "btn btn-outline expression-btn";
        btn.disabled = false;
    });
    document.getElementById("stage-3").className = "stage-box locked";

    // Stage 4 Reset
    const finalInput = document.getElementById("final-answer-input");
    finalInput.value = "";
    finalInput.className = "";
    finalInput.disabled = false;
    const checkBtn = document.getElementById("check-answer-btn");
    checkBtn.disabled = false;
    document.getElementById("stage-4").className = "stage-box locked";
}

function restoreQuestionAnswersState(answer) {
    // 1. Restore Stage 1
    if (answer.stage1 !== null) {
        document.getElementById("stage-1").className = "stage-box completed";
        const selectedBtn = document.querySelector(`#stage-1 .option-btn[data-value="${answer.stage1}"]`);
        if (selectedBtn) selectedBtn.classList.add("selected");

        // Unlock and render Stage 2 parameters form
        renderParametersForm(answer.stage1);
        document.getElementById("stage-2").className = "stage-box active";

        // Populate Stage 2 fields if available
        if (answer.stage2 !== null) {
            document.getElementById("stage-2").className = "stage-box completed";
            populateParametersForm(answer.stage1, answer.stage2);

            // If practice mode and locked, apply correctness colors to fields
            if (state.mode === "practice" && answer.stage4 !== null) {
                verifyParametersInputCorrectness(answer.stage1, state.questions[state.currentQuestionIndex].parameters);
            }

            // Unlock Stage 3
            document.getElementById("stage-3").className = "stage-box active";
            if (answer.stage3 !== null) {
                document.getElementById("stage-3").className = "stage-box completed";
                const selectedExpr = document.querySelector(`#stage-3 .expression-btn[data-value="${answer.stage3}"]`);
                if (selectedExpr) selectedExpr.classList.add("selected");

                // Unlock Stage 4
                document.getElementById("stage-4").className = "stage-box active";
                if (answer.stage4 !== null) {
                    document.getElementById("stage-4").className = "stage-box completed";
                    const inputField = document.getElementById("final-answer-input");
                    inputField.value = answer.stage4;

                    if (state.mode === "practice") {
                        const parsedVal = parseNumericInput(answer.stage4);
                        if (isAnswerCorrect(parsedVal, answer.correctAnswer)) {
                            inputField.classList.add("correct");
                        } else {
                            inputField.classList.add("incorrect");
                        }
                    }
                }
            }
        }
    }
}

// Stage Interactions
function handleDistributionSelection(selectedDist) {
    const currentIndex = state.currentQuestionIndex;
    const answer = state.answers[currentIndex];
    answer.stage1 = selectedDist;

    // Reset nested stages below Stage 1 since distribution changed
    answer.stage2 = null;
    answer.stage3 = null;
    answer.stage4 = null;

    resetStageUIElements();

    // Set Stage 1 as active/selected visually
    const selectedBtn = document.querySelector(`#stage-1 .option-btn[data-value="${selectedDist}"]`);
    if (selectedBtn) selectedBtn.classList.add("selected");
    document.getElementById("stage-1").className = "stage-box completed";

    // Open and render parameters for Stage 2
    renderParametersForm(selectedDist);
    document.getElementById("stage-2").className = "stage-box active";

    updateQuestionProgressIndicator();
    saveStateToLocalStorage();
}

function renderParametersForm(distribution) {
    const container = document.getElementById("parameters-form");
    container.innerHTML = "";

    let fields = [];
    if (distribution === "Binomial") {
        fields = [
            { name: "n", label: "n", placeholder: "e.g. 15" },
            { name: "p", label: "p", placeholder: "e.g. 0.04" },
            { name: "x", label: "x", placeholder: "e.g. 2" }
        ];
    } else if (distribution === "Poisson") {
        fields = [
            { name: "lambda", label: "λ", placeholder: "e.g. 3" },
            { name: "x", label: "x", placeholder: "e.g. 2" }
        ];
    } else if (distribution === "Geometric") {
        fields = [
            { name: "p", label: "p", placeholder: "e.g. 0.2" },
            { name: "x", label: "x", placeholder: "e.g. 3" }
        ];
    }

    fields.forEach(f => {
        const group = document.createElement("div");
        group.className = "param-input-group";
        group.innerHTML = `
            <span class="param-label">${f.label} =</span>
            <input type="text" id="param-${f.name}" class="param-field" placeholder="${f.placeholder}" autocomplete="off">
        `;
        container.appendChild(group);
    });

    // Make inputs trigger save confirm state on enter
    container.querySelectorAll("input").forEach(inp => {
        inp.addEventListener("keypress", (e) => {
            if (e.key === "Enter") handleConfirmParametersStage2();
        });
    });
}

function populateParametersForm(distribution, values) {
    renderParametersForm(distribution);
    for (const key in values) {
        const field = document.getElementById(`param-${key}`);
        if (field) field.value = values[key];
    }
}

function handleConfirmParametersStage2() {
    const currentIndex = state.currentQuestionIndex;
    const answer = state.answers[currentIndex];
    const question = state.questions[currentIndex];

    if (answer.stage1 === null) return;

    // Gather inputs
    const paramInputs = {};
    let allFilled = true;

    const fields = answer.stage1 === "Binomial" ? ["n", "p", "x"] :
        answer.stage1 === "Poisson" ? ["lambda", "x"] : ["p", "x"];

    fields.forEach(f => {
        const inp = document.getElementById(`param-${f}`);
        if (inp && inp.value.trim() !== "") {
            paramInputs[f] = inp.value.trim();
        } else {
            allFilled = false;
        }
    });

    if (!allFilled) {
        alert("Please enter values for all parameter fields.");
        return;
    }

    // Save in answer sheet
    answer.stage2 = paramInputs;

    // Reset nested sub-stages
    answer.stage3 = null;
    answer.stage4 = null;

    // Clean stage 3-4 UI
    document.querySelectorAll("#stage-3 .expression-btn").forEach(btn => btn.className = "btn btn-outline expression-btn");
    document.getElementById("final-answer-input").value = "";
    document.getElementById("final-answer-input").className = "";
    document.getElementById("stage-4").className = "stage-box locked";

    // Mark Stage 2 completed
    document.getElementById("stage-2").className = "stage-box completed";

    // Unlock Stage 3
    document.getElementById("stage-3").className = "stage-box active";

    updateQuestionProgressIndicator();
    saveStateToLocalStorage();
}

function handleExpressionSelection(selectedExpr) {
    const currentIndex = state.currentQuestionIndex;
    const answer = state.answers[currentIndex];

    if (answer.stage2 === null) return;

    answer.stage3 = selectedExpr;
    answer.stage4 = null; // reset stage 4

    document.getElementById("final-answer-input").value = "";
    document.getElementById("final-answer-input").className = "";

    document.getElementById("stage-3").className = "stage-box completed";

    // Unlock Stage 4
    document.getElementById("stage-4").className = "stage-box active";
    document.getElementById("final-answer-input").focus();

    updateQuestionProgressIndicator();
    saveStateToLocalStorage();
}

function handleSaveAnswerStage4() {
    const currentIndex = state.currentQuestionIndex;
    const answer = state.answers[currentIndex];
    const question = state.questions[currentIndex];

    if (answer.stage3 === null) return;

    const inputField = document.getElementById("final-answer-input");
    const val = inputField.value.trim();

    if (val === "") {
        alert("Please enter a numeric or fraction answer value.");
        return;
    }

    // Save Stage 4 answer string
    answer.stage4 = val;

    // Check Answers immediately if Practice Mode
    if (state.mode === "practice") {
        gradeSingleQuestion(question, answer);

        // Show correct indicator styles on Stage 4 input
        const parsedVal = parseNumericInput(val);
        inputField.className = "";
        if (isAnswerCorrect(parsedVal, answer.correctAnswer)) {
            inputField.classList.add("correct");
        } else {
            inputField.classList.add("incorrect");
        }

        // Color parameter inputs too
        verifyParametersInputCorrectness(answer.stage1, question.parameters);

        // Display explanation panel
        const feedbackCard = document.getElementById("practice-feedback-card");
        feedbackCard.classList.remove("hidden");
        renderPracticeExplanation(question, answer);

        // Lock inputs
        lockAllStagesInputs();
    } else {
        // Assessment Mode - Simply record entered value and complete visual box
        document.getElementById("stage-4").className = "stage-box completed";
    }

    updateQuestionProgressIndicator();
    saveStateToLocalStorage();
}

function verifyParametersInputCorrectness(selectedDist, correctParams) {
    const fields = selectedDist === "Binomial" ? ["n", "p", "x"] :
        selectedDist === "Poisson" ? ["lambda", "x"] : ["p", "x"];

    fields.forEach(f => {
        const inp = document.getElementById(`param-${f}`);
        if (inp) {
            const studentNum = parseNumericInput(inp.value);
            const correctNum = correctParams[f];
            inp.className = "param-field";
            if (isAnswerCorrect(studentNum, correctNum)) {
                inp.classList.add("correct");
            } else {
                inp.classList.add("incorrect");
            }
        }
    });
}

function lockAllStagesInputs() {
    // Disable inputs for distribution selection
    document.querySelectorAll("#stage-1 .option-btn").forEach(btn => {
        btn.disabled = true;
    });
    // Disable parameters inputs
    document.querySelectorAll(".param-field").forEach(inp => {
        inp.disabled = true;
    });
    document.getElementById("save-params-btn").disabled = true;

    // Disable expressions inputs
    document.querySelectorAll("#stage-3 .expression-btn").forEach(btn => {
        btn.disabled = true;
    });
    // Disable final answer input
    document.getElementById("final-answer-input").disabled = true;
    document.getElementById("check-answer-btn").disabled = true;
}

// ==========================================================================
// EVALUATION & GRADING ENGINE
// ==========================================================================

function gradeSingleQuestion(q, ans) {
    let s1 = 0, s2 = 0, s3 = 0, s4 = 0;

    // Stage 1: Correct Distribution
    if (ans.stage1 === q.distribution) {
        s1 = 1;

        // Stage 2: Correct Parameters (evaluate only if distribution matches)
        if (ans.stage2 !== null) {
            let paramsCorrect = true;
            for (const key in q.parameters) {
                const sParam = parseNumericInput(ans.stage2[key]);
                const cParam = q.parameters[key];
                if (!isAnswerCorrect(sParam, cParam)) {
                    paramsCorrect = false;
                    break;
                }
            }
            if (paramsCorrect) s2 = 1;
        }
    }

    // Stage 3: Correct Expression matching
    if (ans.stage3 === q.expression) {
        s3 = 1;
    }

    // Stage 4: Correct Calculated Answer within ±0.0001
    if (ans.stage4 !== null) {
        const sAns = parseNumericInput(ans.stage4);
        if (isAnswerCorrect(sAns, ans.correctAnswer)) {
            s4 = 1;
        }
    }

    ans.stage1Mark = s1;
    ans.stage2Mark = s2;
    ans.stage3Mark = s3;
    ans.stage4Mark = s4;
    ans.totalMarks = s1 + s2 + s3 + s4;
}

function gradeEntireExam() {
    state.questions.forEach((q, idx) => {
        gradeSingleQuestion(q, state.answers[idx]);
    });
}

function getGradeLabel(percentage) {
    if (percentage >= 90) return "Excellent";
    if (percentage >= 80) return "Very Good";
    if (percentage >= 70) return "Good";
    if (percentage >= 50) return "Average";
    return "Needs Improvement";
}

// Generate the text for Practice Mode breakdown
function renderPracticeExplanation(q, ans) {
    const container = document.getElementById("feedback-content");
    container.innerHTML = "";

    const dist = q.distribution;
    const p = q.parameters;
    const expr = q.expression;

    let formulaStr = "";
    let valuesStr = "";
    let workingStr = "";

    // Generate math steps
    if (dist === "Binomial") {
        formulaStr = "P(X = k) = \\binom{n}{k} p^k (1-p)^{n-k}";
        valuesStr = `n = ${p.n}, p = ${p.p}, x = ${p.x}`;

        if (expr === "P(X=x)") {
            const pmf = binomialPMF(p.n, p.p, p.x);
            workingStr = `P(X = ${p.x}) = \\binom{${p.n}}{${p.x}} (${p.p})^{${p.x}} (${(1 - p.p).toFixed(4)})^{${p.n - p.x}} = ${combination(p.n, p.x)} \\times ${Math.pow(p.p, p.x).toFixed(6)} \\times ${Math.pow(1 - p.p, p.n - p.x).toFixed(6)} = <strong>${pmf.toFixed(4)}</strong>`;
        } else if (expr === "P(X<=x)") {
            let sumStr = [];
            for (let k = 0; k <= p.x; k++) {
                sumStr.push(`P(X=${k})`);
            }
            workingStr = `P(X \\le ${p.x}) = ${sumStr.join(" + ")} = ${binomialCDF(p.n, p.p, p.x).toFixed(4)}`;
        } else if (expr === "P(X>=x)") {
            workingStr = `P(X \\ge ${p.x}) = 1 - P(X < ${p.x}) = 1 - P(X \\le ${p.x - 1}) = 1 - ${binomialCDF(p.n, p.p, p.x - 1).toFixed(4)} = ${ans.correctAnswer.toFixed(4)}`;
        } else if (expr === "P(X<x)") {
            workingStr = `P(X < ${p.x}) = P(X \\le ${p.x - 1}) = ${binomialCDF(p.n, p.p, p.x - 1).toFixed(4)}`;
        } else if (expr === "P(X>x)") {
            workingStr = `P(X > ${p.x}) = 1 - P(X \\le ${p.x}) = 1 - ${binomialCDF(p.n, p.p, p.x).toFixed(4)} = ${ans.correctAnswer.toFixed(4)}`;
        }
    } else if (dist === "Poisson") {
        formulaStr = "P(X = k) = \\frac{e^{-\\lambda} \\lambda^k}{k!}";
        valuesStr = `\\lambda = ${p.lambda}, x = ${p.x}`;

        if (expr === "P(X=x)") {
            const pmf = poissonPMF(p.lambda, p.x);
            workingStr = `P(X = ${p.x}) = \\frac{e^{-${p.lambda}} \\times (${p.lambda})^{${p.x}}}{${p.x}!} = \\frac{${Math.exp(-p.lambda).toFixed(6)} \\times ${Math.pow(p.lambda, p.x).toFixed(4)}}{${factorial(p.x)}} = <strong>${pmf.toFixed(4)}</strong>`;
        } else if (expr === "P(X<=x)") {
            let sumStr = [];
            for (let k = 0; k <= p.x; k++) {
                sumStr.push(`P(X=${k})`);
            }
            workingStr = `P(X \\le ${p.x}) = ${sumStr.join(" + ")} = ${poissonCDF(p.lambda, p.x).toFixed(4)}`;
        } else if (expr === "P(X>=x)") {
            workingStr = `P(X \\ge ${p.x}) = 1 - P(X < ${p.x}) = 1 - P(X \\le ${p.x - 1}) = 1 - ${poissonCDF(p.lambda, p.x - 1).toFixed(4)} = ${ans.correctAnswer.toFixed(4)}`;
        } else if (expr === "P(X<x)") {
            workingStr = `P(X < ${p.x}) = P(X \\le ${p.x - 1}) = ${poissonCDF(p.lambda, p.x - 1).toFixed(4)}`;
        } else if (expr === "P(X>x)") {
            workingStr = `P(X > ${p.x}) = 1 - P(X \\le ${p.x}) = 1 - ${poissonCDF(p.lambda, p.x).toFixed(4)} = ${ans.correctAnswer.toFixed(4)}`;
        }
    } else if (dist === "Geometric") {
        formulaStr = "P(X = k) = (1-p)^{k-1} p";
        valuesStr = `p = ${p.p}, x = ${p.x}`;

        if (expr === "P(X=x)") {
            const pmf = geometricPMF(p.p, p.x);
            workingStr = `P(X = ${p.x}) = (1-${p.p})^{${p.x - 1}} \\times ${p.p} = ${(1 - p.p).toFixed(4)}^{${p.x - 1}} \\times ${p.p} = <strong>${pmf.toFixed(4)}</strong>`;
        } else if (expr === "P(X<=x)") {
            workingStr = `P(X \\le ${p.x}) = 1 - (1-p)^{x} = 1 - (1-${p.p})^{${p.x}} = 1 - ${(1 - p.p).toFixed(4)}^{${p.x}} = ${ans.correctAnswer.toFixed(4)}`;
        } else if (expr === "P(X>=x)") {
            workingStr = `P(X \\ge ${p.x}) = (1-p)^{x-1} = (1-${p.p})^{${p.x - 1}} = ${(1 - p.p).toFixed(4)}^{${p.x - 1}} = ${ans.correctAnswer.toFixed(4)}`;
        } else if (expr === "P(X<x)") {
            workingStr = `P(X < ${p.x}) = P(X \\le ${p.x - 1}) = 1 - (1-${p.p})^{${p.x - 1}} = ${ans.correctAnswer.toFixed(4)}`;
        } else if (expr === "P(X>x)") {
            workingStr = `P(X > ${p.x}) = (1-p)^{x} = (1-${p.p})^{${p.x}} = ${(1 - p.p).toFixed(4)}^{${p.x}} = ${ans.correctAnswer.toFixed(4)}`;
        }
    }

    // Render HTML details
    container.innerHTML = `
        <p><strong>Correct Distribution:</strong> ${q.distribution}</p>
        <p><strong>Correct Parameters:</strong> ${valuesStr}</p>
        <p><strong>Distribution Formula:</strong> <div class="math-formula">${formulaStr}</div></p>
        <p><strong>Probability Target expression:</strong> ${expr.replace("<=", "&le;").replace(">=", "&ge;").replace("<", "&lt;").replace(">", "&gt;")}</p>
        <p><strong>Detailed Working:</strong> <div class="working-desc">${workingStr}</div></p>
        <p><strong>Correct Answer:</strong> <strong class="text-success">${ans.correctAnswer.toFixed(4)}</strong></p>
    `;
}

// ==========================================================================
// NAVIGATION & PROGRESS
// ==========================================================================

function navigateQuestion(direction) {
    const nextIdx = state.currentQuestionIndex + direction;
    if (nextIdx >= 0 && nextIdx < 10) {
        loadQuestion(nextIdx);
    }
}

function renderQuestionNavigationGrid() {
    const container = document.getElementById("question-nav-grid");
    container.innerHTML = "";

    for (let i = 0; i < 10; i++) {
        const btn = document.createElement("button");
        btn.className = "q-nav-btn";
        btn.id = `q-nav-${i}`;
        btn.textContent = (i + 1).toString();
        btn.addEventListener("click", () => loadQuestion(i));
        container.appendChild(btn);
    }
}

// Check if all steps are completed and update nav icons
function updateQuestionProgressIndicator() {
    const ans = state.answers[state.currentQuestionIndex];
    const navBtn = document.getElementById(`q-nav-${state.currentQuestionIndex}`);

    if (!navBtn) return;

    if (ans.stage4 !== null) {
        navBtn.classList.add("answered");
        if (state.mode === "practice") {
            const studentNum = parseNumericInput(ans.stage4);
            if (isAnswerCorrect(studentNum, ans.correctAnswer)) {
                navBtn.classList.add("correct");
                navBtn.classList.remove("incorrect");
            } else {
                navBtn.classList.add("incorrect");
                navBtn.classList.remove("correct");
            }
        }
    } else {
        navBtn.classList.remove("answered", "correct", "incorrect");
    }

    // Compute overall progress bar fill
    const answeredCount = state.answers.filter(a => a.stage4 !== null).length;
    const progressPercent = Math.round((answeredCount / 10) * 100);
    document.getElementById("progress-percent").textContent = `${progressPercent}%`;
    document.getElementById("progress-bar-fill").style.width = `${progressPercent}%`;
}

// ==========================================================================
// SUBMISSION & GOOGLE SHEETS BACKEND SERVICE
// ==========================================================================

function confirmAndSubmitExam() {
    // Check if there are unanswered questions
    const unansweredIndices = [];
    state.answers.forEach((ans, idx) => {
        if (ans.stage4 === null) {
            unansweredIndices.push(idx + 1);
        }
    });

    if (unansweredIndices.length > 0) {
        const confirmSkip = confirm(`You have not saved answers for questions: ${unansweredIndices.join(", ")}.\nAre you sure you want to submit the examination now?`);
        if (!confirmSkip) return;
    } else {
        const confirmSubmit = confirm("Are you sure you want to submit your examination answers?");
        if (!confirmSubmit) return;
    }

    submitExamData();
}

function submitExamData(forced = false) {
    if (state.isSubmitted) return;

    // Stop all timers
    if (state.timerInterval) clearInterval(state.timerInterval);
    if (state.questionTimerInterval) clearInterval(state.questionTimerInterval);

    state.isSubmitted = true;

    // Grade the entire exam
    gradeEntireExam();

    // Sum scores
    let binScore = 0, binTotal = 0;
    let poiScore = 0, poiTotal = 0;
    let geoScore = 0, geoTotal = 0;

    state.questions.forEach((q, idx) => {
        const ans = state.answers[idx];
        if (q.distribution === "Binomial") {
            binScore += ans.totalMarks;
            binTotal += 4;
        } else if (q.distribution === "Poisson") {
            poiScore += ans.totalMarks;
            poiTotal += 4;
        } else if (q.distribution === "Geometric") {
            geoScore += ans.totalMarks;
            geoTotal += 4;
        }
    });

    const totalScore = binScore + poiScore + geoScore;
    const maxScore = binTotal + poiTotal + geoTotal;
    const percentage = Math.round((totalScore / maxScore) * 100);
    const grade = getGradeLabel(percentage);

    // Render results view UI
    document.getElementById("res-student-name").textContent = state.studentName;
    document.getElementById("res-reg-no").textContent = state.regNo;
    document.getElementById("res-mode").textContent = state.mode === "practice" ? "Practice Mode" : "Assessment Mode";
    document.getElementById("res-total-score").textContent = `${totalScore}/${maxScore}`;
    document.getElementById("res-percentage").textContent = `${percentage}%`;
    document.getElementById("res-grade").textContent = grade;

    // Apply color class for grade
    const gradeCard = document.getElementById("res-grade");
    gradeCard.className = "metric-value grade-val";
    if (percentage >= 80) gradeCard.style.color = "var(--success)";
    else if (percentage >= 50) gradeCard.style.color = "var(--warning)";
    else gradeCard.style.color = "var(--danger)";

    // Set topic scores
    document.getElementById("res-binomial-score").textContent = `${binScore}/${binTotal}`;
    document.getElementById("res-binomial-fill").style.width = `${Math.round((binScore / binTotal) * 100)}%`;

    document.getElementById("res-poisson-score").textContent = `${poiScore}/${poiTotal}`;
    document.getElementById("res-poisson-fill").style.width = `${Math.round((poiScore / poiTotal) * 100)}%`;

    document.getElementById("res-geometric-score").textContent = `${geoScore}/${geoTotal}`;
    document.getElementById("res-geometric-fill").style.width = `${Math.round((geoScore / geoTotal) * 100)}%`;

    // Save final stats to display table
    showView("results-view");

    // Clean LocalStorage saved state since test ended
    localStorage.removeItem("active_exam_state");

    // POST results to Google Sheets Apps Script Web App
    postResultsToGoogleSheets(binScore, poiScore, geoScore, totalScore, percentage, grade);
}

function postResultsToGoogleSheets(bin, poi, geo, total, pct, grade) {
    if (!state.appsScriptUrl) {
        console.warn("Google Apps Script API URL is not set. Skipped remote logging.");
        return;
    }

    // Prepare overall student result payload
    const now = new Date();
    const dateStr = now.toLocaleDateString();
    const timeStr = now.toLocaleTimeString();

    // Calculate total exam time taken
    const totalTimeAllowed = 30 * 60;
    const timeTakenSec = state.mode === "assessment" ? (totalTimeAllowed - state.timeRemaining) : 0; // estimation or cumulative sum
    const timeSpentSum = state.answers.reduce((acc, val) => acc + val.timeSpent, 0);
    const finalTimeTaken = formatTimeSec(timeSpentSum);

    const questionIDs = state.questions.map(q => q.id).join(",");

    const resultPayload = {
        action: "submitExam",
        date: dateStr,
        time: timeStr,
        registerNumber: state.regNo,
        studentName: state.studentName,
        mode: state.mode === "practice" ? "Practice" : "Assessment",
        questionIds: questionIDs,
        binomialMarks: bin,
        poissonMarks: poi,
        geometricMarks: geo,
        totalMarks: total,
        percentage: pct + "%",
        grade: grade,
        timeTaken: finalTimeTaken,

        // Responses array details for student response worksheet
        responses: state.answers.map((ans, idx) => {
            const q = state.questions[idx];
            return {
                registerNumber: state.regNo,
                questionId: ans.questionId,
                distributionSelected: ans.stage1 || "",
                parametersEntered: JSON.stringify(ans.stage2 || {}),
                probabilityExpressionSelected: ans.stage3 || "",
                finalAnswerEntered: ans.stage4 || "",
                correctAnswer: ans.correctAnswer.toFixed(4),
                marksAwarded: ans.totalMarks,
                timeSpent: formatTimeSec(ans.timeSpent)
            };
        })
    };

    console.log("Submitting payload to Google Sheets:", resultPayload);

    // Make an asynchronous cross-origin POST request
    fetch(state.appsScriptUrl, {
        method: "POST",
        mode: "no-cors", // Required for Google Web Apps redirect responses
        headers: {
            "Content-Type": "text/plain"
        },
        body: JSON.stringify(resultPayload)
    })
        .then(() => {
            console.log("Logged results to Google Sheets successfully.");
            // Try to fetch spreadsheet URL if we have custom header response
            // Note: 'no-cors' mode fetch won't return details, but we provide view link on dashboard
        })
        .catch(err => {
            console.error("Network error saving results to Google Sheets:", err);
        });
}

function formatTimeSec(sec) {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins}m ${secs}s`;
}

function returnToHome() {
    state.questions = [];
    state.answers = [];
    state.currentQuestionIndex = 0;
    state.isSubmitted = false;

    // Reset login form fields
    document.getElementById("student-name").value = "";
    document.getElementById("reg-no").value = "";
    document.getElementById("start-exam-btn").disabled = true;

    showView("home-view");
}

// ==========================================================================
// LOCAL STORAGE AUTO-SAVE MECHANISM
// ==========================================================================

function saveStateToLocalStorage() {
    if (state.questions.length === 0 || state.isSubmitted) return;

    const backup = {
        studentName: state.studentName,
        regNo: state.regNo,
        mode: state.mode,
        questions: state.questions,
        answers: state.answers,
        currentQuestionIndex: state.currentQuestionIndex,
        timeRemaining: state.timeRemaining,
        timestamp: Date.now()
    };

    localStorage.setItem("active_exam_state", JSON.stringify(backup));
}

function checkActiveExamSession() {
    const saved = localStorage.getItem("active_exam_state");
    if (!saved) return;

    try {
        const backup = JSON.parse(saved);

        // Session validation: only recover if less than 40 minutes old
        const timeElapsed = Date.now() - backup.timestamp;
        if (timeElapsed < 40 * 60 * 1000 && backup.timeRemaining > 0) {
            const confirmResume = confirm(`An active examination session for ${backup.studentName} was found.\nWould you like to resume this examination?`);

            if (confirmResume) {
                state.studentName = backup.studentName;
                state.regNo = backup.regNo;
                state.mode = backup.mode;
                state.questions = backup.questions;
                state.answers = backup.answers;
                state.currentQuestionIndex = backup.currentQuestionIndex;
                state.timeRemaining = backup.timeRemaining;
                state.isSubmitted = false;

                // Load GUI Headers
                document.getElementById("header-student-name").textContent = state.studentName;
                document.getElementById("header-reg-no").textContent = state.regNo;

                const modeBadge = document.getElementById("header-mode-badge");
                modeBadge.textContent = state.mode === "practice" ? "Practice Mode" : "Assessment Mode";
                modeBadge.className = `info-tag mode-badge ${state.mode === 'practice' ? 'binomial-bg' : 'poisson-bg'}`;

                if (state.mode === "assessment") {
                    document.getElementById("exam-timer-container").classList.remove("hidden");
                    startExamTimer();
                } else {
                    document.getElementById("exam-timer-container").classList.add("hidden");
                }

                renderQuestionNavigationGrid();

                // Color navigations
                state.answers.forEach((ans, idx) => {
                    const navBtn = document.getElementById(`q-nav-${idx}`);
                    if (navBtn && ans.stage4 !== null) {
                        navBtn.classList.add("answered");
                        if (state.mode === "practice") {
                            const parsedVal = parseNumericInput(ans.stage4);
                            if (isAnswerCorrect(parsedVal, ans.correctAnswer)) {
                                navBtn.classList.add("correct");
                            } else {
                                navBtn.classList.add("incorrect");
                            }
                        }
                    }
                });

                // Set progress bar
                const answeredCount = state.answers.filter(a => a.stage4 !== null).length;
                const progressPercent = Math.round((answeredCount / 10) * 100);
                document.getElementById("progress-percent").textContent = `${progressPercent}%`;
                document.getElementById("progress-bar-fill").style.width = `${progressPercent}%`;

                // Load last active question index
                loadQuestion(state.currentQuestionIndex);
                showView("exam-view");
            } else {
                localStorage.removeItem("active_exam_state");
            }
        } else {
            localStorage.removeItem("active_exam_state");
        }
    } catch (e) {
        console.error("Error parsing saved exam state", e);
        localStorage.removeItem("active_exam_state");
    }
}

// ==========================================================================
// FACULTY DASHBOARD CONTROLLERS
// ==========================================================================

let dashboardRecords = [];

function loadDashboardData() {
    const tbody = document.getElementById("student-records-tbody");
    tbody.innerHTML = `<tr><td colspan="10" class="no-records"><i class="fa-solid fa-spinner fa-spin text-indigo"></i> Fetching dashboard records from Google Sheets database...</td></tr>`;

    // Clear stats dashboard elements
    document.getElementById("dash-total-students").textContent = "...";
    document.getElementById("dash-highest-score").textContent = "...";
    document.getElementById("dash-lowest-score").textContent = "...";
    document.getElementById("dash-average-score").textContent = "...";

    if (!state.appsScriptUrl) {
        tbody.innerHTML = `<tr><td colspan="10" class="no-records">Error: Apps Script API URL is not set. Please configure it in app.js.</td></tr>`;
        return;
    }

    // Call webapp GET action to fetch stats
    fetch(`${state.appsScriptUrl}?action=getDashboardData`)
        .then(res => {
            if (!res.ok) throw new Error("HTTP error " + res.status);
            return res.json();
        })
        .then(data => {
            console.log("Dashboard data fetched successfully:", data);

            // Set spreadsheet URL if returned
            if (data.spreadsheetUrl) {
                state.spreadsheetUrl = data.spreadsheetUrl;
                localStorage.setItem("spreadsheet_url", data.spreadsheetUrl);
            }

            dashboardRecords = data.records || [];

            // Render Stats & Analytics
            renderDashboardAnalytics(data.analytics, dashboardRecords);

            // Render Students Table
            renderDashboardTable(dashboardRecords);
        })
        .catch(err => {
            console.error("Dashboard database fetch error:", err);
            tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="no-records text-danger">
                        <i class="fa-solid fa-circle-exclamation"></i> Connection Failed. Ensure the Google Apps Script Web App is deployed with 'Anyone' access and its URL matches.
                        <br><br>
                        <button class="btn btn-outline btn-sm" onclick="promptConfigureApiUrl()">
                            <i class="fa-solid fa-gears"></i> Configure API URL
                        </button>
                    </td>
                </tr>
            `;
        });
}

function promptConfigureApiUrl() {
    const newUrl = prompt("Enter Google Apps Script Web App URL:", state.appsScriptUrl);
    if (newUrl && newUrl.trim() !== "") {
        state.appsScriptUrl = newUrl.trim();
        localStorage.setItem("apps_script_url", state.appsScriptUrl);
        loadDashboardData();
    }
}

function renderDashboardAnalytics(analytics, records) {
    if (!analytics || records.length === 0) {
        document.getElementById("dash-total-students").textContent = "0";
        document.getElementById("dash-highest-score").textContent = "0/40";
        document.getElementById("dash-lowest-score").textContent = "0/40";
        document.getElementById("dash-average-score").textContent = "0%";
        return;
    }

    document.getElementById("dash-total-students").textContent = analytics.totalStudents.toString();
    document.getElementById("dash-highest-score").textContent = `${analytics.highestScore}/40`;
    document.getElementById("dash-lowest-score").textContent = `${analytics.lowestScore}/40`;
    document.getElementById("dash-average-score").textContent = `${analytics.averagePercentage.toFixed(1)}%`;

    // Topic performance bars
    const binBar = document.getElementById("dash-binomial-bar");
    const poiBar = document.getElementById("dash-poisson-bar");
    const geoBar = document.getElementById("dash-geometric-bar");

    binBar.style.width = `${analytics.binomialAvgPct}%`;
    poiBar.style.width = `${analytics.poissonAvgPct}%`;
    geoBar.style.width = `${analytics.geometricAvgPct}%`;

    document.getElementById("dash-binomial-score").textContent = `${Math.round(analytics.binomialAvgPct)}%`;
    document.getElementById("dash-poisson-score").textContent = `${Math.round(analytics.poissonAvgPct)}%`;
    document.getElementById("dash-geometric-score").textContent = `${Math.round(analytics.geometricAvgPct)}%`;

    // Compile Question trouble spots (questions failed the most)
    const troubleContainer = document.getElementById("dash-question-trouble-container");
    troubleContainer.innerHTML = "";

    const trouble = analytics.questionTrouble || [];
    if (trouble.length === 0) {
        troubleContainer.innerHTML = `<p class="placeholder-text">All questions successfully answered!</p>`;
    } else {
        trouble.forEach(t => {
            const row = document.createElement("div");
            row.className = "trouble-row";

            // Format color badge
            let levelClass = "med";
            if (t.failRate >= 70) levelClass = "high"; // red

            row.innerHTML = `
                <span class="trouble-q-id">${t.questionId} <span class="trouble-pct-label">(${t.distribution})</span></span>
                <span class="trouble-badge ${t.failRate >= 50 ? '' : 'med'}">${t.failRate.toFixed(0)}% Error</span>
            `;
            troubleContainer.appendChild(row);
        });
    }
}

function renderDashboardTable(records) {
    const tbody = document.getElementById("student-records-tbody");
    tbody.innerHTML = "";

    if (records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="no-records">No student evaluation records found.</td></tr>`;
        return;
    }

    records.forEach(r => {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${r.date} ${r.time || ''}</td>
            <td><strong>${r.registerNumber}</strong></td>
            <td>${r.studentName}</td>
            <td><span class="info-tag">${r.mode}</span></td>
            <td>${r.binomialMarks}</td>
            <td>${r.poissonMarks}</td>
            <td>${r.geometricMarks}</td>
            <td><strong>${r.totalMarks}/40</strong></td>
            <td>${r.percentage}</td>
            <td><span class="mode-badge binomial-bg">${r.grade}</span></td>
        `;
        tbody.appendChild(row);
    });
}

function filterDashboardTable() {
    const searchVal = document.getElementById("student-search").value.toLowerCase().trim();
    const filtered = dashboardRecords.filter(r =>
        r.registerNumber.toLowerCase().includes(searchVal) ||
        r.studentName.toLowerCase().includes(searchVal)
    );
    renderDashboardTable(filtered);
}

// Client CSV exporter (Fulfills 'Download Google Sheet as Excel')
function downloadRecordsAsCSV() {
    if (dashboardRecords.length === 0) {
        alert("No records to export.");
        return;
    }

    // CSV Headers
    const headers = [
        "Date", "Time", "Register Number", "Student Name", "Mode",
        "Binomial Marks", "Poisson Marks", "Geometric Marks", "Total Marks", "Percentage", "Grade", "Time Taken"
    ];

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF"; // UTF-8 BOM
    csvContent += headers.map(h => `"${h}"`).join(",") + "\r\n";

    dashboardRecords.forEach(r => {
        const row = [
            r.date,
            r.time || "",
            r.registerNumber,
            r.studentName,
            r.mode,
            r.binomialMarks,
            r.poissonMarks,
            r.geometricMarks,
            r.totalMarks,
            r.percentage,
            r.grade,
            r.timeTaken || ""
        ];
        csvContent += row.map(cell => `"${cell.toString().replace(/"/g, '""')}"`).join(",") + "\r\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Probability_Distribution_Self_Evaluation_Results_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ==========================================================================
// UTILITY FUNCTIONS
// ==========================================================================

// Fisher-Yates Shuffle
function shuffleArray(array) {
    let m = array.length, t, i;
    while (m) {
        i = Math.floor(Math.random() * m--);
        t = array[m];
        array[m] = array[i];
        array[i] = t;
    }
    return array;
}
