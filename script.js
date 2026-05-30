// --- LANGUAGE SUPPORT ---
const languages = {
    tr: {
        focus: "Odaklan",
        shortBreak: "Kısa Mola",
        longBreak: "Uzun Mola",
        start: "Başlat",
        reset: "Sıfırla",
        focusLabel: "Odak",
        shortBreakLabel: "K. Mola",
        longBreakLabel: "U. Mola",
        notesTitle: "Çalışma Notlarım",
        notesPlaceholder: "Buraya not alabilirsin...",
        autoSave: "Otomatik kaydediliyor...",
        todoTitle: "Yapılacaklar",
        clear: "Temizle",
        todoPlaceholder: "Yeni görev ekle...",
        add: "Ekle",
        extra1: "+1 Dk",
        extra5: "+5 Dk",
        statsTitle: "Çalışma Geçmişi",
        clearHistory: "Geçmişi Temizle",
        timerTab: "Timer",
        notesTab: "Notlar",
        todoTab: "Yapılacak",
        statsTab: "Geçmiş",
        defaultProfile: "Varsayılan Mod",
        sessionComplete: "Oturum Tamamlandı!",
        confirmClear: "Tüm yapılacaklar silinsin mi?",
        confirmClearHistory: "Tüm geçmiş silinsin mi?",
        stop: "Durdur",
        newProfilePrompt: "Yeni mod adı (Örn: Kimya):"
    },
    en: {
        focus: "Focus",
        shortBreak: "Short Break",
        longBreak: "Long Break",
        start: "Start",
        stop: "Stop",
        reset: "Reset",
        focusLabel: "Focus",
        shortBreakLabel: "S. Break",
        longBreakLabel: "L. Break",
        notesTitle: "Work Notes",
        notesPlaceholder: "Take notes here...",
        autoSave: "Auto-saving...",
        todoTitle: "Todo List",
        clear: "Clear",
        todoPlaceholder: "Add new task...",
        add: "Add",
        extra1: "+1 min",
        extra5: "+5 min",
        statsTitle: "Work History",
        clearHistory: "Clear History",
        timerTab: "Timer",
        notesTab: "Notes",
        todoTab: "Todo",
        statsTab: "History",
        defaultProfile: "Default Mode",
        sessionComplete: "Session Complete!",
        confirmClear: "Clear all todos?",
        confirmClearHistory: "Clear all history?",
        newProfilePrompt: "New mode name (e.g. Chemistry):"
    }
};

let currentLanguage = localStorage.getItem('pomo_language') || 'tr';

function changeLanguage() {
    const select = document.getElementById('languageSelect');
    currentLanguage = select.value;
    localStorage.setItem('pomo_language', currentLanguage);
    applyLanguage();
    document.documentElement.lang = currentLanguage;
}

function applyLanguage() {
    const lang = languages[currentLanguage];
    document.querySelectorAll('[data-key]').forEach(el => {
        const key = el.getAttribute('data-key');
        if (lang[key]) {
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                el.placeholder = lang[key];
            } else if (key === 'start') {
                el.textContent = isRunning ? lang.stop : lang.start;
            } else {
                el.textContent = lang[key];
            }
        }
    });
    updateProfileList();
    updateStartButtonLabel();
    // Special cases
    document.title = currentLanguage === 'tr' ? 'Anıl Pomodoro Pro' : 'Anıl Pomodoro Pro';
    updateDisplay(); // Update timer display if needed
}


// Tab Navigation
function switchTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected tab
    const targetTab = document.getElementById(tabName + '-tab');
    if (targetTab) {
        targetTab.classList.add('active');
    }
    const activeBtn = document.querySelector(`[data-tab="${tabName}"]`);
    if (activeBtn) activeBtn.classList.add('active');
}

// Background handling
function handleVisibilityChange() {
    if (document.hidden && isRunning) {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Pomodoro Timer', {
                body: languages[currentLanguage].sessionComplete || 'Timer is running in background',
                icon: 'icon-192x192.png'
            });
        } else if ('Notification' in window && Notification.permission !== 'denied') {
            Notification.requestPermission();
        }
    }

    if (document.visibilityState === 'visible' && isRunning && timerEnd) {
        const remaining = Math.max(0, Math.round((timerEnd - Date.now()) / 1000));
        if (remaining <= 0) {
            timerWorker.postMessage({ action: 'stop' });
            timerEnd = null;
            isRunning = false;
            updateStartButtonLabel();
            notifySessionComplete();
            renderStats();
        } else {
            timeLeft = remaining;
            timerWorker.postMessage({ action: 'start', time: timeLeft, endTime: timerEnd });
            updateDisplay();
        }
    }
}

document.addEventListener('visibilitychange', handleVisibilityChange);

// Request notification permission on load
if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
}
let timeLeft = 25 * 60;
let isRunning = false;
let timerWorker = new Worker('worker.js');
let timerEnd = null;
let currentMode = 'work';

let profiles = JSON.parse(localStorage.getItem('pomo_profiles')) || { varsayilan: { work: 25, short: 5, long: 15 } };
let history = JSON.parse(localStorage.getItem('pomo_history')) || [];
let profileNotes = JSON.parse(localStorage.getItem('pomo_profile_notes')) || {};
let todoList = JSON.parse(localStorage.getItem('pomo_todo_list')) || [];

const alarmAudio = new Audio('zil.mp3');
alarmAudio.volume = 0.8;
alarmAudio.preload = 'auto';

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then(() => console.log('PWA Registered Successfully'));
}

function saveTodo() {
    localStorage.setItem('pomo_todo_list', JSON.stringify(todoList));
}

function renderTodo() {
    const list = document.getElementById('todoList');
    if (!list) return;
    list.innerHTML = '';
    todoList.forEach(item => {
        const div = document.createElement('div');
        div.className = 'todo-item';

        const left = document.createElement('div');
        left.className = 'todo-item-left';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = item.done;
        checkbox.addEventListener('change', () => {
            item.done = checkbox.checked;
            saveTodo();
            renderTodo();
        });

        const text = document.createElement('span');
        text.className = 'todo-text';
        text.textContent = item.text;
        if (item.done) text.style.textDecoration = 'line-through';

        left.appendChild(checkbox);
        left.appendChild(text);

        const remove = document.createElement('button');
        remove.className = 'todo-remove';
        remove.textContent = 'Sil';
        remove.addEventListener('click', () => {
            todoList = todoList.filter(i => i.id !== item.id);
            saveTodo();
            renderTodo();
        });

        div.appendChild(left);
        div.appendChild(remove);
        list.appendChild(div);
    });
}

function addTodo() {
    const input = document.getElementById('todoInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    todoList.push({ id: Date.now(), text, done: false });
    input.value = '';
    saveTodo();
    renderTodo();
}

function clearTodo() {
    const message = languages[currentLanguage].confirmClear;
    if (confirm(message)) {
        todoList = [];
        saveTodo();
        renderTodo();
    }
}

function showToast(message) {
    let toast = document.getElementById('sessionToast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'sessionToast';
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast.hideTimeout);
    toast.hideTimeout = setTimeout(() => toast.classList.remove('show'), 3000);
}

function notifySessionComplete() {
    playAlarm();
    if ('vibrate' in navigator) {
        navigator.vibrate(500);
    }
    const message = languages[currentLanguage].sessionComplete;
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Pomodoro Timer', {
            body: message,
            icon: 'icon-192x192.png'
        });
    } else {
        showToast(message);
    }
}

window.toggleAudioMenu = function() {
    const panel = document.getElementById('audioMenu');
    if (panel) panel.classList.toggle('hidden');
};

window.toggleMusic = function() {
    const button = document.getElementById('playMusicBtn');
    if (focusAudio.paused) {
        focusAudio.play().catch(() => {});
        if (button) button.textContent = 'Durdur';
    } else {
        focusAudio.pause();
        if (button) button.textContent = 'Oynat';
    }
};

window.updateAudioVolumes = function() {
    const musicVol = document.getElementById('musicVol');
    const alarmVol = document.getElementById('alarmVol');
    if (musicVol) focusAudio.volume = parseFloat(musicVol.value);
    if (alarmVol) alarmAudio.volume = parseFloat(alarmVol.value);
};

function playAlarm() {
    alarmAudio.play().catch(() => {});
}

function renderStats() {
    const list = document.getElementById('statsList');
    if (!list) return;
    list.innerHTML = history.length === 0 ? '<div style="color:#64748b; font-size:0.8rem;">Henuz kayit yok.</div>' : '';
    history.slice().reverse().slice(0, 10).forEach(item => {
        const div = document.createElement('div');
        div.className = 'stat-item';
        div.innerHTML = `<span class="stat-date">${item.date}</span> <span class="stat-mode">${item.profile}</span>: ${item.duration} dk`;
        list.appendChild(div);
    });
}

function clearStats() {
    const message = languages[currentLanguage].confirmClearHistory;
    if (confirm(message)) {
        history = [];
        localStorage.setItem('pomo_history', JSON.stringify(history));
        renderStats();
    }
}

function loadProfile() {
    const active = document.getElementById('activeProfile').value;
    const s = profiles[active] || profiles.varsayilan;
    document.getElementById('workTime').value = s.work;
    document.getElementById('shortBreak').value = s.short;
    document.getElementById('longBreak').value = s.long;
    const textarea = document.getElementById('workNotes');
    if (textarea) {
        textarea.value = profileNotes[active] || '';
    }
    setTimer('work');
}

function saveProfileSettings() {
    const active = document.getElementById('activeProfile').value;
    profiles[active] = {
        work: parseInt(document.getElementById('workTime').value) || 25,
        short: parseInt(document.getElementById('shortBreak').value) || 5,
        long: parseInt(document.getElementById('longBreak').value) || 15
    };
    localStorage.setItem('pomo_profiles', JSON.stringify(profiles));
    setTimer(currentMode);
}

function createNewProfile() {
    const promptText = languages[currentLanguage].newProfilePrompt;
    const name = prompt(promptText);
    if (name && !profiles[name]) {
        profiles[name] = { work: 25, short: 5, long: 15 };
        localStorage.setItem('pomo_profiles', JSON.stringify(profiles));
        updateProfileList();
        document.getElementById('activeProfile').value = name;
        loadProfile();
    }
}

function updateProfileList() {
    const select = document.getElementById('activeProfile');
    if (!select) return;
    select.innerHTML = '';
    Object.keys(profiles).forEach(p => {
        const opt = document.createElement('option');
        opt.value = p;
        opt.innerText = p === 'varsayilan' ? languages[currentLanguage].defaultProfile : p;
        select.appendChild(opt);
    });
}

window.setTimer = function(mode) {
    currentMode = mode;
    const id = mode === 'work' ? 'workTime' : mode === 'short' ? 'shortBreak' : 'longBreak';
    timeLeft = parseInt(document.getElementById(id).value) * 60 || 0;
    updateDisplay();
    updateModeButtons();
};

function updateDisplay() {
    const m = Math.floor(timeLeft / 60);
    const s = timeLeft % 60;
    const timeString = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    document.getElementById('timer').textContent = timeString;
    document.title = `${timeString} - Pomodoro`;
}

function updateModeButtons() {
    document.querySelectorAll('.mode-buttons button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === currentMode);
    });
}

function syncCurrentModeInput() {
    const inputId = currentMode === 'work' ? 'workTime' : currentMode === 'short' ? 'shortBreak' : 'longBreak';
    const inputField = document.getElementById(inputId);
    if (inputField) {
        inputField.value = Math.ceil(timeLeft / 60);
    }
}

function addExtra(mins) {
    timeLeft += mins * 60;
    syncCurrentModeInput();
    if (isRunning) {
        timerWorker.postMessage({ action: 'addTime', amount: mins * 60 });
    }
    updateDisplay();
}

window.addExtra = addExtra;
window.addExtraTime = addExtra;

function updateStartButtonLabel() {
    const startBtn = document.getElementById('start');
    if (!startBtn) return;
    const lang = languages[currentLanguage];
    startBtn.textContent = isRunning ? lang.stop : lang.start;
}

document.getElementById('start').onclick = () => {
    if (!isRunning) {
        timerEnd = Date.now() + timeLeft * 1000;
        timerWorker.postMessage({ action: 'start', time: timeLeft, endTime: timerEnd });
        isRunning = true;
    } else {
        timerWorker.postMessage({ action: 'stop' });
        isRunning = false;
        timerEnd = null;
    }
    updateStartButtonLabel();
};

document.getElementById('reset').onclick = () => {
    timerWorker.postMessage({ action: 'stop' });
    isRunning = false;
    timerEnd = null;
    updateStartButtonLabel();
    setTimer(currentMode);
};

timerWorker.onmessage = (e) => {
    if (e.data.action === 'tick') {
        timeLeft = e.data.timeLeft;
        updateDisplay();
    }
    if (e.data.action === 'expired') {
        timerEnd = null;
        if (currentMode === 'work') {
            const now = new Date();
            history.push({
                date: `${now.getDate()}/${now.getMonth() + 1} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
                profile: document.getElementById('activeProfile').value,
                duration: document.getElementById('workTime').value
            });
            localStorage.setItem('pomo_history', JSON.stringify(history));
        }
        isRunning = false;
        updateStartButtonLabel();
        notifySessionComplete();
        renderStats();
    }
};

window.addEventListener('DOMContentLoaded', () => {
    // Set language
    document.getElementById('languageSelect').value = currentLanguage;
    applyLanguage();

    updateProfileList();
    loadProfile();
    renderStats();
    renderTodo();
    updateModeButtons();

    // Tab navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.getAttribute('data-tab');
            switchTab(tab);
        });
    });

    // Todo input enter
    const todoInput = document.getElementById('todoInput');
    if (todoInput) {
        todoInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addTodo();
            }
        });
    }
});

const noteArea = document.getElementById('workNotes');
if (noteArea) {
    noteArea.oninput = (e) => {
        const active = document.getElementById('activeProfile').value;
        profileNotes[active] = e.target.value;
        localStorage.setItem('pomo_profile_notes', JSON.stringify(profileNotes));
    };
}
