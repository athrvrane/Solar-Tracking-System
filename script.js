/* ============================================
   SOLAR TRACKING SYSTEM - SMART DASHBOARD
   Real-time simulation with smooth animations
   ============================================ */

// ========== DOM ELEMENTS ==========
const elements = {
    energyValue: document.getElementById('energyValue'),
    voltage: document.getElementById('voltage'),
    intensity: document.getElementById('intensity'),
    angle: document.getElementById('angle'),
    power: document.getElementById('power'),
    leftValue: document.getElementById('leftValue'),
    rightValue: document.getElementById('rightValue'),
    leftFill: document.getElementById('leftFill'),
    rightFill: document.getElementById('rightFill'),
    angleDisplay: document.getElementById('angleDisplay'),
    angleFill: document.getElementById('angleFill'),
    angleMarker: document.getElementById('angleMarker'),
    balanceText: document.getElementById('balanceText'),
    ldrDiff: document.getElementById('ldrDiff'),
    timestamp: document.getElementById('timestamp'),
    efficiencyText: document.querySelector('.efficiency-text'),
    ringSvg: document.querySelector('.ring-svg circle:last-child')
};

// ========== STATE VARIABLES ==========
let currentData = {
    voltage: 0,
    intensity: 0,
    angle: 90,
    power: 0,
    energy: 0,
    leftLDR: 0,
    rightLDR: 0
};

let animationFrame = null;

// ========== TIME-BASED SUN SIMULATION ==========
function getSunPosition() {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();
    const timeDecimal = hours + minutes / 60 + seconds / 3600;
    
    // Sun rises at 6:00 AM, peaks at 12:30 PM, sets at 6:30 PM
    let sunFactor = 0;
    let angleTarget = 90; // 90° = center (facing south in northern hemisphere)
    
    if (timeDecimal >= 6 && timeDecimal <= 18.5) {
        // Peak at solar noon (12:30 = 12.5)
        const peakTime = 12.5;
        const totalDuration = 12.5; // 6am to 6:30pm = 12.5 hours
        
        // Calculate sun intensity (bell curve)
        const offset = Math.abs(timeDecimal - peakTime);
        sunFactor = Math.max(0, 1 - (offset / (totalDuration / 2)) ** 1.5);
        
        // Calculate panel angle (0° = East, 90° = South, 180° = West)
        // Sun moves from East (-90°) to West (+90°) relative to South
        const sunAngle = -90 + ((timeDecimal - 6) / 12.5) * 180;
        angleTarget = 90 + sunAngle * 0.6; // Convert to 0-180 range
    } else if (timeDecimal < 6) {
        sunFactor = 0; // Night
        angleTarget = 90; // Reset to center
    } else {
        sunFactor = 0; // Night after sunset
        angleTarget = 90;
    }
    
    // Clamp angle
    angleTarget = Math.min(180, Math.max(0, angleTarget));
    
    return { sunFactor, angleTarget, timeDecimal };
}

// ========== UPDATE METRICS BASED ON SUN ==========
function calculateMetrics() {
    const { sunFactor, angleTarget, timeDecimal } = getSunPosition();
    
    // Smooth panel movement (damping)
    const angleDiff = angleTarget - currentData.angle;
    currentData.angle += angleDiff * 0.12;
    currentData.angle = Math.min(180, Math.max(0, currentData.angle));
    
    // Calculate sun intensity (W/m²) - max 1000 W/m²
    let intensity = 0;
    if (sunFactor > 0) {
        // Add some natural variation (±5%)
        const variation = 0.95 + Math.sin(timeDecimal * Math.PI * 2) * 0.05;
        intensity = Math.floor(sunFactor * 1000 * variation);
        intensity = Math.min(980, Math.max(0, intensity));
    }
    
    // Calculate voltage (V) - 12V at night, up to 22V at peak
    const voltage = 12 + (intensity / 1000) * 10;
    
    // Calculate power (W) - panel efficiency affected by angle alignment
    const alignmentFactor = 1 - Math.abs(currentData.angle - angleTarget) / 180;
    const power = Math.floor(intensity * 0.18 * (0.7 + alignmentFactor * 0.3));
    
    // Calculate energy (kWh) - accumulate over time
    if (intensity > 50) {
        currentData.energy += (power / 1000) * (1 / 360); // Increment slowly
        currentData.energy = Math.min(12, currentData.energy);
    }
    
    // Simulate LDR values based on panel angle and intensity
    // Left LDR gets more light when angle < 90 (facing East)
    // Right LDR gets more light when angle > 90 (facing West)
    const angleNormalized = currentData.angle / 180; // 0 = East, 0.5 = Center, 1 = West
    const maxLDR = Math.min(950, Math.floor(500 + intensity * 0.5));
    const minLDR = Math.max(20, Math.floor(50 - intensity * 0.05));
    
    if (angleNormalized < 0.5) {
        // Facing East - Left LDR stronger
        const factor = (0.5 - angleNormalized) / 0.5;
        currentData.leftLDR = Math.floor(minLDR + (maxLDR - minLDR) * (0.6 + factor * 0.4));
        currentData.rightLDR = Math.floor(minLDR + (maxLDR - minLDR) * (0.4 - factor * 0.3));
    } else {
        // Facing West - Right LDR stronger
        const factor = (angleNormalized - 0.5) / 0.5;
        currentData.rightLDR = Math.floor(minLDR + (maxLDR - minLDR) * (0.6 + factor * 0.4));
        currentData.leftLDR = Math.floor(minLDR + (maxLDR - minLDR) * (0.4 - factor * 0.3));
    }
    
    // Ensure values stay in valid range
    currentData.leftLDR = Math.min(1023, Math.max(0, currentData.leftLDR));
    currentData.rightLDR = Math.min(1023, Math.max(0, currentData.rightLDR));
    
    // If intensity is very low (night), LDRs are similar
    if (intensity < 50) {
        currentData.leftLDR = 30 + Math.floor(Math.random() * 20);
        currentData.rightLDR = 30 + Math.floor(Math.random() * 20);
    }
    
    return {
        voltage: voltage.toFixed(1),
        intensity: intensity,
        angle: Math.floor(currentData.angle),
        power: power,
        energy: currentData.energy.toFixed(2),
        leftLDR: currentData.leftLDR,
        rightLDR: currentData.rightLDR,
        angleTarget: Math.floor(angleTarget),
        sunFactor: sunFactor
    };
}

// ========== ANIMATE VALUE (Your original function - IMPROVED) ==========
function animateValue(elementId, start, end, duration, suffix = "") {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const range = end - start;
    const startTime = performance.now();
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        let progress = Math.min(1, elapsed / duration);
        // Easing function for smooth animation
        const easeOutCubic = 1 - Math.pow(1 - progress, 3);
        const currentValue = start + (range * easeOutCubic);
        element.innerText = currentValue.toFixed(1) + suffix;
        
        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }
    
    requestAnimationFrame(update);
}

// ========== UPDATE DOM WITH SMOOTH TRANSITIONS ==========
let lastDisplayValues = {};

function updateDashboard() {
    const data = calculateMetrics();
    
    // Function to update with optional animation
    const updateElement = (id, newValue, suffix = "") => {
        const el = document.getElementById(id);
        if (el && lastDisplayValues[id] !== newValue) {
            // Add a subtle scale flash effect
            el.style.transform = 'scale(1.05)';
            setTimeout(() => {
                if (el) el.style.transform = '';
            }, 150);
            
            if (typeof newValue === 'number') {
                el.innerText = newValue + suffix;
            } else {
                el.innerText = newValue;
            }
            lastDisplayValues[id] = newValue;
        }
    };
    
    // Update all numeric displays
    updateElement('energyValue', data.energy, '');
    updateElement('voltage', data.voltage, '');
    updateElement('intensity', data.intensity, '');
    updateElement('angle', data.angle, '');
    updateElement('power', data.power, '');
    updateElement('leftValue', data.leftLDR, '');
    updateElement('rightValue', data.rightLDR, '');
    
    // Update LDR fill bars
    const leftPercent = (data.leftLDR / 1023) * 100;
    const rightPercent = (data.rightLDR / 1023) * 100;
    if (elements.leftFill) elements.leftFill.style.width = leftPercent + '%';
    if (elements.rightFill) elements.rightFill.style.width = rightPercent + '%';
    
    // Update angle display and visual
    if (elements.angleDisplay) elements.angleDisplay.innerText = data.angle;
    if (elements.angleFill) {
        const anglePercent = (data.angle / 180) * 100;
        elements.angleFill.style.width = anglePercent + '%';
    }
    if (elements.angleMarker) {
        const markerPercent = (data.angle / 180) * 100;
        elements.angleMarker.style.left = `calc(${markerPercent}% - 5px)`;
    }
    
    // Rotate panel visual
    const panelSurface = document.getElementById('panelSurface');
    if (panelSurface) {
        const rotation = (data.angle - 90) * 0.6;
        panelSurface.style.transform = `rotate(${rotation}deg)`;
    }
    
    // Update balance indicator
    const diff = Math.abs(data.leftLDR - data.rightLDR);
    if (elements.balanceText) {
        if (diff < 50) {
            elements.balanceText.innerHTML = '<span class="balance-icon">⚖️</span> Sensors balanced - Optimal alignment';
            elements.balanceText.style.background = 'rgba(34, 197, 94, 0.15)';
        } else if (data.leftLDR > data.rightLDR) {
            elements.balanceText.innerHTML = '<span class="balance-icon">⬅️</span> Left sensor brighter - Rotating panel LEFT';
            elements.balanceText.style.background = 'rgba(255, 140, 0, 0.15)';
        } else {
            elements.balanceText.innerHTML = '<span class="balance-icon">➡️</span> Right sensor brighter - Rotating panel RIGHT';
            elements.balanceText.style.background = 'rgba(255, 140, 0, 0.15)';
        }
    }
    
    // Update LDR difference display
    if (elements.ldrDiff) {
        elements.ldrDiff.innerHTML = `Difference: <span style="color: #FFB347; font-weight: 600;">${diff}</span> units`;
    }
    
    // Update efficiency ring
    const efficiency = Math.min(98, Math.floor(65 + (data.intensity / 1000) * 33));
    if (elements.efficiencyText) elements.efficiencyText.innerText = efficiency + '%';
    
    // Update ring SVG dashoffset (circumference = 2 * PI * 42 = 264)
    const ringCircle = document.querySelector('.ring-svg circle:last-child');
    if (ringCircle) {
        const circumference = 264;
        const offset = circumference - (efficiency / 100) * circumference;
        ringCircle.style.strokeDashoffset = offset;
    }
    
    // Update timestamp
    if (elements.timestamp) {
        const now = new Date();
        elements.timestamp.innerText = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
    
    return data;
}

// ========== CHART SETUP (Your original - IMPROVED) ==========
const chartLabels = ["06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00"];
let chartDataPoints = [12, 45, 98, 142, 138, 89, 34];

const chart = new Chart(document.getElementById("powerChart"), {
    type: "line",
    data: {
        labels: chartLabels,
        datasets: [{
            label: "Power Output (Watts)",
            data: chartDataPoints,
            borderColor: "#FFB347",
            backgroundColor: "rgba(255, 179, 71, 0.05)",
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: "#FF8C00",
            pointBorderColor: "#ffffff",
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 7,
            pointHoverBackgroundColor: "#FFD89B"
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: true,
        animation: {
            duration: 1000,
            easing: "easeOutQuart"
        },
        plugins: {
            legend: {
                display: true,
                position: 'top',
                labels: {
                    color: '#ffffff',
                    font: { size: 11, family: "'Plus Jakarta Sans', sans-serif" }
                }
            },
            tooltip: {
                backgroundColor: 'rgba(0,0,0,0.8)',
                titleColor: '#FFB347',
                bodyColor: '#fff',
                borderColor: '#FFB347',
                borderWidth: 1
            }
        },
        scales: {
            x: {
                grid: { color: "rgba(255,255,255,0.08)" },
                ticks: { color: "#ffffff", font: { size: 10 } }
            },
            y: {
                grid: { color: "rgba(255,255,255,0.08)" },
                ticks: { color: "#ffffff", font: { size: 10 } },
                title: {
                    display: true,
                    text: "Watts (W)",
                    color: "rgba(255,255,255,0.6)",
                    font: { size: 10 }
                }
            }
        }
    }
});

// ========== UPDATE CHART WITH ROLLING DATA ==========
function updateChart(currentPower) {
    // Add new data point
    chartDataPoints.push(currentPower);
    // Remove oldest
    chartDataPoints.shift();
    
    // Update chart smoothly
    chart.data.datasets[0].data = chartDataPoints;
    chart.update('none'); // 'none' disables animation for smoother real-time updates
}

// ========== REFRESH BUTTON ==========
const refreshBtn = document.getElementById('refreshBtn');
if (refreshBtn) {
    refreshBtn.addEventListener('click', function() {
        // Force an immediate update
        const data = updateDashboard();
        updateChart(data.power);
        
        // Button animation
        this.style.transform = 'rotate(360deg)';
        setTimeout(() => {
            if (this) this.style.transform = '';
        }, 300);
    });
}

// ========== LAST UPDATED FUNCTION (Your original) ==========
function updateLastUpdated() {
    const now = new Date();
    const lastUpdatedSpan = document.getElementById("lastUpdated");
    if (lastUpdatedSpan) {
        lastUpdatedSpan.innerText = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
}

// ========== INITIAL ANIMATIONS (Your original style) ==========
function runInitialAnimations() {
    // Animate voltage from 0 to starting value
    animateValue("voltage", 0, 17.4, 1200, "");
    
    // Animate intensity from 0 to starting value
    animateValue("intensity", 0, 892, 1200, "");
    
    // Animate power from 0 to starting value
    animateValue("power", 0, 142, 1200, "");
    
    // Animate energy from 0 to starting value
    animateValue("energyValue", 0, 6.42, 1500, "");
}

// ========== MAIN LOOP ==========
let lastPowerValue = 0;

function mainLoop() {
    const data = updateDashboard();
    updateLastUpdated();
    
    // Update chart when power changes significantly
    if (Math.abs(data.power - lastPowerValue) > 2) {
        updateChart(data.power);
        lastPowerValue = data.power;
    }
    
    requestAnimationFrame(() => {
        setTimeout(mainLoop, 2000); // Update every 2 seconds
    });
}

// ========== PAGE LOAD ANIMATION ==========
window.addEventListener('load', () => {
    // Run initial animations
    runInitialAnimations();
    
    // Fade-in animation for cards
    const cards = document.querySelectorAll('.metric-card, .energy-card, .panel-visual-card, .sensor-card, .chart-card');
    cards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        setTimeout(() => {
            card.style.transition = 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, index * 80);
    });
    
    // Start main loop after 500ms
    setTimeout(() => {
        mainLoop();
    }, 500);
});

// ========== EXPORT FOR DEBUG (Optional) ==========
console.log('SolarTrack Dashboard Loaded! ☀️');