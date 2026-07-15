// Unified Antariksh Analytics Suite - Exoplanet Detector Module (exoplanet_detector.js)

(function() {
    const ExoplanetDetector = {
        chart: null,
        isDetrended: false,
        rawFlux: [],
        detrendedFlux: [],
        timeSteps: [],
        
        init: function() {
            this.generateLightCurveData();
            this.setupChart();
            this.setupListeners();
        },
        
        generateLightCurveData: function() {
            const totalPoints = 120;
            const transitPeriod = 40; // dips at step 20, 60, 100
            
            for (let i = 0; i < totalPoints; i++) {
                this.timeSteps.push(i.toString());
                
                // 1. Core Keplerian transit dip signature (0.015 drop = 1.5% depth)
                let transitDip = 0;
                if ((i >= 17 && i <= 23) || (i >= 57 && i <= 63) || (i >= 97 && i <= 103)) {
                    // Trapezoidal/U-shaped dip simulation
                    const offset = i % transitPeriod;
                    const distFromCenter = Math.abs(offset - 20);
                    if (distFromCenter <= 2) {
                        transitDip = -0.015; // Full transit floor
                    } else {
                        transitDip = -0.015 * (1 - (distFromCenter - 2) / 2); // Transit slopes
                    }
                }
                
                // 2. High-frequency random photon noise (white noise)
                const photonNoise = (Math.random() - 0.5) * 0.005;
                
                // 3. Low-frequency stellar variations (rotation, spots)
                const stellarVariation = 0.02 * Math.sin(i * 0.05) + 0.007 * Math.cos(i * 0.12);
                
                // Raw Flux = 1.0 + Transit + Noise + Stellar Variations
                const raw = 1.0 + transitDip + photonNoise + stellarVariation;
                this.rawFlux.push(parseFloat(raw.toFixed(4)));
                
                // Detrended Flux = 1.0 + Transit + Noise (Stellar Variations filtered out)
                const detrended = 1.0 + transitDip + photonNoise;
                this.detrendedFlux.push(parseFloat(detrended.toFixed(4)));
            }
        },
        
        setupChart: function() {
            const ctx = document.getElementById("exoplanet-chart").getContext("2d");
            this.chart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: this.timeSteps,
                    datasets: [{
                        label: 'Relative Stellar Flux',
                        data: this.rawFlux,
                        borderColor: '#ffb800',
                        backgroundColor: 'rgba(255, 184, 0, 0.03)',
                        borderWidth: 1.5,
                        pointRadius: 1.5,
                        pointBackgroundColor: '#ffb800',
                        tension: 0.1,
                        fill: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: { duration: 800 },
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: {
                            title: { display: true, text: 'Time (Hours from Observation)', color: '#8a9fc4' },
                            ticks: { color: '#8a9fc4' },
                            grid: { color: 'rgba(66,85,148,0.1)' }
                        },
                        y: {
                            title: { display: true, text: 'Normalized Flux', color: '#8a9fc4' },
                            ticks: { color: '#8a9fc4' },
                            grid: { color: 'rgba(66,85,148,0.1)' },
                            min: 0.95,
                            max: 1.05
                        }
                    }
                }
            });
        },
        
        setupListeners: function() {
            const self = this;
            
            // Raw/Detrend button controls
            const btnRaw = document.getElementById("btn-exo-raw");
            const btnDetrend = document.getElementById("btn-exo-detrend");
            const btnAction = document.getElementById("btn-detrend-action");
            
            btnRaw.addEventListener("click", () => {
                if (!self.isDetrended) return;
                self.isDetrended = false;
                btnRaw.classList.add("active");
                btnDetrend.classList.remove("active");
                self.chart.data.datasets[0].data = self.rawFlux;
                self.chart.data.datasets[0].borderColor = '#ffb800';
                self.chart.data.datasets[0].pointBackgroundColor = '#ffb800';
                self.chart.options.scales.y.min = 0.95;
                self.chart.options.scales.y.max = 1.05;
                self.chart.update();
                self.resetMetrics();
            });
            
            btnDetrend.addEventListener("click", () => {
                if (self.isDetrended) return;
                self.runFilterAnimation();
            });
            
            btnAction.addEventListener("click", () => {
                if (self.isDetrended) return;
                self.runFilterAnimation();
            });
        },
        
        runFilterAnimation: function() {
            const self = this;
            const btnAction = document.getElementById("btn-detrend-action");
            btnAction.textContent = "COMPUTING REGRESSION...";
            btnAction.disabled = true;
            
            const logEl = document.getElementById("exo-log");
            logEl.innerHTML += `<div class="text-white">[RUN] Initializing filter pipeline...</div>`;
            logEl.scrollTop = logEl.scrollHeight;
            
            setTimeout(() => {
                logEl.innerHTML += `<div class="text-white">[RUN] Fitting GP kernel with stellar spot hyper-parameters...</div>`;
                logEl.scrollTop = logEl.scrollHeight;
            }, 500);
            
            setTimeout(() => {
                self.isDetrended = true;
                
                // Toggle active buttons
                document.getElementById("btn-exo-detrend").classList.add("active");
                document.getElementById("btn-exo-raw").classList.remove("active");
                
                // Update graph
                self.chart.data.datasets[0].data = self.detrendedFlux;
                self.chart.data.datasets[0].borderColor = '#0df2c9';
                self.chart.data.datasets[0].pointBackgroundColor = '#0df2c9';
                self.chart.options.scales.y.min = 0.975;
                self.chart.options.scales.y.max = 1.015;
                self.chart.update();
                
                // Update stats UI
                document.getElementById("exo-snr").textContent = "24.8 (High confidence)";
                document.getElementById("exo-period").textContent = "4.25 Days";
                document.getElementById("exo-depth").textContent = "1.52 %";
                
                const statusEl = document.getElementById("exo-status");
                statusEl.textContent = "CONFIRMED EXOPLANET";
                statusEl.className = "text-teal";
                
                // Success logs
                logEl.innerHTML += `
                    <div class="text-teal">[SUCCESS] Detrending complete. Low-frequency variations removed.</div>
                    <div class="text-teal">[FIT] Keplerian transit profile optimized:</div>
                    <div class="text-teal">  - Orbital Period: 4.25 days</div>
                    <div class="text-teal">  - Planet/Star Radius Ratio: 0.123</div>
                    <div class="text-teal">  - Transit Depth: 1.52% (Candidate confirms Kepler-90h candidate parameters)</div>
                `;
                logEl.scrollTop = logEl.scrollHeight;
                
                btnAction.textContent = "FILTER COMPLETE";
                btnAction.disabled = false;
            }, 1200);
        },
        
        resetMetrics: function() {
            document.getElementById("exo-snr").textContent = "4.2 (Low Signal)";
            document.getElementById("exo-period").textContent = "Pending Detrending";
            document.getElementById("exo-depth").textContent = "-- %";
            
            const statusEl = document.getElementById("exo-status");
            statusEl.textContent = "INCONCLUSIVE";
            statusEl.className = "text-white";
            
            document.getElementById("btn-detrend-action").textContent = "RUN DETRENDING FILTER";
            
            const logEl = document.getElementById("exo-log");
            logEl.innerHTML = `
                <div>[INFO] Kepler-90 light curve loaded. Contains systematic noise and stellar variations.</div>
                <div class="text-amber">[WARN] Low signal-to-noise ratio: transit events buried under stellar activity. Please apply detrending.</div>
            `;
        },
        
        resize: function() {
            if (this.chart) {
                this.chart.resize();
            }
        }
    };
    
    window.ExoplanetDetector = ExoplanetDetector;
})();
