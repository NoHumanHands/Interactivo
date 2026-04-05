const CONFIG = {
    updateInterval: 1000,
    maxDataPoints: 60,
    detectionThreshold: 6,
};

const state = {
    tempZ1: 165,
    tempZ2: 178,
    tempZ3: 185,
    pressure: 95,
    rpm: 75,
    current: 65,
    history: {
        tempZ1: [165],
        pressure: [95],
        current: [65],
        timestamps: [new Date()],
    },
    trendCountZ1: 0,
    trendCountPressure: 0,
    trendCountCurrent: 0,
    riskScore: 0,
    retainedEvidence: 0,
    isAnomalous: false,
    hasTriggeredSequence: false,
    faultStage: 'normal',
    cycle: 0,
};

const DOM = {
    tempZ1: document.getElementById('tempZ1'),
    tempZ2: document.getElementById('tempZ2'),
    tempZ3: document.getElementById('tempZ3'),
    tempZ1Val: document.getElementById('tempZ1Val'),
    pressureVal: document.getElementById('pressureVal'),
    rpmVal: document.getElementById('rpmVal'),
    currentVal: document.getElementById('currentVal'),
    tempZ1Bar: document.getElementById('tempZ1Bar'),
    pressureBar: document.getElementById('pressureBar'),
    rpmBar: document.getElementById('rpmBar'),
    currentBar: document.getElementById('currentBar'),
    riskScore: document.getElementById('riskScore'),
    riskFill: document.getElementById('riskFill'),
    zona1: document.getElementById('zona1'),
    phiState: document.getElementById('phiState'),
    phiAnalysis: document.getElementById('phiAnalysis'),
    phiInterpretation: document.getElementById('phiInterpretation'),
    phiExplanation: document.getElementById('phiExplanation'),
    phiMessages: document.getElementById('phiMessages'),
    predictionText: document.getElementById('predictionText'),
    predictionBadge: document.getElementById('predictionBadge'),
    logContent: document.getElementById('logContent'),
    overlayNotice: document.getElementById('overlayNotice'),
    overlayPattern: document.getElementById('overlayPattern'),
    overlayClosure: document.getElementById('overlayClosure'),
    timestamp: document.getElementById('timestamp'),
    resetButton: document.getElementById('resetButton'),
};

let chart = null;
let updateLoop = null;
let sequenceTimeouts = [];

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function jitter(amount) {
    return (Math.random() - 0.5) * amount;
}

function getTime() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
}

function createAnalyzingMarkup() {
    return `
        <div class="analyzing-animation">
            <span class="dot"></span><span class="dot"></span><span class="dot"></span>
        </div>
        Analizando...
    `;
}

function initChart() {
    const ctx = document.getElementById('realtimeChart');
    if (!ctx) return;

    if (chart) chart.destroy();

    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Temp Z1 (C)',
                    data: [],
                    borderColor: '#ffaa00',
                    backgroundColor: 'rgba(255, 170, 0, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 2,
                    pointBackgroundColor: '#ffaa00',
                    yAxisID: 'y',
                },
                {
                    label: 'Presion (bar)',
                    data: [],
                    borderColor: '#00d4ff',
                    backgroundColor: 'rgba(0, 212, 255, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 2,
                    pointBackgroundColor: '#00d4ff',
                    yAxisID: 'y1',
                },
                {
                    label: 'Consumo (A)',
                    data: [],
                    borderColor: '#00ff88',
                    backgroundColor: 'rgba(0, 255, 136, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 2,
                    pointBackgroundColor: '#00ff88',
                    yAxisID: 'y2',
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    labels: {
                        color: '#e8eef5',
                        font: { size: 10, weight: '600' },
                        usePointStyle: true,
                        padding: 10,
                    },
                },
                tooltip: {
                    backgroundColor: 'rgba(10, 14, 19, 0.95)',
                    titleColor: '#00d4ff',
                    bodyColor: '#e8eef5',
                    borderColor: '#00d4ff',
                    borderWidth: 1,
                    padding: 6,
                },
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false },
                    ticks: { color: '#6b7a94', font: { size: 9 } },
                },
                y: {
                    position: 'left',
                    grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false },
                    ticks: { color: '#6b7a94', font: { size: 9 } },
                },
                y1: {
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    ticks: { color: '#6b7a94', font: { size: 9 } },
                },
                y2: {
                    position: 'right',
                    offset: true,
                    grid: { drawOnChartArea: false },
                    ticks: { color: '#6b7a94', font: { size: 9 } },
                },
            },
        },
    });

    updateChart();
}

function simulateProcess() {
    const faultAge = Math.max(0, state.cycle - 10);
    const drift = clamp(faultAge / 42, 0, 1);
    const currentDelay = clamp((faultAge - 7) / 18, 0, 1);
    const pressureDelay = clamp((faultAge - 12) / 24, 0, 1);
    const oscillation = Math.sin(state.cycle / 4.1);

    if (faultAge === 0) {
        state.faultStage = 'incipient';
    } else if (drift < 0.36) {
        state.faultStage = 'incipient';
    } else if (drift < 0.74) {
        state.faultStage = 'correlated';
    } else {
        state.faultStage = 'precursor';
    }

    const targets = {
        tempZ1: 165 + drift * 6.4,
        tempZ2: 178 + drift * 0.4 + jitter(0.05),
        tempZ3: 185 + drift * 0.22 + jitter(0.04),
        pressure: 95 + pressureDelay * 2.7 + oscillation * pressureDelay * 0.48,
        rpm: 75 - drift * 0.75 + jitter(0.05),
        current: 65 + currentDelay * 3.6 + Math.max(0, oscillation) * currentDelay * 0.28,
    };

    state.tempZ1 += (targets.tempZ1 - state.tempZ1) * 0.11 + 0.016 + jitter(0.04);
    state.tempZ2 += (targets.tempZ2 - state.tempZ2) * 0.14 + jitter(0.04);
    state.tempZ3 += (targets.tempZ3 - state.tempZ3) * 0.14 + jitter(0.035);
    state.pressure += (targets.pressure - state.pressure) * 0.11 + jitter(0.07);
    state.rpm += (targets.rpm - state.rpm) * 0.14 + jitter(0.07);
    state.current += (targets.current - state.current) * 0.11 + jitter(0.05);

    state.tempZ1 = clamp(state.tempZ1, 160, 220);
    state.tempZ2 = clamp(state.tempZ2, 170, 210);
    state.tempZ3 = clamp(state.tempZ3, 175, 215);
    state.pressure = clamp(state.pressure, 88, 150);
    state.rpm = clamp(state.rpm, 68, 82);
    state.current = clamp(state.current, 60, 120);
}

function detect109PHI() {
    if (state.history.tempZ1.length < 12) return;

    const recentZ1 = state.history.tempZ1.slice(-10);
    const recentPres = state.history.pressure.slice(-10);
    const recentCur = state.history.current.slice(-10);

    const z1Delta = recentZ1.at(-1) - recentZ1[0];
    const pressureDelta = recentPres.at(-1) - recentPres[0];
    const currentDelta = recentCur.at(-1) - recentCur[0];
    const pressureSpread = Math.max(...recentPres) - Math.min(...recentPres);

    if (z1Delta > 0.72) state.trendCountZ1++;
    else state.trendCountZ1 = Math.max(0, state.trendCountZ1 - 1);

    if (pressureDelta > 0.38 || pressureSpread > 0.82) state.trendCountPressure++;
    else state.trendCountPressure = Math.max(0, state.trendCountPressure - 1);

    if (currentDelta > 0.34) state.trendCountCurrent++;
    else state.trendCountCurrent = Math.max(0, state.trendCountCurrent - 1);

    const weightedRisk =
        state.trendCountZ1 * 3 +
        state.trendCountPressure * 2 +
        state.trendCountCurrent * 2;

    const patternDetected =
        state.trendCountZ1 >= CONFIG.detectionThreshold &&
        state.trendCountPressure >= CONFIG.detectionThreshold &&
        state.trendCountCurrent >= CONFIG.detectionThreshold;

    const liveRisk = clamp(Math.round(weightedRisk), 0, 100);

    if (patternDetected) {
        state.retainedEvidence = Math.max(state.retainedEvidence, Math.max(58, liveRisk));
    } else if (state.retainedEvidence > 0) {
        state.retainedEvidence = Math.max(0, state.retainedEvidence - 0.35);
    }

    state.riskScore = Math.max(liveRisk, Math.round(state.retainedEvidence));

    if (patternDetected && !state.isAnomalous) {
        state.isAnomalous = true;
        triggerAnomalySequence();
    }

    updatePHIDisplay();
}

function scheduleTimeout(callback, delay) {
    const id = setTimeout(callback, delay);
    sequenceTimeouts.push(id);
}

function triggerAnomalySequence() {
    if (state.hasTriggeredSequence) return;
    state.hasTriggeredSequence = true;

    console.log('ANOMALIA DETECTADA');

    scheduleTimeout(() => {
        DOM.overlayNotice.classList.remove('hidden');
        addLog('Patron anomalo detectado', 'critical');
    }, 2000);

    scheduleTimeout(() => {
        DOM.overlayNotice.classList.add('hidden');
    }, 5000);

    scheduleTimeout(() => {
        highlightZone1();
        DOM.overlayPattern.classList.remove('hidden');
        addPHIMessage('Patron anomalo identificado: incremento sostenido en zona 1', 'critical');
        addLog('Correlacion multivariable detectada', 'critical');
    }, 6000);

    scheduleTimeout(() => {
        DOM.overlayPattern.classList.add('hidden');
    }, 9000);

    scheduleTimeout(() => {
        addPHIInterpretation('Posible obstruccion parcial o degradacion del material');
        addPHIMessage('Posible obstruccion parcial o degradacion del material', 'critical');
        addLog('Condicion precursora: obstruccion de material', 'critical');
    }, 9200);

    scheduleTimeout(() => {
        DOM.overlayClosure.classList.remove('hidden');
    }, 13000);

    scheduleTimeout(() => {
        DOM.overlayClosure.classList.add('hidden');
        addPHIMessage('ALERTA: Sistema requiere inspeccion en zona 1', 'critical');
        addLog('Alerta enviada a Telegram', 'critical');
    }, 16000);
}

function updateMetrics() {
    DOM.tempZ1.textContent = `${Math.round(state.tempZ1)}C`;
    DOM.tempZ2.textContent = `${Math.round(state.tempZ2)}C`;
    DOM.tempZ3.textContent = `${Math.round(state.tempZ3)}C`;
    DOM.tempZ1Val.textContent = Math.round(state.tempZ1);
    DOM.pressureVal.textContent = Math.round(state.pressure);
    DOM.rpmVal.textContent = Math.round(state.rpm);
    DOM.currentVal.textContent = Math.round(state.current);
    DOM.tempZ1Bar.style.width = `${((state.tempZ1 - 180) / 40) * 100}%`;
    DOM.pressureBar.style.width = `${((state.pressure - 80) / 70) * 100}%`;
    DOM.rpmBar.style.width = `${((state.rpm - 30) / 90) * 100}%`;
    DOM.currentBar.style.width = `${((state.current - 50) / 70) * 100}%`;
    DOM.riskScore.textContent = `${state.riskScore}%`;
    DOM.riskFill.style.width = `${state.riskScore}%`;

    if (state.riskScore > 58) {
        DOM.riskScore.style.color = '#ffaa00';
    } else if (state.riskScore > 28) {
        DOM.riskScore.style.color = '#ffaa00';
    } else {
        DOM.riskScore.style.color = '';
    }
}

function addToHistory() {
    state.history.tempZ1.push(state.tempZ1);
    state.history.pressure.push(state.pressure);
    state.history.current.push(state.current);
    state.history.timestamps.push(new Date());

    if (state.history.tempZ1.length > CONFIG.maxDataPoints) {
        state.history.tempZ1.shift();
        state.history.pressure.shift();
        state.history.current.shift();
        state.history.timestamps.shift();
    }

    updateChart();
}

function updateChart() {
    if (!chart) return;

    const timestamps = state.history.timestamps.map((t) => {
        const h = String(t.getHours()).padStart(2, '0');
        const m = String(t.getMinutes()).padStart(2, '0');
        const s = String(t.getSeconds()).padStart(2, '0');
        return `${h}:${m}:${s}`;
    });

    chart.data.labels = timestamps;
    chart.data.datasets[0].data = state.history.tempZ1;
    chart.data.datasets[1].data = state.history.pressure;
    chart.data.datasets[2].data = state.history.current;
    chart.update('none');
}

function updatePHIDisplay() {
    const badge = DOM.predictionBadge.querySelector('.status-dot');

    if (state.riskScore > 58) {
        DOM.predictionText.textContent = 'Condicion precursora detectada';
        if (badge) badge.classList.add('critical');
    } else if (state.riskScore > 28) {
        DOM.predictionText.textContent = 'Desviacion sutil detectada';
        if (badge) badge.classList.remove('critical');
    } else {
        DOM.predictionText.textContent = 'En monitoreo';
        if (badge) badge.classList.remove('critical');
    }

    if (state.riskScore > 58) {
        DOM.phiState.innerHTML = '<span class="phi-icon">●</span> Correlacion anomala sostenida';
        DOM.phiAnalysis.innerHTML = 'Z1 muestra deriva termica con impacto leve en presion y consumo';
        if (DOM.phiExplanation) {
            DOM.phiExplanation.textContent =
                '109-PHI interpreta que la evidencia de anomalia sigue presente aunque la señal instantanea fluctue: la deriva termica en Z1 ya se correlaciono con carga y presion.';
        }
    } else if (state.riskScore > 28) {
        DOM.phiState.innerHTML = '<span class="phi-icon">●</span> Variacion discreta bajo observacion';
        DOM.phiAnalysis.innerHTML = 'Se observa una deriva termica lenta en Z1 con cambios marginales de carga';
        if (DOM.phiExplanation) {
            DOM.phiExplanation.textContent =
                '109-PHI interpreta una desviacion sutil: Z1 sube lentamente y aparecen pequenas variaciones de consumo y presion que aun pueden pasar desapercibidas para el operador.';
        }
    } else {
        DOM.phiState.innerHTML = '<span class="phi-icon">●</span> Sistema en operacion normal';
        DOM.phiAnalysis.innerHTML = createAnalyzingMarkup();
        if (DOM.phiExplanation) {
            DOM.phiExplanation.textContent =
                '109-PHI compara tendencia termica, carga del motor y estabilidad de presion para diferenciar ruido normal de una condicion precursora real.';
        }
    }
}

function addPHIMessage(text, severity = 'info') {
    const msg = document.createElement('div');
    msg.className = `phi-msg ${severity}`;
    msg.innerHTML = `
        <span class="msg-icon">●</span>
        <span class="msg-text">${text}</span>
    `;
    DOM.phiMessages.appendChild(msg);
    DOM.phiMessages.scrollTop = DOM.phiMessages.scrollHeight;
}

function addPHIInterpretation(text) {
    DOM.phiInterpretation.innerHTML = `
        <span class="phi-icon">!</span>
        ${text}
    `;
}

function highlightZone1() {
    DOM.zona1.classList.add('highlight-critical');

    const svg = document.getElementById('extrusorSVG');
    if (!svg) return;

    const oldPointer = svg.querySelector('#zona-pointer');
    if (oldPointer) oldPointer.remove();

    const ns = 'http://www.w3.org/2000/svg';
    const group = document.createElementNS(ns, 'g');
    group.setAttribute('id', 'zona-pointer');

    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', '260');
    line.setAttribute('y1', '130');
    line.setAttribute('x2', '260');
    line.setAttribute('y2', '90');
    line.setAttribute('stroke', '#ff3b3b');
    line.setAttribute('stroke-width', '4');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('opacity', '0.9');
    line.style.animation = 'bounce 1s ease-in-out infinite';
    group.appendChild(line);

    const text = document.createElementNS(ns, 'text');
    text.setAttribute('x', '260');
    text.setAttribute('y', '70');
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '16');
    text.setAttribute('font-weight', 'bold');
    text.setAttribute('fill', '#ff3b3b');
    text.textContent = '! Z1';
    group.appendChild(text);

    svg.appendChild(group);

    const style = document.createElement('style');
    style.textContent = `
        @keyframes bounce {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-10px); }
        }
    `;
    document.head.appendChild(style);
}

function addLog(msg, severity = 'info') {
    const entry = document.createElement('div');
    entry.className = `log-entry ${severity}`;
    entry.innerHTML = `
        <span class="log-time">${getTime()}</span>
        <span class="log-msg">${msg}</span>
    `;
    DOM.logContent.appendChild(entry);
    DOM.logContent.scrollTop = DOM.logContent.scrollHeight;
}

function updateTimestamp() {
    DOM.timestamp.textContent = getTime();
}

function animateTornillo() {
    const espiras = document.getElementById('tornillo-espiras');
    if (espiras) {
        espiras.style.transform = `translateX(${state.cycle % 25}px)`;
    }
}

function clearSequenceTimeouts() {
    sequenceTimeouts.forEach((timeoutId) => clearTimeout(timeoutId));
    sequenceTimeouts = [];
}

function resetDashboard() {
    clearSequenceTimeouts();

    state.tempZ1 = 165;
    state.tempZ2 = 178;
    state.tempZ3 = 185;
    state.pressure = 95;
    state.rpm = 75;
    state.current = 65;
    state.history = {
        tempZ1: [165],
        pressure: [95],
        current: [65],
        timestamps: [new Date()],
    };
    state.trendCountZ1 = 0;
    state.trendCountPressure = 0;
    state.trendCountCurrent = 0;
    state.riskScore = 0;
    state.retainedEvidence = 0;
    state.isAnomalous = false;
    state.hasTriggeredSequence = false;
    state.faultStage = 'normal';
    state.cycle = 0;

    DOM.overlayNotice.classList.add('hidden');
    DOM.overlayPattern.classList.add('hidden');
    DOM.overlayClosure.classList.add('hidden');
    DOM.zona1.classList.remove('highlight-critical');

    const pointer = document.getElementById('zona-pointer');
    if (pointer) pointer.remove();

    DOM.phiInterpretation.innerHTML = `
        <span class="phi-icon">+</span>
        Comportamiento esperado
    `;
    DOM.phiMessages.innerHTML = `
        <div class="phi-msg info">
            <span class="msg-icon">●</span>
            <span class="msg-text">109-PHI reiniciado</span>
        </div>
    `;
    DOM.logContent.innerHTML = `
        <div class="log-entry info">
            <span class="log-time">${getTime()}</span>
            <span class="log-msg">Demo reiniciada</span>
        </div>
    `;

    updateMetrics();
    updatePHIDisplay();
    updateChart();
    updateTimestamp();
}

function updateUI() {
    state.cycle++;
    simulateProcess();
    updateMetrics();
    addToHistory();
    detect109PHI();
    updateTimestamp();
    animateTornillo();
}

function initialize() {
    console.log('109BYTE SCADA - Sistema iniciado');

    initChart();
    updateMetrics();
    updatePHIDisplay();
    updateTimestamp();

    updateLoop = setInterval(() => {
        updateUI();
    }, CONFIG.updateInterval);

    addLog('Sistema iniciado - 109-PHI activo');

    if (DOM.resetButton) {
        DOM.resetButton.addEventListener('click', resetDashboard);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    initialize();
}
