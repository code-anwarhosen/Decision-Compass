// App State
const state = {
    decision: '',
    impact: '',
    answers: {},
    questions: [],
    currentView: 'landing'
};

// DOM Elements
const views = {
    landing: document.getElementById('landing'),
    questions: document.getElementById('questions'),
    results: document.getElementById('results'),
    history: document.getElementById('history')
};

let questionsData = {};

// Load questions from JSON file
fetch('static/questions.json')
    .then(response => response.json())
    .then(data => {
        questionsData = data;
    })
    .catch(error => {
        console.error('Error loading questions:', error);
        // Fallback questions if JSON fails to load
        questionsData = {
            questions: [],
            groups: { simple: [], mid: [], important: [] }
        };
    });

// Initialize App
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    bindEvents();
    loadInitialState();
}

function bindEvents() {
    // Navigation
    document.getElementById('startBtn').addEventListener('click', startEvaluation);
    document.getElementById('backBtn').addEventListener('click', () => showView('landing'));
    document.getElementById('submitBtn').addEventListener('click', submitAnswers);
    document.getElementById('newDecisionBtn').addEventListener('click', () => showView('landing'));
    document.getElementById('historyBtn').addEventListener('click', loadHistory);
    document.getElementById('viewHistoryBtn').addEventListener('click', loadHistory);
    document.getElementById('backFromHistory').addEventListener('click', () => showView('landing'));
    document.getElementById('clearHistoryBtn').addEventListener('click', clearHistory);

    // Impact selection
    document.querySelectorAll('.impact').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.impact').forEach(b => b.classList.remove('selected'));
            this.classList.add('selected');
            state.impact = this.dataset.level;
            document.getElementById('startBtn').disabled = false;
        });
    });

    // Decision input
    document.getElementById('decisionInput').addEventListener('input', function() {
        state.decision = this.value.trim();
        localStorage.setItem('lastDecision', state.decision);
    });
}

function loadInitialState() {
    const lastDecision = localStorage.getItem('lastDecision');
    if (lastDecision) {
        document.getElementById('decisionInput').value = lastDecision;
        state.decision = lastDecision;
    }
}

function startEvaluation() {
    if (!state.decision) {
        alert('Please describe your decision');
        return;
    }
    if (!state.impact) {
        alert('Please select importance level');
        return;
    }

    state.questions = getQuestionsForLevel(state.impact);
    renderQuestions();
    showView('questions');
}

function getQuestionsForLevel(level) {
    const groupIds = questionsData.groups[level];
    return questionsData.questions.filter(q => groupIds.includes(q.id));
}

function renderQuestions() {
    const container = document.getElementById('questionsList');
    document.getElementById('currentDecision').textContent = state.decision;
    
    container.innerHTML = state.questions.map((q, i) => `
        <div class="bg-white border border-gray-200 rounded-lg p-4 fade-in">
            <div class="flex items-start mb-3">
                <span class="bg-blue-500 text-white rounded w-6 h-6 flex items-center justify-center text-sm font-bold mr-2 mt-1">${i+1}</span>
                <div>
                    <h3 class="font-semibold">${q.title}</h3>
                    <p class="text-sm text-gray-600">${q.question}</p>
                    <p class="text-xs text-gray-500 mt-1">${q.elaboration}</p>
                </div>
            </div>
            <div class="flex gap-2">
                <button class="btn-yes flex-1 p-2 border border-green-300 rounded font-medium" data-id="${q.id}">Yes</button>
                <button class="btn-no flex-1 p-2 border border-red-300 rounded font-medium" data-id="${q.id}">No</button>
            </div>
        </div>
    `).join('');

    // Add answer button event listeners
    container.querySelectorAll('.btn-yes, .btn-no').forEach(btn => {
        btn.addEventListener('click', function() {
            const qId = this.dataset.id;
            const isYes = this.classList.contains('btn-yes');
            
            // Update visual
            const parent = this.closest('.flex');
            parent.querySelectorAll('button').forEach(b => b.classList.remove('selected'));
            this.classList.add('selected');
            
            // Store answer
            state.answers[qId] = isYes ? 'yes' : 'no';
            updateProgress();
        });
    });

    updateProgress();
}

function updateProgress() {
    const answered = Object.keys(state.answers).length;
    document.getElementById('progress').textContent = `${answered}/${state.questions.length}`;
}

function submitAnswers() {
    const answered = Object.keys(state.answers).length;
    if (answered === 0) {
        alert('Please answer at least one question');
        return;
    }

    const result = evaluateDecision();
    showResult(result);
    saveToHistory(result);
}

function evaluateDecision() {
    let totalScore = 0;
    let maxScore = 0;
    let answeredCount = 0;

    state.questions.forEach(q => {
        const qId = q.id.toString();
        if (state.answers[qId]) {
            answeredCount++;
            let points = state.answers[qId] === 'yes' ? 2 : 0;
            if (!q.positive) {
                points = state.answers[qId] === 'no' ? 2 : 0;
            }
            
            totalScore += points * q.impact;
            maxScore += 2 * q.impact;
        }
    });

    const score = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 50;
    
    // Generate recommendation
    let verdict, advice;
    if (score >= 75) {
        verdict = "GO FOR IT";
        advice = "This looks like a solid decision";
    } else if (score >= 50) {
        verdict = "PROCEED WITH CAUTION";
        advice = "Some concerns, but generally positive";
    } else {
        verdict = "RECONSIDER";
        advice = "Significant issues need addressing";
    }

    return {
        score,
        verdict,
        advice,
        stats: {
            answered: answeredCount,
            total: state.questions.length
        }
    };
}

function showResult(result) {
    document.getElementById('score').textContent = result.score;
    document.getElementById('verdict').textContent = result.verdict;
    document.getElementById('advice').textContent = result.advice;
    showView('results');
}

function saveToHistory(result) {
    const history = getHistory();
    const historyEntry = {
        id: Date.now(),
        decision: state.decision,
        impact: state.impact,
        score: result.score,
        timestamp: new Date().toISOString(),
        answered: result.stats.answered,
        totalQuestions: result.stats.total,
        verdict: result.verdict
    };

    history.unshift(historyEntry);
    if (history.length > 50) history.pop();

    localStorage.setItem('decisionHistory', JSON.stringify(history));
}

function getHistory() {
    const history = localStorage.getItem('decisionHistory');
    return history ? JSON.parse(history) : [];
}

function loadHistory() {
    const history = getHistory();
    renderHistory(history);
    showView('history');
}

function renderHistory(history) {
    const container = document.getElementById('historyList');
    
    if (history.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-center">No decisions yet</p>';
        return;
    }

    container.innerHTML = history.map(decision => `
        <div class="border border-gray-200 rounded-lg p-3">
            <div class="flex justify-between items-start mb-1">
                <div class="font-medium">${decision.decision}</div>
                <div class="text-lg font-bold ${decision.score >= 75 ? 'text-green-600' : decision.score >= 50 ? 'text-yellow-600' : 'text-red-600'}">
                    ${decision.score}
                </div>
            </div>
            <div class="text-xs text-gray-500">
                ${new Date(decision.timestamp).toLocaleDateString()} • ${decision.impact} • ${decision.answered}/${decision.totalQuestions} questions
            </div>
        </div>
    `).join('');
}

function clearHistory() {
    if (!confirm('Clear all history?')) return;
    localStorage.removeItem('decisionHistory');
    loadHistory();
}

function showView(viewName) {
    Object.values(views).forEach(view => {
        if (view) view.classList.add('hidden');
    });
    
    if (views[viewName]) {
        views[viewName].classList.remove('hidden');
        state.currentView = viewName;
    }

    if (viewName !== 'questions') {
        state.answers = {};
    }
}
