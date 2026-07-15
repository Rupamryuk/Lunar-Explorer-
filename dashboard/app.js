// Unified Antariksh Analytics Suite - Main Controller (app.js)

document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

function initApp() {
    // 1. Live Clock UTC Ticker
    startClock();
    
    // 2. Initialize the Lunar Planner module
    if (window.LunarPlanner) window.LunarPlanner.init();
}

function startClock() {
    const clockEl = document.getElementById("live-clock");
    if (!clockEl) return;
    
    function updateClock() {
        const now = new Date();
        const utcStr = now.toISOString().replace('T', ' ').substring(0, 19);
        clockEl.textContent = "UTC " + utcStr.substring(11, 19);
    }
    
    updateClock();
    setInterval(updateClock, 1000);
}

