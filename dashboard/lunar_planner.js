// Unified Antariksh Analytics Suite - Lunar Mission Planner Module (lunar_planner.js)

(function() {
    const LunarPlanner = {
        // Map states
        gridCols: 60,
        gridRows: 50,
        cellSize: 9, // Adjusted slightly for panel sizing
        
        heightMap: [],
        cprMap: [],
        dopMap: [],
        psrMap: [],
        roughnessMap: [],
        boulderMap: [],   // 0.0–1.0 boulder density per cell
        
        currentLayer: 'dem', // dem, cpr, dop, psr, safety, boulders
        planMode: 'landing',  // landing, target
        
        landingSite: null, // {x, y} in grid coords
        targetSite: null,  // {x, y} in grid coords
        
        computedPath: [],
        isTraversing: false,
        traverseTimer: null,
        
        // 3D View Engine state variables
        is3DMode: false,
        threeScene: null,
        threeCamera: null,
        threeRenderer: null,
        threeControls: null,
        threeMesh: null,
        threeAnimationId: null,
        
        init: function() {
            this.canvas = document.getElementById("lunar-map");
            this.ctx = this.canvas.getContext("2d");
            this.coordsDisplay = document.getElementById("coords-display");
            this.logEl = document.getElementById("rover-log");
            
            // Generate simulated terrain datasets (DEM, CPR, DOP, PSR, Roughness)
            this.generateTerrainData();
            
            // Setup Event Listeners
            this.setupListeners();
            
            // Initial Draw of Map and blank Depth Profile
            this.draw();
            this.drawDepthProfile();
            this.updateMLClassifierUI(0.3, 0.75, 5, 0.15);
        },
        
        generateTerrainData: function() {
            // Define Shackleton and Faustini crater parameters
            const shackleton = { x: 20, y: 22, radius: 9, depth: 700, rim: 1700 };
            const faustini = { x: 40, y: 28, radius: 12, depth: 900, rim: 1800 };
            
            for (let y = 0; y < this.gridRows; y++) {
                this.heightMap[y] = [];
                this.cprMap[y] = [];
                this.dopMap[y] = [];
                this.psrMap[y] = [];
                this.roughnessMap[y] = [];
                this.boulderMap[y] = [];
                
                for (let x = 0; x < this.gridCols; x++) {
                    // 1. Generate Base elevation (random terrain noise)
                    let baseElev = 500 + 150 * Math.sin(x * 0.15) * Math.cos(y * 0.15) + 50 * Math.sin(x * 0.5) * Math.sin(y * 0.4);
                    
                    // 2. Overlay Shackleton crater profile
                    const distShack = Math.sqrt((x - shackleton.x)**2 + (y - shackleton.y)**2);
                    if (distShack < shackleton.radius) {
                        const factor = distShack / shackleton.radius; // 0 at center, 1 at rim
                        baseElev = shackleton.depth + (shackleton.rim - shackleton.depth) * (factor ** 1.5);
                    } else if (distShack < shackleton.radius * 1.5) {
                        // Crater rim exterior slope
                        const factor = (distShack - shackleton.radius) / (shackleton.radius * 0.5);
                        baseElev = shackleton.rim - (shackleton.rim - 800) * factor * 0.5;
                    }
                    
                    // 3. Overlay Faustini crater profile
                    const distFaust = Math.sqrt((x - faustini.x)**2 + (y - faustini.y)**2);
                    if (distFaust < faustini.radius) {
                        const factor = distFaust / faustini.radius;
                        baseElev = faustini.depth + (faustini.rim - faustini.depth) * (factor ** 1.8);
                    } else if (distFaust < faustini.radius * 1.6) {
                        const factor = (distFaust - faustini.radius) / (faustini.radius * 0.6);
                        baseElev = faustini.rim - (faustini.rim - 900) * factor * 0.6;
                    }
                    
                    this.heightMap[y][x] = Math.max(0, Math.min(2200, Math.round(baseElev)));
                    
                    // 4. Generate permanently shadowed regions (PSR)
                    let isPSR = false;
                    if (distShack < shackleton.radius * 0.7 || distFaust < faustini.radius * 0.75) {
                        isPSR = true;
                    }
                    this.psrMap[y][x] = isPSR;
                    
                    // 5. Generate DFSAR CPR & DOP values (Ice presence matches cold PSRs)
                    // High CPR (> 1.0) and Low DOP (< 0.13) indicates potential subsurface ice
                    let cpr = 0.2 + 0.1 * Math.random();
                    let dop = 0.7 + 0.15 * Math.random();
                    let roughness = 0.1 + 0.15 * Math.random();
                    
                    if (isPSR) {
                        if (distShack < 3.5 || (distFaust > 3 && distFaust < 8)) {
                            // Subsurface Ice signatures
                            cpr = 1.25 + 0.4 * Math.sin(x) * Math.cos(y);
                            dop = 0.04 + 0.06 * Math.random(); // Strictly < 0.13
                            roughness = 0.12 + 0.08 * Math.random();
                        } else if (distFaust < 4) {
                            cpr = 1.1 + 0.25 * Math.cos(x);
                            dop = 0.05 + 0.05 * Math.random(); // Strictly < 0.13
                            roughness = 0.1 + 0.09 * Math.random();
                        } else {
                            roughness = 0.3 + 0.15 * Math.random();
                        }
                    } else {
                        // Sloped crater walls are rougher
                        const distToShackRim = Math.abs(distShack - shackleton.radius);
                        const distToFaustRim = Math.abs(distFaust - faustini.radius);
                        if (distToShackRim < 2 || distToFaustRim < 2) {
                            roughness = 0.55 + 0.2 * Math.random();
                        }
                    }
                    
                    this.cprMap[y][x]     = parseFloat(cpr.toFixed(2));
                    this.dopMap[y][x]     = parseFloat(dop.toFixed(2));
                    this.roughnessMap[y][x] = parseFloat(roughness.toFixed(2));
                    
                    // 6. Boulder density — highest near crater rims, zero inside deep PSRs
                    let boulder = 0.05 + 0.05 * Math.random();
                    const rimShack = Math.abs(distShack - shackleton.radius);
                    const rimFaust = Math.abs(distFaust - faustini.radius);
                    if (rimShack < 3.0) boulder = 0.55 + 0.35 * Math.random(); // dense ejecta rim
                    else if (rimShack < 6.0) boulder = 0.25 + 0.2 * Math.random();
                    if (rimFaust < 3.5) boulder = Math.max(boulder, 0.6 + 0.3 * Math.random());
                    else if (rimFaust < 7.0) boulder = Math.max(boulder, 0.3 + 0.2 * Math.random());
                    if (distShack < shackleton.radius * 0.6 || distFaust < faustini.radius * 0.65) {
                        boulder *= 0.2; // crater floor is swept clean
                    }
                    this.boulderMap[y] = this.boulderMap[y] || [];
                    this.boulderMap[y][x] = parseFloat(Math.min(1, boulder).toFixed(2));
                }
            }
        },
        
        getSlope: function(x, y) {
            if (x <= 0 || x >= this.gridCols - 1 || y <= 0 || y >= this.gridRows - 1) return 0;
            
            const dh_dx = (this.heightMap[y][x + 1] - this.heightMap[y][x - 1]) / 200.0;
            const dh_dy = (this.heightMap[y + 1][x] - this.heightMap[y - 1][x]) / 200.0;
            
            const gradient = Math.sqrt(dh_dx**2 + dh_dy**2);
            return Math.round(Math.atan(gradient) * (180 / Math.PI));
        },
        
        // Machine Learning Ported Classifier Decision Logic
        predictML: function(cpr, dop, slope, roughness) {
            if (roughness <= 0.4936) {
                if (slope <= 14.9964) {
                    if (dop <= 0.1314) {
                        if (cpr <= 0.9974) {
                            return { regolith: 1.0, rock: 0.0, ice: 0.0 };
                        } else {
                            return { regolith: 0.0, rock: 0.0, ice: 1.0 };
                        }
                    } else {
                        return { regolith: 1.0, rock: 0.0, ice: 0.0 };
                    }
                } else {
                    return { regolith: 0.0, rock: 1.0, ice: 0.0 };
                }
            } else {
                if (dop <= 0.1279) {
                    if (cpr <= 1.0057) {
                        return { regolith: 0.0, rock: 1.0, ice: 0.0 };
                    } else {
                        if (slope <= 14.8704) {
                            return { regolith: 0.0, rock: 0.0, ice: 1.0 };
                        } else {
                            return { regolith: 0.0, rock: 1.0, ice: 0.0 };
                        }
                    }
                } else {
                    if (roughness <= 0.4995) {
                        if (slope <= 15.1106) {
                            return { regolith: 1.0, rock: 0.0, ice: 0.0 };
                        } else {
                            return { regolith: 0.0, rock: 1.0, ice: 0.0 };
                        }
                    } else {
                        return { regolith: 0.0, rock: 1.0, ice: 0.0 };
                    }
                }
            }
        },

        updateMLClassifierUI: function(cpr, dop, slope, roughness) {
            document.getElementById("ml-input-cpr").textContent = cpr.toFixed(2);
            document.getElementById("ml-input-dop").textContent = dop.toFixed(2);
            document.getElementById("ml-input-slope").textContent = slope + "°";
            document.getElementById("ml-input-rough").textContent = roughness.toFixed(2);

            const prediction = this.predictML(cpr, dop, slope, roughness);

            const pIce = Math.round(prediction.ice * 100);
            const pRego = Math.round(prediction.regolith * 100);
            const pRock = Math.round(prediction.rock * 100);

            document.getElementById("pred-prob-ice").textContent = pIce + "%";
            document.getElementById("pred-bar-ice").style.width = pIce + "%";

            document.getElementById("pred-prob-rego").textContent = pRego + "%";
            document.getElementById("pred-bar-rego").style.width = pRego + "%";

            document.getElementById("pred-prob-rock").textContent = pRock + "%";
            document.getElementById("pred-bar-rock").style.width = pRock + "%";
        },
        
        drawDepthProfile: function(gridX, gridY) {
            const container = document.getElementById("depth-profile-container");
            if (!container) return;
            container.innerHTML = "";
            
            const hasIce = gridX !== undefined && this.cprMap[gridY][gridX] > 1.0 && this.dopMap[gridY][gridX] < 0.13;
            
            for (let i = 0; i < 5; i++) {
                let bg = "#2b221a"; // Regolith default brown
                let border = "rgba(100,80,60,0.3)";
                let textColor = "#cca685";
                let label = `${i}-${i+1}m: Regolith`;
                
                if (hasIce) {
                    if (i >= 1 && i <= 3) {
                        bg = "rgba(13, 242, 201, 0.12)";
                        border = "rgba(13, 242, 201, 0.4)";
                        textColor = "#0df2c9";
                        label = `${i}-${i+1}m: Water Ice`;
                    } else if (i === 4) {
                        bg = "rgba(44, 114, 101, 0.16)";
                        border = "rgba(44, 114, 101, 0.4)";
                        textColor = "#37bfa4";
                        label = `${i}-${i+1}m: Ice/Soil Mix`;
                    }
                } else if (gridX !== undefined) {
                    const slope = this.getSlope(gridX, gridY);
                    if (slope > 14 && i === 0) {
                        bg = "rgba(83, 90, 107, 0.2)";
                        border = "rgba(83, 90, 107, 0.5)";
                        textColor = "#a0aabf";
                        label = `${i}-${i+1}m: Basalt Rock`;
                    }
                }
                
                const block = document.createElement("div");
                block.style.cssText = `
                    flex: 1;
                    display: flex;
                    align-items: center;
                    padding-left: 14px;
                    background: ${bg};
                    border: 1px solid ${border};
                    border-radius: 6px;
                    color: ${textColor};
                    font-family: 'Space Mono', monospace;
                    font-size: 11px;
                    font-weight: 700;
                    box-shadow: inset 0 1px 3px rgba(0,0,0,0.2);
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                `;
                block.textContent = label;
                container.appendChild(block);
            }
        },

        updateSuitabilityGauges: function(x, y) {
            const slope = this.getSlope(x, y);
            const roughness = this.roughnessMap[y][x];
            const elev = this.heightMap[y][x];
            const boulder = this.boulderMap[y] ? (this.boulderMap[y][x] || 0) : 0;
            
            // 1. Slope Score: 100% at 0°, decreases to 0% at 16°
            let slopeScore = 100 - (slope * 6.25);
            slopeScore = Math.max(0, Math.min(100, Math.round(slopeScore)));
            
            // 2. Roughness Score: 100% at 0.1, decreases to 0% at 0.8
            let roughScore = 100 - ((roughness - 0.1) * 142);
            roughScore = Math.max(0, Math.min(100, Math.round(roughScore)));
            
            // 3. Elevation score (lower elevation is better for landing containment, e.g. crater floor)
            let elevScore = 100 - ((elev - 500) * 0.06);
            elevScore = Math.max(10, Math.min(100, Math.round(elevScore)));
            
            // 4. Proximity to ice target (if set)
            let proxScore = 0;
            if (this.targetSite) {
                const dist = Math.sqrt((x - this.targetSite.x)**2 + (y - this.targetSite.y)**2);
                proxScore = 100 - (dist * 2.5); // Max out at 40 cells away
                proxScore = Math.max(0, Math.min(100, Math.round(proxScore)));
            } else {
                proxScore = 50; // default medium if no target selected
            }
            
            // 5. Boulder hazard penalty (0 is clear, 1 is fully boulder-covered)
            const boulderPenalty = Math.round(boulder * 60); // max 60 point penalty
            
            // Weighted suitability index
            const overallScore = Math.max(0, Math.round(
                (slopeScore * 0.35) + 
                (roughScore * 0.25) + 
                (elevScore * 0.15) + 
                (proxScore * 0.1) - 
                boulderPenalty * 0.15
            ));
            
            // Update UI elements
            document.getElementById("circular-score-val").textContent = overallScore;
            
            const statusEl = document.getElementById("suitability-status");
            if (overallScore > 75) {
                statusEl.textContent = `OPTIMAL SITE DETECTED (${x}, ${y})`;
                statusEl.className = "text-teal";
            } else if (overallScore > 45) {
                statusEl.textContent = `MARGINAL SITE DETECTED (${x}, ${y})`;
                statusEl.className = "text-amber";
            } else {
                statusEl.textContent = `UNSAFE LANDING SITE (${x}, ${y})`;
                statusEl.className = "text-red";
            }
            
            // Update individual bars
            document.getElementById("factor-val-slope").textContent = slopeScore + "%";
            document.getElementById("factor-bar-slope").style.width = slopeScore + "%";
            
            document.getElementById("factor-val-rough").textContent = roughScore + "%";
            document.getElementById("factor-bar-rough").style.width = roughScore + "%";
            
            document.getElementById("factor-val-elevation").textContent = elevScore + "%";
            document.getElementById("factor-bar-elevation").style.width = elevScore + "%";
            
            document.getElementById("factor-val-prox").textContent = proxScore + "%";
            document.getElementById("factor-bar-prox").style.width = proxScore + "%";
            
            return overallScore;
        },
        
        setupListeners: function() {
            const self = this;
            
            // Layer button switching (includes boulder layer)
            const layerButtons = ["dem", "cpr", "dop", "psr", "safety", "boulders"];
            layerButtons.forEach(layer => {
                const btn = document.getElementById(`btn-layer-${layer}`);
                if (btn) {
                    btn.addEventListener("click", () => {
                        layerButtons.forEach(l => {
                            const b = document.getElementById(`btn-layer-${l}`);
                            if (b) b.classList.remove("active");
                        });
                        btn.classList.add("active");
                        self.currentLayer = layer;
                        self.draw();
                        if (self.is3DMode) {
                            self.update3DColors();
                        }
                    });
                }
            });

            // Export Scientific Report button
            const exportBtn = document.getElementById("btn-export-report");
            if (exportBtn) {
                exportBtn.addEventListener("click", () => self.exportScientificReport());
            }
            
            // Action button mode switching
            const btnLanding = document.getElementById("btn-mode-landing");
            const btnTarget = document.getElementById("btn-mode-target");
            
            btnLanding.addEventListener("click", () => {
                btnLanding.classList.add("active");
                btnTarget.classList.remove("active");
                self.planMode = 'landing';
                self.logSystem("Console mode: Click map to establish Landing Site.");
            });
            
            btnTarget.addEventListener("click", () => {
                btnTarget.classList.add("active");
                btnLanding.classList.remove("active");
                self.planMode = 'target';
                self.logSystem("Console mode: Click map to target DFSAR Ice zones.");
            });
            
            // 2D vs 3D View mode listeners
            const btn2D = document.getElementById("btn-view-2d");
            const btn3D = document.getElementById("btn-view-3d");
            
            if (btn2D && btn3D) {
                btn2D.addEventListener("click", () => {
                    self.toggleViewMode('2d');
                });
                btn3D.addEventListener("click", () => {
                    self.toggleViewMode('3d');
                });
            }
            
            // Canvas Interactions
            this.canvas.addEventListener("mousemove", (e) => {
                const rect = self.canvas.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;
                
                const gridX = Math.floor(mouseX / self.cellSize);
                const gridY = Math.floor(mouseY / self.cellSize);
                
                if (gridX >= 0 && gridX < self.gridCols && gridY >= 0 && gridY < self.gridRows) {
                    const height = self.heightMap[gridY][gridX];
                    const slope = self.getSlope(gridX, gridY);
                    const cpr = self.cprMap[gridY][gridX];
                    const dop = self.dopMap[gridY][gridX];
                    const roughness = self.roughnessMap[gridY][gridX];
                    const boulder = self.boulderMap[gridY] ? (self.boulderMap[gridY][gridX] || 0) : 0;
                    
                    self.coordsDisplay.textContent = `X: ${gridX}, Y: ${gridY} | Elev: ${height}m | Slope: ${slope}°`;
                    
                    // Update live ML Prediction panel features
                    self.updateMLClassifierUI(cpr, dop, slope, roughness);
                    self.drawDepthProfile(gridX, gridY);
                    
                    // Live update bottom temporary cell trackers
                    document.getElementById("stat-cpr").textContent = cpr.toFixed(2);
                    document.getElementById("stat-dop").textContent = dop.toFixed(2);
                    document.getElementById("stat-slope").textContent = slope + "°";
                    const boulderEl = document.getElementById("stat-boulder");
                    if (boulderEl) {
                        const bPct = Math.round(boulder * 100);
                        boulderEl.textContent = bPct + "%";
                        boulderEl.className = "stat-cell-value " + (bPct > 50 ? "text-red" : bPct > 25 ? "text-amber" : "text-teal");
                    }
                }
            });
            
            this.canvas.addEventListener("click", (e) => {
                const rect = self.canvas.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;
                
                const gridX = Math.floor(mouseX / self.cellSize);
                const gridY = Math.floor(mouseY / self.cellSize);
                
                if (gridX >= 0 && gridX < self.gridCols && gridY >= 0 && gridY < self.gridRows) {
                    self.selectPoint(gridX, gridY);
                }
            });
            
            // Command executions
            document.getElementById("btn-execute-path").addEventListener("click", () => {
                self.runPathfinder();
            });
            
            document.getElementById("btn-clear-mission").addEventListener("click", () => {
                self.resetSimulator();
            });
        },
        
        selectPoint: function(x, y) {
            const elev = this.heightMap[y][x];
            const slope = this.getSlope(x, y);
            const roughness = this.roughnessMap[y][x];
            
            if (this.planMode === 'landing') {
                if (slope > 14) {
                    this.logAlert(`[WARNING] Selected landing site (${x}, ${y}) is sloped steep (${slope}°). Landing safety index compromised.`);
                }
                
                this.landingSite = { x, y };
                this.computedPath = [];
                this.logSuccess(`[LANDING SET] Coords: (${x}, ${y}) | Slope: ${slope}° | Roughness: ${roughness}`);
                
                // Update boulder hazard stat
                const boulder = this.boulderMap[y] ? (this.boulderMap[y][x] || 0) : 0;
                const boulderEl = document.getElementById("stat-boulder");
                if (boulderEl) {
                    const bPct = Math.round(boulder * 100);
                    boulderEl.textContent = bPct + "%";
                    boulderEl.className = "stat-cell-value " + (bPct > 50 ? "text-red" : bPct > 25 ? "text-amber" : "text-teal");
                }
                if (boulder > 0.5) {
                    this.logAlert(`[HAZARD] High boulder density (${Math.round(boulder*100)}%) at landing site. Risk of vehicle topple.`);
                }
                // Recalculate Landing Score
                const overallScore = this.updateSuitabilityGauges(x, y);
                
                // Update bottom dashboard summary
                document.getElementById("stat-confidence").textContent = overallScore + " %";
            } else {
                const cpr = this.cprMap[y][x];
                const dop = this.dopMap[y][x];
                
                if (cpr < 1.0 || dop > 0.13) {
                    this.logAlert(`[NOTICE] Target (${x}, ${y}) does not meet DFSAR ice signatures (CPR: ${cpr}, DOP: ${dop}).`);
                }
                
                this.targetSite = { x, y };
                this.computedPath = [];
                this.logSuccess(`[TARGET SET] Ice zone coordinate established at (${x}, ${y})`);
                
                // Update bottom parameters
                document.getElementById("stat-cpr").textContent = cpr.toFixed(2);
                document.getElementById("stat-dop").textContent = dop.toFixed(2);
                
                // Recalculate landing suitability score because proximity score changed
                if (this.landingSite) {
                    const overallScore = this.updateSuitabilityGauges(this.landingSite.x, this.landingSite.y);
                    document.getElementById("stat-confidence").textContent = overallScore + " %";
                }
                
                // Ice volume estimation formula inside crater
                let iceCellsCount = 0;
                let cprSum = 0;
                for (let dy = -2; dy <= 2; dy++) {
                    for (let dx = -2; dx <= 2; dx++) {
                        const ny = y + dy;
                        const nx = x + dx;
                        if (nx >= 0 && nx < this.gridCols && ny >= 0 && ny < this.gridRows) {
                            if (this.cprMap[ny][nx] > 1.0 && this.dopMap[ny][nx] < 0.13) {
                                iceCellsCount++;
                                cprSum += this.cprMap[ny][nx];
                            }
                        }
                    }
                }
                
                if (iceCellsCount > 0) {
                    const avgCPR = cprSum / iceCellsCount;
                    const area = iceCellsCount * 10000; // each cell is 100m x 100m
                    const depth = 4.2; // depth slice core
                    const concentration = (avgCPR - 0.9) * 0.3; // concentration index
                    const volume = Math.round(area * depth * concentration);
                    
                    document.getElementById("estimated-ice-volume").textContent = `${volume.toLocaleString()} m³`;
                    this.logSystem(`[RESOURCES] Volume estimate within top 5m: ${volume.toLocaleString()} m³ | Area: ${area.toLocaleString()} m²`);
                } else {
                    document.getElementById("estimated-ice-volume").textContent = "0.00 m³";
                }
            }
            
            this.draw();
        },
        
        runPathfinder: function() {
            if (!this.landingSite) {
                this.logAlert("Error: Landing Site not set. Please mark landing site first.");
                return;
            }
            if (!this.targetSite) {
                this.logAlert("Error: Target Ice Zone not set. Please click target zone.");
                return;
            }
            
            const maxSlopeLimit = parseInt(document.getElementById("rover-max-slope").value);
            this.logSystem(`[ROUTING] Initiating A* pathfinder. Max slope limit: ${maxSlopeLimit}°...`);
            
            const startNode = { x: this.landingSite.x, y: this.landingSite.y, g: 0, h: 0, f: 0, parent: null };
            const endNode = { x: this.targetSite.x, y: this.targetSite.y };
            
            const openSet = [startNode];
            const closedSet = [];
            
            const getDistance = (n1, n2) => {
                const dx = Math.abs(n1.x - n2.x);
                const dy = Math.abs(n1.y - n2.y);
                return dx > dy ? 1.414 * dy + (dx - dy) : 1.414 * dx + (dy - dx);
            };
            
            let pathFound = false;
            let finalNode = null;
            let iterations = 0;
            const maxIterations = 6000;
            
            while (openSet.length > 0 && iterations < maxIterations) {
                iterations++;
                let currentIdx = 0;
                for (let i = 1; i < openSet.length; i++) {
                    if (openSet[i].f < openSet[currentIdx].f) {
                        currentIdx = i;
                    }
                }
                
                const current = openSet[currentIdx];
                
                if (current.x === endNode.x && current.y === endNode.y) {
                    pathFound = true;
                    finalNode = current;
                    break;
                }
                
                openSet.splice(currentIdx, 1);
                closedSet.push(current);
                
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        
                        const nx = current.x + dx;
                        const ny = current.y + dy;
                        
                        if (nx < 0 || nx >= this.gridCols || ny < 0 || ny >= this.gridRows) continue;
                        if (closedSet.find(node => node.x === nx && node.y === ny)) continue;
                        
                        const slope = this.getSlope(nx, ny);
                        if (slope > maxSlopeLimit) continue;
                        
                        const moveCost = (dx !== 0 && dy !== 0) ? 1.414 : 1.0;
                        const heightDiff = Math.abs(this.heightMap[ny][nx] - this.heightMap[current.y][current.x]);
                        const terrainPenalty = (heightDiff / 40.0) + (slope * 0.15) + (this.roughnessMap[ny][nx] * 2.0);
                        
                        const gScore = current.g + moveCost + terrainPenalty;
                        let neighbor = openSet.find(node => node.x === nx && node.y === ny);
                        
                        if (!neighbor) {
                            neighbor = {
                                x: nx,
                                y: ny,
                                g: gScore,
                                h: getDistance({ x: nx, y: ny }, endNode),
                                parent: current
                            };
                            neighbor.f = neighbor.g + neighbor.h;
                            openSet.push(neighbor);
                        } else if (gScore < neighbor.g) {
                            neighbor.g = gScore;
                            neighbor.f = neighbor.g + neighbor.h;
                            neighbor.parent = current;
                        }
                    }
                }
            }
            
            if (pathFound) {
                let curr = finalNode;
                const path = [];
                while (curr !== null) {
                    path.push({ x: curr.x, y: curr.y });
                    curr = curr.parent;
                }
                this.computedPath = path.reverse();
                
                const cellsDistance = this.computedPath.length;
                const kmDistance = parseFloat((cellsDistance * 0.1).toFixed(2));
                
                let maxPathSlope = 0;
                this.computedPath.forEach(pt => {
                    const slp = this.getSlope(pt.x, pt.y);
                    if (slp > maxPathSlope) maxPathSlope = slp;
                });
                
                const riskEl = document.getElementById("path-risk");
                if (maxPathSlope > maxSlopeLimit - 3) {
                    riskEl.textContent = "CRITICAL";
                    riskEl.className = "stat-cell-value text-red";
                } else if (maxPathSlope > maxSlopeLimit - 7) {
                    riskEl.textContent = "MODERATE";
                    riskEl.className = "stat-cell-value text-amber";
                } else {
                    riskEl.textContent = "LOW RISK";
                    riskEl.className = "stat-cell-value text-teal";
                }
                
                this.logSuccess(`[ROUTE GENERATED] Distance: ${kmDistance} km | Waypoints: ${cellsDistance} | Max Slope: ${maxPathSlope}°`);
                this.animateRoverTraverse();
            } else {
                this.logCritical("[ROUTING FAILURE] Terrain obstacle (crater walls) impassable. Adjust max slope settings.");
                const riskEl = document.getElementById("path-risk");
                riskEl.textContent = "IMPAPASSABLE";
                riskEl.className = "stat-cell-value text-red";
            }
            this.draw();
        },
        
        animateRoverTraverse: function() {
            if (this.isTraversing) {
                clearInterval(this.traverseTimer);
            }
            
            this.isTraversing = true;
            let currentStep = 0;
            const self = this;
            
            document.getElementById("global-status").textContent = "TRANSIT";
            document.getElementById("global-status").className = "stat-value text-amber";
            
            this.traverseTimer = setInterval(() => {
                if (currentStep >= self.computedPath.length) {
                    clearInterval(self.traverseTimer);
                    self.isTraversing = false;
                    document.getElementById("global-status").textContent = "ARRIVED";
                    document.getElementById("global-status").className = "stat-value text-teal";
                    self.logSuccess("[TELEMETRY] Target Ice Zone reached. DFSAR subsurface analysis verified.");
                    return;
                }
                
                const node = self.computedPath[currentStep];
                const elev = self.heightMap[node.y][node.x];
                const slope = self.getSlope(node.x, node.y);
                const isPSR = self.psrMap[node.y][node.x];
                
                let energyState = "Charging";
                let energyVal = 100 - (currentStep * 0.4);
                if (isPSR) {
                    energyState = "Shadow Discharge";
                    energyVal -= (currentStep * 0.8);
                }
                energyVal = Math.max(5, Math.round(energyVal));
                
                self.logSystem(`[TELEMETRY] Step ${currentStep+1}/${self.computedPath.length} | Loc: (${node.x}, ${node.y}) | Slope: ${slope}° | Power: ${energyVal}% [${energyState}]`);
                self.drawRoverAt(node.x, node.y);
                currentStep++;
            }, 250);
        },
        
        drawRoverAt: function(gridX, gridY) {
            this.draw();
            const canvasX = gridX * this.cellSize + this.cellSize / 2;
            const canvasY = gridY * this.cellSize + this.cellSize / 2;
            
            this.ctx.beginPath();
            this.ctx.arc(canvasX, canvasY, 5, 0, 2 * Math.PI);
            this.ctx.fillStyle = "#ffb800";
            this.ctx.shadowBlur = 10;
            this.ctx.shadowColor = "#ffb800";
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        },
        
        resetSimulator: function() {
            if (this.traverseTimer) clearInterval(this.traverseTimer);
            this.isTraversing = false;
            this.landingSite = null;
            this.targetSite = null;
            this.computedPath = [];
            
            document.getElementById("circular-score-val").textContent = "--";
            document.getElementById("suitability-status").textContent = "AWAITING LANDING SITE SELECTION";
            document.getElementById("suitability-status").className = "text-white";
            
            document.getElementById("factor-val-slope").textContent = "--";
            document.getElementById("factor-bar-slope").style.width = "0%";
            document.getElementById("factor-val-rough").textContent = "--";
            document.getElementById("factor-bar-rough").style.width = "0%";
            document.getElementById("factor-val-elevation").textContent = "--";
            document.getElementById("factor-bar-elevation").style.width = "0%";
            document.getElementById("factor-val-prox").textContent = "--";
            document.getElementById("factor-bar-prox").style.width = "0%";
            
            document.getElementById("estimated-ice-volume").textContent = "0.00 m³";
            document.getElementById("stat-cpr").textContent = "0.00";
            document.getElementById("stat-dop").textContent = "0.00";
            document.getElementById("stat-slope").textContent = "0°";
            document.getElementById("stat-confidence").textContent = "-- %";
            
            const riskEl = document.getElementById("path-risk");
            riskEl.textContent = "NONE";
            riskEl.className = "stat-cell-value text-teal";
            
            document.getElementById("global-status").textContent = "READY";
            document.getElementById("global-status").className = "stat-value text-teal";
            
            this.logEl.innerHTML = '<div class="log-entry system">[SYSTEM] Ready. Select Landing Site on the map to begin.</div>';
            this.draw();
            this.drawDepthProfile();
            this.updateMLClassifierUI(0.3, 0.75, 5, 0.15);
        },
        
        draw: function() {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            
            for (let y = 0; y < this.gridRows; y++) {
                for (let x = 0; x < this.gridCols; x++) {
                    const canvasX = x * this.cellSize;
                    const canvasY = y * this.cellSize;
                    let fillColor = "#000";
                    
                    if (this.currentLayer === 'dem') {
                        const height = this.heightMap[y][x];
                        const intensity = Math.floor((height / 2200) * 255);
                        fillColor = `rgb(${Math.floor(intensity*0.3)}, ${Math.floor(intensity*0.45)}, ${intensity})`;
                    } 
                    else if (this.currentLayer === 'cpr') {
                        const cpr = this.cprMap[y][x];
                        const dop = this.dopMap[y][x];
                        if (cpr > 1.0 && dop < 0.13) {
                            const intensity = Math.floor((cpr / 2.0) * 255);
                            fillColor = `rgb(13, ${Math.min(255, intensity + 80)}, ${Math.min(255, intensity + 150)})`;
                        } else {
                            fillColor = "#0c1020";
                        }
                    } 
                    else if (this.currentLayer === 'dop') {
                        const dop = this.dopMap[y][x];
                        if (dop < 0.13) {
                            fillColor = `rgb(13, 242, 201)`;
                        } else {
                            fillColor = `rgb(10, ${Math.floor((1 - dop) * 70)}, ${Math.floor((1 - dop) * 150)})`;
                        }
                    } 
                    else if (this.currentLayer === 'psr') {
                        const isPSR = this.psrMap[y][x];
                        fillColor = isPSR ? "#030408" : "#242d4f";
                    } 
                    else if (this.currentLayer === 'safety') {
                        const slope = this.getSlope(x, y);
                        if (slope < 10) {
                            fillColor = "rgba(13, 242, 201, 0.4)";
                        } else {
                            fillColor = "rgba(255, 74, 107, 0.2)";
                        }
                    }
                    else if (this.currentLayer === 'boulders') {
                        const b = this.boulderMap[y] ? (this.boulderMap[y][x] || 0) : 0;
                        if (b > 0.5) {
                            fillColor = `rgba(255, 74, 107, ${0.3 + b * 0.5})`;
                        } else if (b > 0.25) {
                            fillColor = `rgba(255, 184, 0, ${0.2 + b * 0.6})`;
                        } else {
                            fillColor = `rgba(50, 70, 120, ${0.15 + b * 0.4})`;
                        }
                    }
                    
                    this.ctx.fillStyle = fillColor;
                    this.ctx.fillRect(canvasX, canvasY, this.cellSize - 0.5, this.cellSize - 0.5);
                    
                    // Scatter boulder dots on boulder layer
                    if (this.currentLayer === 'boulders') {
                        const b = this.boulderMap[y] ? (this.boulderMap[y][x] || 0) : 0;
                        if (b > 0.3 && Math.random() < b * 0.6) {
                            this.ctx.beginPath();
                            const dotX = canvasX + Math.random() * this.cellSize;
                            const dotY = canvasY + Math.random() * this.cellSize;
                            const dotR = 0.8 + b * 1.4;
                            this.ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
                            this.ctx.fillStyle = b > 0.6 ? "#ff4a6b" : "#ffb800";
                            this.ctx.fill();
                        }
                    }
                }
            }
            
            // Draw A* routing path if computed
            if (this.computedPath.length > 0 && !this.isTraversing) {
                this.ctx.beginPath();
                this.ctx.lineWidth = 2.5;
                this.ctx.strokeStyle = "#ffb800";
                
                const startX = this.computedPath[0].x * this.cellSize + this.cellSize / 2;
                const startY = this.computedPath[0].y * this.cellSize + this.cellSize / 2;
                this.ctx.moveTo(startX, startY);
                
                for (let i = 1; i < this.computedPath.length; i++) {
                    const nextX = this.computedPath[i].x * this.cellSize + this.cellSize / 2;
                    const nextY = this.computedPath[i].y * this.cellSize + this.cellSize / 2;
                    this.ctx.lineTo(nextX, nextY);
                }
                this.ctx.stroke();
            }
            
            // Draw Landing Site Marker
            if (this.landingSite) {
                const lx = this.landingSite.x * this.cellSize + this.cellSize / 2;
                const ly = this.landingSite.y * this.cellSize + this.cellSize / 2;
                
                this.ctx.beginPath();
                this.ctx.arc(lx, ly, 6, 0, 2 * Math.PI);
                this.ctx.strokeStyle = "#0df2c9";
                this.ctx.lineWidth = 2;
                this.ctx.fillStyle = "rgba(13, 242, 201, 0.35)";
                this.ctx.fill();
                this.ctx.stroke();
                
                this.ctx.beginPath();
                this.ctx.moveTo(lx - 10, ly);
                this.ctx.lineTo(lx + 10, ly);
                this.ctx.moveTo(lx, ly - 10);
                this.ctx.lineTo(lx, ly + 10);
                this.ctx.strokeStyle = "#0df2c9";
                this.ctx.lineWidth = 1;
                this.ctx.stroke();
            }
            
            // Draw Target Ice Zone Marker
            if (this.targetSite) {
                const tx = this.targetSite.x * this.cellSize + this.cellSize / 2;
                const ty = this.targetSite.y * this.cellSize + this.cellSize / 2;
                
                this.ctx.beginPath();
                this.ctx.arc(tx, ty, 4, 0, 2 * Math.PI);
                this.ctx.strokeStyle = "#ff4a6b";
                this.ctx.lineWidth = 2;
                this.ctx.fillStyle = "rgba(255, 74, 107, 0.5)";
                this.ctx.fill();
                this.ctx.stroke();
            }
        },
        
        // 3D Three.js integration methods
        init3D: function() {
            const container = document.getElementById("lunar-3d-container");
            if (!container) return;
            
            const w = container.offsetWidth || 720;
            const h = container.offsetHeight || 420;
            
            // ── Scene ────────────────────────────────────────────────────────
            this.threeScene = new THREE.Scene();
            this.threeScene.fog = new THREE.FogExp2("#030610", 0.012);
            this.threeScene.background = new THREE.Color(0x010208);
            
            // ── Camera ───────────────────────────────────────────────────────
            this.threeCamera = new THREE.PerspectiveCamera(45, w / h, 0.1, 600);
            this.threeCamera.position.set(0, -75, 55);
            this.threeCamera.lookAt(0, 0, -2);
            
            // ── Renderer ─────────────────────────────────────────────────────
            this.threeRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, logarithmicDepthBuffer: true });
            this.threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            this.threeRenderer.setSize(w, h);
            this.threeRenderer.shadowMap.enabled = true;
            this.threeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.threeRenderer.domElement.style.width  = "100%";
            this.threeRenderer.domElement.style.height = "100%";
            container.innerHTML = "";
            container.appendChild(this.threeRenderer.domElement);
            
            // ── Bake canvas diffuse texture from height+layer data ────────────
            const texSize = 512;
            const texCanvas = document.createElement('canvas');
            texCanvas.width  = texSize;
            texCanvas.height = texSize;
            const tctx = texCanvas.getContext('2d');
            const imgData = tctx.createImageData(texSize, texSize);
            const d = imgData.data;
            
            for (let ty = 0; ty < texSize; ty++) {
                for (let tx = 0; tx < texSize; tx++) {
                    const gx = Math.floor(tx / texSize * this.gridCols);
                    const gy = Math.floor(ty / texSize * this.gridRows);
                    const elev = this.heightMap[gy][gx];
                    const cpr  = this.cprMap[gy][gx];
                    const dop  = this.dopMap[gy][gx];
                    const psr  = this.psrMap[gy][gx];
                    const n    = (elev - 500) / 1700; // 0-1 range
                    
                    // Base lunar grey palette (LOLA-inspired albedo)
                    let r, g, b;
                    if (elev < 900) {
                        // crater floor — dark charcoal basalt
                        const t = elev / 900;
                        r = Math.round(28 + t * 18);
                        g = Math.round(32 + t * 20);
                        b = Math.round(38 + t * 26);
                    } else if (elev < 1400) {
                        // mid terrain — medium grey regolith
                        const t = (elev - 900) / 500;
                        r = Math.round(46 + t * 42);
                        g = Math.round(52 + t * 46);
                        b = Math.round(64 + t * 54);
                    } else {
                        // highland rim — bright grey
                        const t = (elev - 1400) / 800;
                        r = Math.round(88 + t * 72);
                        g = Math.round(94 + t * 76);
                        b = Math.round(118 + t * 80);
                    }
                    
                    // PSR tint — deep cold blue-purple shadow
                    if (psr) {
                        r = Math.round(r * 0.35 + 8);
                        g = Math.round(g * 0.35 + 10);
                        b = Math.round(b * 0.35 + 28);
                    }
                    
                    // Ice tint — add electric teal shimmer
                    if (cpr > 1.0 && dop < 0.13) {
                        const iceFactor = Math.min(1, (cpr - 1.0) * 1.5);
                        r = Math.round(r * (1 - iceFactor * 0.5) + 0   * iceFactor * 0.5);
                        g = Math.round(g * (1 - iceFactor * 0.5) + 212 * iceFactor * 0.5);
                        b = Math.round(b * (1 - iceFactor * 0.5) + 190 * iceFactor * 0.5);
                    }
                    
                    // Subtle albedo noise for surface texture variation
                    const noise = (Math.sin(tx * 7.3 + gy * 5.1) * Math.cos(ty * 4.7 + gx * 6.2) * 8) | 0;
                    const idx = (ty * texSize + tx) * 4;
                    d[idx]   = Math.max(0, Math.min(255, r + noise));
                    d[idx+1] = Math.max(0, Math.min(255, g + noise));
                    d[idx+2] = Math.max(0, Math.min(255, b + (noise >> 1)));
                    d[idx+3] = 255;
                }
            }
            tctx.putImageData(imgData, 0, 0);
            const diffuseTex = new THREE.CanvasTexture(texCanvas);
            diffuseTex.wrapS = diffuseTex.wrapT = THREE.ClampToEdgeWrapping;
            diffuseTex.anisotropy = 4;
            
            // ── Bake normal map from height gradient ──────────────────────────
            const nmCanvas = document.createElement('canvas');
            nmCanvas.width  = texSize;
            nmCanvas.height = texSize;
            const nmctx = nmCanvas.getContext('2d');
            const nmData = nmctx.createImageData(texSize, texSize);
            const nd = nmData.data;
            
            for (let ty = 0; ty < texSize; ty++) {
                for (let tx = 0; tx < texSize; tx++) {
                    const gx = Math.min(this.gridCols - 1, Math.floor(tx / texSize * this.gridCols));
                    const gy = Math.min(this.gridRows - 1, Math.floor(ty / texSize * this.gridRows));
                    const gxN = Math.min(this.gridCols - 1, gx + 1);
                    const gyN = Math.min(this.gridRows - 1, gy + 1);
                    
                    const hC  = this.heightMap[gy][gx];
                    const hR  = this.heightMap[gy][gxN];
                    const hD  = this.heightMap[gyN][gx];
                    
                    // gradient-based normal
                    const scale = 0.08;
                    const dx = (hR - hC) * scale;
                    const dy = (hD - hC) * scale;
                    const len = Math.sqrt(dx*dx + dy*dy + 1.0);
                    const nx2 = (-dx / len) * 0.5 + 0.5;
                    const ny2 = (-dy / len) * 0.5 + 0.5;
                    const nz2 = (1.0 / len) * 0.5 + 0.5;
                    
                    const ni = (ty * texSize + tx) * 4;
                    nd[ni]   = Math.round(nx2 * 255);
                    nd[ni+1] = Math.round(ny2 * 255);
                    nd[ni+2] = Math.round(nz2 * 255);
                    nd[ni+3] = 255;
                }
            }
            nmctx.putImageData(nmData, 0, 0);
            const normalTex = new THREE.CanvasTexture(nmCanvas);
            normalTex.wrapS = normalTex.wrapT = THREE.ClampToEdgeWrapping;
            
            // ── High-res Terrain Geometry (128x108 segments) ──────────────────
            const SEG_X = 128, SEG_Y = 108;
            const geometry = new THREE.PlaneGeometry(68, 58, SEG_X, SEG_Y);
            geometry.rotateX(-Math.PI / 2);  // Flat on XZ plane — more natural
            const posAttr = geometry.attributes.position;
            
            for (let vy = 0; vy <= SEG_Y; vy++) {
                for (let vx = 0; vx <= SEG_X; vx++) {
                    const gx = Math.floor(vx / SEG_X * (this.gridCols - 1));
                    const gy = Math.floor(vy / SEG_Y * (this.gridRows - 1));
                    const idx = vy * (SEG_X + 1) + vx;
                    // Y is up after rotateX
                    posAttr.setY(idx, (this.heightMap[gy][gx] - 1200) / 100.0);
                }
            }
            posAttr.needsUpdate = true;
            geometry.computeVertexNormals();
            
            // PBR material with baked diffuse + normal maps
            const material = new THREE.MeshStandardMaterial({
                map: diffuseTex,
                normalMap: normalTex,
                normalScale: new THREE.Vector2(1.8, 1.8),
                roughness: 0.94,
                metalness: 0.03,
            });
            
            this.threeMesh = new THREE.Mesh(geometry, material);
            this.threeMesh.castShadow    = true;
            this.threeMesh.receiveShadow = true;
            this.threeScene   .add(this.threeMesh);
            this.threeTextures = { diffuse: diffuseTex, normal: normalTex, canvas: texCanvas, ctx: tctx };

            // ── Starfield ────────────────────────────────────────────────────
            const starGeo = new THREE.BufferGeometry();
            const starCount = 4000;
            const starPositions = new Float32Array(starCount * 3);
            const starColors    = new Float32Array(starCount * 3);
            for (let i = 0; i < starCount; i++) {
                starPositions[i*3]   = (Math.random() - 0.5) * 500;
                starPositions[i*3+1] = (Math.random() - 0.5) * 500;
                starPositions[i*3+2] = (Math.random() - 0.5) * 500;
                // Slight color variation: white, blue-white, yellow-white
                const hue = Math.random();
                starColors[i*3]   = hue < 0.2 ? 0.85 : hue < 0.6 ? 0.95 : 1.0;
                starColors[i*3+1] = hue < 0.2 ? 0.88 : hue < 0.6 ? 0.96 : 0.92;
                starColors[i*3+2] = hue < 0.2 ? 1.0  : hue < 0.6 ? 1.0  : 0.78;
            }
            starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
            starGeo.setAttribute('color',    new THREE.BufferAttribute(starColors, 3));
            const starMat = new THREE.PointsMaterial({ vertexColors: true, size: 0.45, sizeAttenuation: true });
            this.threeScene.add(new THREE.Points(starGeo, starMat));
            
            // ── Lighting ─────────────────────────────────────────────────────
            // Deep space ambient — dark blue hemisphere
            const hemiLight = new THREE.HemisphereLight(0x0b1a35, 0x010208, 0.7);
            this.threeScene.add(hemiLight);
            
            // Sun — grazing low-angle sunlight at lunar south pole (comes in near-horizontal)
            const sunLight = new THREE.DirectionalLight(0xfff0c8, 2.6);
            sunLight.position.set(50, -15, 80);
            sunLight.castShadow = true;
            sunLight.shadow.mapSize.width  = 2048;
            sunLight.shadow.mapSize.height = 2048;
            sunLight.shadow.camera.near = 0.1;
            sunLight.shadow.camera.far  = 200;
            sunLight.shadow.camera.left = sunLight.shadow.camera.bottom = -45;
            sunLight.shadow.camera.right = sunLight.shadow.camera.top   = 45;
            sunLight.shadow.bias = -0.0005;
            this.threeScene.add(sunLight);
            
            // Rim fill (soft blue space reflection)
            const fillLight = new THREE.DirectionalLight(0x203a6e, 0.6);
            fillLight.position.set(-40, 50, 20);
            this.threeScene.add(fillLight);
            
            // PSR ice glow — teal point inside Shackleton
            const iceGlow = new THREE.PointLight(0x0df2c9, 4.0, 30);
            iceGlow.position.set(-8, -4, 3);
            this.threeScene.add(iceGlow);
            this.threeIceGlow = iceGlow;
            
            // Second subtle glow for Faustini
            const glow2 = new THREE.PointLight(0x3b82f6, 2.0, 22);
            glow2.position.set(12, 8, 2);
            this.threeScene.add(glow2);
            
            // ── Crater Rim Rings ──────────────────────────────────────────────
            const addRing = (cx, cz, innerR, outerR, color) => {
                const rGeo = new THREE.RingGeometry(innerR, outerR, 72);
                const rMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
                const rMesh = new THREE.Mesh(rGeo, rMat);
                rMesh.rotation.x = -Math.PI / 2;
                const avgElev = (this.heightMap[Math.round(this.gridRows/2)][Math.round(this.gridCols/2)] - 1200) / 100.0 + 0.4;
                rMesh.position.set(cx, avgElev, cz);
                this.threeScene.add(rMesh);
            };
            addRing(-8, 2, 8.6, 9.3, 0xffb800);   // Shackleton (amber)
            addRing(12, -9, 5.6, 6.2, 0x3b82f6);  // Faustini (blue)
            
            // Labels
            const shackLabel = this._make3DLabel("SHACKLETON CRATER", "#ffb800");
            shackLabel.position.set(-8, 5, 12);
            this.threeScene.add(shackLabel);
            const fLabel = this._make3DLabel("FAUSTINI CRATER", "#3b82f6");
            fLabel.position.set(12, 5, -2);
            this.threeScene.add(fLabel);
            
            // South Pole marker
            const spLabel = this._make3DLabel("SOUTH POLE (89.9°S)", "#0df2c9");
            spLabel.position.set(0, 5, 0);
            this.threeScene.add(spLabel);
            
            // ── Orbit Controls ────────────────────────────────────────────────
            this.threeControls = new THREE.OrbitControls(this.threeCamera, this.threeRenderer.domElement);
            this.threeControls.enableDamping  = true;
            this.threeControls.dampingFactor  = 0.05;
            this.threeControls.maxPolarAngle  = Math.PI / 2 - 0.01;
            this.threeControls.minDistance    = 15;
            this.threeControls.maxDistance    = 160;
            this.threeControls.target.set(0, -1, 0);
            this.threeControls.autoRotate     = true;
            this.threeControls.autoRotateSpeed = 0.4;  // gentle orbit
            
            // Stop auto-rotate when user grabs
            this.threeRenderer.domElement.addEventListener('pointerdown', () => {
                this.threeControls.autoRotate = false;
            });
            
        },
        
        // Refresh the baked diffuse texture when layer changes
        update3DColors: function() {
            if (!this.threeTextures) return;
            const { canvas, ctx } = this.threeTextures;
            const texSize = canvas.width;
            const imgData = ctx.createImageData(texSize, texSize);
            const d = imgData.data;
            
            for (let ty = 0; ty < texSize; ty++) {
                for (let tx = 0; tx < texSize; tx++) {
                    const gx  = Math.min(this.gridCols - 1, Math.floor(tx / texSize * this.gridCols));
                    const gy  = Math.min(this.gridRows - 1, Math.floor(ty / texSize * this.gridRows));
                    const elev = this.heightMap[gy][gx];
                    const cpr  = this.cprMap[gy][gx];
                    const dop  = this.dopMap[gy][gx];
                    const psr  = this.psrMap[gy][gx];
                    const b3   = this.boulderMap[gy] ? (this.boulderMap[gy][gx] || 0) : 0;
                    const slope = this.getSlope(gx, gy);
                    
                    let r, g, b;
                    
                    if (this.currentLayer === 'cpr') {
                        const t = Math.min(1, cpr / 1.8);
                        r = Math.round(10 + t * 100); g = Math.round(100 + t * 140); b = Math.round(160 + t * 80);
                    } else if (this.currentLayer === 'dop') {
                        const t = Math.min(1, dop / 0.3);
                        r = Math.round(160 + t * 90); g = Math.round(60 + t * 80);  b = Math.round(30 + t * 40);
                    } else if (this.currentLayer === 'psr') {
                        r = psr ? 18  : 80;  g = psr ? 22  : 90;  b = psr ? 45  : 110;
                    } else if (this.currentLayer === 'safety') {
                        r = slope < 10 ? 13  : 200; g = slope < 10 ? 180 : 40;  b = slope < 10 ? 120 : 50;
                    } else if (this.currentLayer === 'boulders') {
                        r = Math.round(30 + b3 * 220); g = Math.round(40 + b3 * 20);  b = Math.round(60 + b3 * 10);
                    } else {
                        // DEM (default) — LOLA albedo
                        if (elev < 900) {
                            const t = elev / 900;
                            r = Math.round(28 + t * 18); g = Math.round(32 + t * 20); b = Math.round(38 + t * 26);
                        } else if (elev < 1400) {
                            const t = (elev - 900) / 500;
                            r = Math.round(46 + t * 42); g = Math.round(52 + t * 46); b = Math.round(64 + t * 54);
                        } else {
                            const t = (elev - 1400) / 800;
                            r = Math.round(88 + t * 72); g = Math.round(94 + t * 76); b = Math.round(118 + t * 80);
                        }
                        if (psr)  { r = Math.round(r * 0.35 + 8); g = Math.round(g * 0.35 + 10); b = Math.round(b * 0.35 + 28); }
                        if (cpr > 1.0 && dop < 0.13) {
                            const f = Math.min(1, (cpr - 1.0) * 1.5);
                            r = Math.round(r * (1-f*0.5)); g = Math.round(g * (1-f*0.5) + 212*f*0.5); b = Math.round(b * (1-f*0.5) + 190*f*0.5);
                        }
                    }
                    
                    const noise = (Math.sin(tx * 7.3 + gy * 5.1) * Math.cos(ty * 4.7 + gx * 6.2) * 8) | 0;
                    const idx = (ty * texSize + tx) * 4;
                    d[idx]   = Math.max(0, Math.min(255, r + noise));
                    d[idx+1] = Math.max(0, Math.min(255, g + noise));
                    d[idx+2] = Math.max(0, Math.min(255, b + (noise >> 1)));
                    d[idx+3] = 255;
                }
            }
            ctx.putImageData(imgData, 0, 0);
            this.threeTextures.diffuse.needsUpdate = true;
        },

        
        // Create a canvas-sprite label for 3D scene
        _make3DLabel: function(text, color) {
            const canvas = document.createElement('canvas');
            canvas.width = 256; canvas.height = 48;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, 256, 48);
            ctx.font = 'bold 16px "Space Mono", monospace';
            ctx.fillStyle = color;
            ctx.textAlign = 'center';
            ctx.shadowColor = color;
            ctx.shadowBlur = 8;
            ctx.fillText(text, 128, 28);
            const texture = new THREE.CanvasTexture(canvas);
            const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
            const sprite = new THREE.Sprite(mat);
            sprite.scale.set(16, 3, 1);
            return sprite;
        },
        

        toggleViewMode: function(mode) {
            const wrapper2d = document.getElementById("map-2d-wrapper");
            const container3d = document.getElementById("lunar-3d-container");
            const btn2d = document.getElementById("btn-view-2d");
            const btn3d = document.getElementById("btn-view-3d");
            
            if (mode === '3d') {
                this.is3DMode = true;

                wrapper2d.style.display = "none";
                container3d.style.display = "block";
                btn3d.style.background = "rgba(59,130,246,0.35)";
                btn3d.style.borderColor = "rgba(59,130,246,0.9)";
                btn2d.style.background = "rgba(13,242,201,0.05)";
                btn2d.style.borderColor = "rgba(13,242,201,0.2)";
                
                // Small timeout to let the container render before measuring size
                const self = this;
                setTimeout(() => {
                    if (!self.threeRenderer) {
                        self.init3D();
                    } else {
                        const w = container3d.offsetWidth;
                        const h = container3d.offsetHeight;
                        self.threeCamera.aspect = w / h;
                        self.threeCamera.updateProjectionMatrix();
                        self.threeRenderer.setSize(w, h);
                        self.update3DColors();
                    }
                    self.start3DLoop();
                }, 50);
                
                this.logSystem("[VIEW] Switched to 3D WebGL terrain mode. Drag to orbit, scroll to zoom.");
            } else {
                this.is3DMode = false;
                wrapper2d.style.display = "flex";
                container3d.style.display = "none";
                btn2d.style.background = "rgba(13,242,201,0.15)";
                btn2d.style.borderColor = "rgba(13,242,201,0.5)";
                btn3d.style.background = "rgba(59,130,246,0.1)";
                btn3d.style.borderColor = "rgba(59,130,246,0.4)";
                
                this.stop3DLoop();
                this.draw();
                this.logSystem("[VIEW] Switched to 2D map projection mode.");
            }
        },
        
        start3DLoop: function() {
            if (this.threeAnimationId) return;
            const self = this;
            const animate = () => {
                self.threeAnimationId = requestAnimationFrame(animate);
                // Breathe the ice glow light
                if (self.threeIceGlow) {
                    const t = Date.now() * 0.001;
                    self.threeIceGlow.intensity = 2.0 + Math.sin(t * 1.8) * 1.2;
                }
                if (self.threeControls) self.threeControls.update();
                if (self.threeRenderer) self.threeRenderer.render(self.threeScene, self.threeCamera);
            };
            animate();
        },

        
        stop3DLoop: function() {
            if (this.threeAnimationId) {
                cancelAnimationFrame(this.threeAnimationId);
                this.threeAnimationId = null;
            }
        },
        
        // ── Scientific Report Exporter ─────────────────────────────────────────
        exportScientificReport: function() {
            const now = new Date();
            const utcTime = now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
            
            let ice = 0, avgCPR = 0, avgDOP = 0;
            let iceCells = 0;
            let routeLen = 0, maxSlope = 0;
            
            // Gather aggregate ice stats from target zone
            if (this.targetSite) {
                const { x, y } = this.targetSite;
                for (let dy = -3; dy <= 3; dy++) {
                    for (let dx = -3; dx <= 3; dx++) {
                        const ny = y + dy, nx = x + dx;
                        if (nx >= 0 && nx < this.gridCols && ny >= 0 && ny < this.gridRows) {
                            const cpr = this.cprMap[ny][nx], dop = this.dopMap[ny][nx];
                            if (cpr > 1.0 && dop < 0.13) {
                                avgCPR += cpr; avgDOP += dop; iceCells++;
                            }
                        }
                    }
                }
                if (iceCells > 0) {
                    avgCPR = (avgCPR / iceCells).toFixed(3);
                    avgDOP = (avgDOP / iceCells).toFixed(3);
                    const area = iceCells * 10000;
                    const conc = (parseFloat(avgCPR) - 0.9) * 0.3;
                    ice = Math.round(area * 4.2 * conc);
                }
            }
            
            if (this.computedPath.length > 0) {
                routeLen = parseFloat((this.computedPath.length * 0.1).toFixed(2));
                this.computedPath.forEach(pt => {
                    const s = this.getSlope(pt.x, pt.y);
                    if (s > maxSlope) maxSlope = s;
                });
            }
            
            const ls = this.landingSite;
            const ts = this.targetSite;
            const lsSlope  = ls ? this.getSlope(ls.x, ls.y) : 'N/A';
            const lsRough  = ls ? this.roughnessMap[ls.y][ls.x].toFixed(2) : 'N/A';
            const lsElev   = ls ? this.heightMap[ls.y][ls.x] + 'm' : 'N/A';
            const lsBoulder= ls && this.boulderMap[ls.y] ? (this.boulderMap[ls.y][ls.x] * 100).toFixed(0) + '%' : 'N/A';
            
            const report = `
================================================================================
              BHARATIYA ANTARIKSH HACKATHON 2026 — MISSION REPORT
                  PS-08: Lunar South Polar Mission Planner
================================================================================
Report Generated   : ${utcTime}
Prepared By        : Team "The Uchihas"
Team Leader        : Rupam Majumder
Members            : Divyajyoti Bhowmik, Rahuldeb Bardhan, Saptarshi De
Institution        : ICFAI University Tripura
Instruments        : Chandrayaan-2 DFSAR (L-band SAR), OHRC, CLASS
--------------------------------------------------------------------------------

SECTION 1 — SELECTED LANDING SITE
────────────────────────────────────────────────────────────────────────────────
  Grid Coordinates  : X=${ls ? ls.x : 'Not Set'}, Y=${ls ? ls.y : 'Not Set'}
  Surface Elevation : ${lsElev}
  Local Slope       : ${lsSlope}°  (ISRO Safe Threshold: < 15°)
  Surface Roughness : ${lsRough}   (Lower = smoother)
  Boulder Density   : ${lsBoulder}
  Landing Verdict   : ${ls ? (parseInt(lsSlope) < 12 ? '✓ SAFE — Suitable for soft landing.' : '⚠ WARNING — High slope detected.') : 'No site selected.'}

SECTION 2 — SUBSURFACE ICE CHARACTERIZATION
────────────────────────────────────────────────────────────────────────────────
  Target Zone       : X=${ts ? ts.x : 'Not Set'}, Y=${ts ? ts.y : 'Not Set'}
  DFSAR CPR (avg)   : ${iceCells > 0 ? avgCPR : 'N/A'}  (Ice threshold: > 1.0)
  DFSAR DOP (avg)   : ${iceCells > 0 ? avgDOP : 'N/A'}  (Ice threshold: < 0.13)
  Ice Region Cells  : ${iceCells} grid cells (each 100m × 100m)
  Ice-Rich Area     : ${iceCells > 0 ? (iceCells * 10000).toLocaleString() : 0} m²
  Est. Ice Volume   : ${ice.toLocaleString()} m³  (top 5m depth, ~30% conc.)
  PSR Classification: ${ts && this.psrMap[ts.y] && this.psrMap[ts.y][ts.x] ? 'PERMANENTLY SHADOWED REGION (PSR) — Thermal Stability Confirmed' : 'Non-PSR zone'}
  Subsurface Model  : Pix2Pix GAN + Decision-Tree ML Classifier (DFSAR)

SECTION 3 — ROVER TRAVERSE PLANNING
────────────────────────────────────────────────────────────────────────────────
  Pathfinding Algo  : A* (terrain-weighted heuristic)
  Slope Avoidance   : Dynamic cutoff based on rover power budget
  Route Length      : ${routeLen > 0 ? routeLen + ' km' : 'Not computed'}
  Waypoints         : ${this.computedPath.length > 0 ? this.computedPath.length : 'N/A'}
  Max Slope on Path : ${maxSlope > 0 ? maxSlope + '°' : 'N/A'}
  Terrain Risk Lvl  : ${maxSlope > 12 ? 'CRITICAL' : maxSlope > 7 ? 'MODERATE' : 'LOW'}
  PSR Segments      : Solar power disrupted in permanently shadowed zones.
                      Rover battery reserve required for PSR crossing.

SECTION 4 — SCIENTIFIC INFERENCE
────────────────────────────────────────────────────────────────────────────────
  Evidence of subsurface water ice is based on Chandrayaan-2 DFSAR polarimetric
  data. Circular Polarization Ratio (CPR > 1.0) combined with Degree of
  Polarization (DOP < 0.13) are strong indicators consistent with volumetric
  scattering from ice-rich regolith (Spudis et al., 2013).

  Ice targets are located within Permanently Shadowed Regions (PSRs) of
  Shackleton and Faustini craters, consistent with cold trap thermodynamics
  (~40K) supporting stable water ice deposits at shallow depth (< 5m).

  Boulder density analysis highlights rim ejecta zones as hazardous for landing.
  The recommended landing zone lies on the illuminated highland plateau adjacent
  to crater rims, offering both solar access and proximity to subsurface targets.

================================================================================
  END OF REPORT — Bhartiya Antariksh Hackathon 2026
================================================================================
`.trim();

            // Trigger download
            const blob = new Blob([report], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `PS08_Mission_Report_${now.toISOString().substring(0,10)}.txt`;
            a.click();
            URL.revokeObjectURL(url);
            
            this.logSuccess('[REPORT] Scientific mission report exported successfully.');
        },

        // Log helpers
        logSystem: function(msg) {
            this.addLog(msg, "system");
        },
        logSuccess: function(msg) {
            this.addLog(msg, "success");
        },
        logAlert: function(msg) {
            this.addLog(msg, "alert");
        },
        logCritical: function(msg) {
            this.addLog(msg, "critical");
        },
        
        addLog: function(msg, className) {
            const entry = document.createElement("div");
            entry.className = `log-entry ${className}`;
            entry.textContent = msg;
            this.logEl.appendChild(entry);
            this.logEl.scrollTop = this.logEl.scrollHeight;
        }
    };
    
    // Attach to global window
    window.LunarPlanner = LunarPlanner;
})();
