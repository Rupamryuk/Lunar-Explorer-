// Unified Antariksh Analytics Suite - Solar Flare Forecast Module (solar_forecast.js)

(function() {
    const SolarForecast = {
        solarChart: null,
        updateInterval: null,
        isFlareTriggered: false,
        flareDecayTimer: null,
        timeLabels: [],
        solexsData: [],
        heliosData: [],
        
        init: function() {
            this.generateInitialData();
            this.setupChart();
            this.setupListeners();
            this.startTelemetryStream();
        },
        
        generateInitialData: function() {
            // Generate 60 data points of past X-ray flux
            for (let i = 60; i >= 0; i--) {
                const t = new Date(Date.now() - i * 10000); // 10s intervals
                this.timeLabels.push(t.toISOString().substring(11, 19));
                
                // SoLEXS Soft X-Ray: baseline around 1e-6 (C-class background)
                const softNoise = (Math.random() - 0.5) * 0.3e-6;
                this.solexsData.push(parseFloat((1.2e-6 + softNoise).toExponential(3)));
                
                // HELIOS Hard X-Ray: baseline around 1e-7
                const hardNoise = (Math.random() - 0.5) * 0.2e-7;
                this.heliosData.push(parseFloat((0.8e-7 + hardNoise).toExponential(3)));
            }
        },
        
        setupChart: function() {
            const ctx = document.getElementById("solar-chart").getContext("2d");
            this.solarChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: this.timeLabels,
                    datasets: [
                        {
                            label: 'SoLEXS Soft X-Ray (W/m²)',
                            data: this.solexsData,
                            borderColor: '#0df2c9',
                            backgroundColor: 'rgba(13, 242, 201, 0.07)',
                            borderWidth: 2,
                            pointRadius: 0,
                            tension: 0.4,
                            fill: true,
                            yAxisID: 'y'
                        },
                        {
                            label: 'HELIOS Hard X-Ray (W/m²)',
                            data: this.heliosData,
                            borderColor: '#ff4a6b',
                            backgroundColor: 'rgba(255, 74, 107, 0.07)',
                            borderWidth: 2,
                            pointRadius: 0,
                            tension: 0.4,
                            fill: true,
                            yAxisID: 'y1'
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: { duration: 200 },
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: {
                            labels: {
                                color: '#8a9fc4',
                                font: { family: "'DM Sans', sans-serif", size: 12 }
                            }
                        },
                        tooltip: {
                            backgroundColor: 'rgba(7,9,19,0.92)',
                            borderColor: 'rgba(66,85,148,0.4)',
                            borderWidth: 1,
                            titleColor: '#e2e8f0',
                            bodyColor: '#8a9fc4'
                        }
                    },
                    scales: {
                        x: {
                            ticks: {
                                color: '#8a9fc4',
                                maxTicksLimit: 10,
                                font: { family: "'Space Mono', monospace", size: 10 }
                            },
                            grid: { color: 'rgba(66,85,148,0.12)' }
                        },
                        y: {
                            type: 'logarithmic',
                            position: 'left',
                            title: {
                                display: true,
                                text: 'Soft X-Ray (W/m²)',
                                color: '#0df2c9',
                                font: { family: "'DM Sans', sans-serif", size: 11 }
                            },
                            ticks: {
                                color: '#0df2c9',
                                font: { family: "'Space Mono', monospace", size: 10 },
                                callback: v => v.toExponential(0)
                            },
                            grid: { color: 'rgba(13,242,201,0.06)' }
                        },
                        y1: {
                            type: 'logarithmic',
                            position: 'right',
                            title: {
                                display: true,
                                text: 'Hard X-Ray (W/m²)',
                                color: '#ff4a6b',
                                font: { family: "'DM Sans', sans-serif", size: 11 }
                            },
                            ticks: {
                                color: '#ff4a6b',
                                font: { family: "'Space Mono', monospace", size: 10 },
                                callback: v => v.toExponential(0)
                            },
                            grid: { display: false }
                        }
                    }
                }
            });
        },
        
        setupListeners: function() {
            document.getElementById("btn-trigger-solar-event").addEventListener("click", () => {
                this.triggerFlareEvent();
            });
        },
        
        startTelemetryStream: function() {
            const self = this;
            this.updateInterval = setInterval(() => {
                if (self.isFlareTriggered) return; // Don't auto-update during simulated flare
                
                const t = new Date();
                self.timeLabels.push(t.toISOString().substring(11, 19));
                self.timeLabels.shift();
                
                // Background flux with small fluctuations
                const softNoise = (Math.random() - 0.5) * 0.4e-6;
                const hardNoise = (Math.random() - 0.5) * 0.15e-7;
                const newSoft = parseFloat((1.2e-6 + softNoise).toExponential(3));
                const newHard = parseFloat((0.8e-7 + hardNoise).toExponential(3));
                
                self.solexsData.push(newSoft);
                self.solexsData.shift();
                self.heliosData.push(newHard);
                self.heliosData.shift();
                
                self.solarChart.update('none'); // no animation for live streaming
                
                // Update live value readouts
                document.getElementById("solexs-value").textContent = `${newSoft} W/m²`;
                document.getElementById("helios-value").textContent = `${newHard} W/m²`;
                
            }, 1500);
        },
        
        triggerFlareEvent: function() {
            if (this.isFlareTriggered) return;
            this.isFlareTriggered = true;
            
            const self = this;
            let step = 0;
            const flareSteps = 25;
            
            // Animate the flare ramp-up and ramp-down over 40 steps
            const flareTimer = setInterval(() => {
                const t = new Date();
                self.timeLabels.push(t.toISOString().substring(11, 19));
                self.timeLabels.shift();
                
                // Bell-curve-shaped flare profile (GOES class M)
                const peakFactor = step < flareSteps
                    ? Math.exp(-Math.pow((step - 15) / 7, 2))  // Rise
                    : Math.exp(-Math.pow((step - 15) / 10, 2)); // Decay
                
                const softFlare = 1.2e-6 + peakFactor * 8e-5; // M-class peak at 1e-4
                const hardFlare = 0.8e-7 + peakFactor * 2e-6; // Hard X-ray lags
                
                self.solexsData.push(parseFloat(softFlare.toExponential(3)));
                self.solexsData.shift();
                self.heliosData.push(parseFloat(hardFlare.toExponential(3)));
                self.heliosData.shift();
                
                self.solarChart.update('none');
                
                // Update live values
                document.getElementById("solexs-value").textContent = `${softFlare.toExponential(3)} W/m²`;
                document.getElementById("helios-value").textContent = `${hardFlare.toExponential(3)} W/m²`;
                
                // Update alert UI at peak
                if (step === 12) {
                    const alertBox = document.getElementById("flare-alert-status");
                    alertBox.innerHTML = `<h4>⚡ CLASS M SOLAR FLARE DETECTED!</h4><p>Precursor heating confirmed on SoLEXS. HELIOS hard X-ray impulsive phase imminent. 15-minute satellite warning triggered.</p>`;
                    alertBox.classList.add("alert-trigger");
                    
                    // Update probabilities
                    self.setProbability("c", 72, "fill-amber");
                    self.setProbability("m", 55, "fill-amber");
                    self.setProbability("x", 12, "fill-red");
                }
                
                step++;
                
                if (step >= 40) {
                    clearInterval(flareTimer);
                    
                    // Recover alert state after flare
                    setTimeout(() => {
                        const alertBox = document.getElementById("flare-alert-status");
                        alertBox.innerHTML = `<h4 class="text-teal">FLARE SUBSIDED</h4><p>Solar flux returning to background levels. All-clear status in approximately 30 minutes.</p>`;
                        alertBox.classList.remove("alert-trigger");
                        
                        self.setProbability("c", 28, "fill-teal");
                        self.setProbability("m", 8, "fill-amber");
                        self.setProbability("x", 2, "fill-red");
                        
                        self.isFlareTriggered = false;
                        document.getElementById("btn-trigger-solar-event").textContent = "SIMULATE SOLAR FLARE EVENT";
                        document.getElementById("btn-trigger-solar-event").disabled = false;
                    }, 3000);
                }
            }, 400);
            
            document.getElementById("btn-trigger-solar-event").textContent = "FLARE SIMULATING...";
            document.getElementById("btn-trigger-solar-event").disabled = true;
        },
        
        setProbability: function(cls, percent, barClass) {
            const bar = document.getElementById(`bar-${cls}`);
            const label = document.getElementById(`prob-${cls}`);
            bar.style.width = `${percent}%`;
            bar.className = `progress-fill ${barClass}`;
            label.textContent = `${percent}%`;
        },
        
        resize: function() {
            if (this.solarChart) {
                this.solarChart.resize();
            }
        }
    };
    
    window.SolarForecast = SolarForecast;
})();
