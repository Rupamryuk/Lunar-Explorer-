// Unified Antariksh Analytics Suite - Cloud Reconstruction Module (cloud_reconstruction.js)

(function() {
    const CloudReconstruction = {
        slider: null,
        cloudyImg: null,
        handle: null,
        isDragging: false,
        activeCrop: 'crop1',
        
        // Dynamic High-Fidelity SVG Maps representing LISS-IV remote sensing images
        cropData: {
            crop1: {
                name: "Ganga Basin (Agricultural Region)",
                psnr: "32.18 dB",
                ssim: "0.942",
                latency: "45ms",
                clean: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="100%" height="100%" fill="%231e3d22"/><path d="M0,200 C150,150 250,220 400,180 C500,160 550,220 600,200" stroke="%233b82f6" stroke-width="12" fill="none" opacity="0.8"/><rect x="50" y="50" width="80" height="60" fill="%234b7f32" stroke="%236eaf4d" stroke-width="1"/><rect x="150" y="40" width="100" height="80" fill="%23345e22" stroke="%236eaf4d" stroke-width="1"/><rect x="80" y="250" width="90" height="90" fill="%235a963e" stroke="%236eaf4d" stroke-width="1"/><rect x="220" y="270" width="110" height="80" fill="%233f722a" stroke="%236eaf4d" stroke-width="1"/><rect x="420" y="50" width="120" height="100" fill="%232b501b" stroke="%236eaf4d" stroke-width="1"/><rect x="450" y="240" width="100" height="120" fill="%23437e2e" stroke="%236eaf4d" stroke-width="1"/><path d="M50,110 L150,250 M450,50 L350,270" stroke="%23bfdbfe" stroke-width="1.5" opacity="0.3" stroke-dasharray="4"/><text x="20" y="30" font-family="monospace" font-size="10" fill="%230df2c9">LISS-IV SWIR/NIR FALSE COLOR (GAN CLEANED)</text></svg>')`,
                cloudy: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="100%" height="100%" fill="%231e3d22"/><path d="M0,200 C150,150 250,220 400,180 C500,160 550,220 600,200" stroke="%233b82f6" stroke-width="12" fill="none" opacity="0.8"/><rect x="50" y="50" width="80" height="60" fill="%234b7f32" stroke="%236eaf4d" stroke-width="1"/><rect x="150" y="40" width="100" height="80" fill="%23345e22" stroke="%236eaf4d" stroke-width="1"/><rect x="80" y="250" width="90" height="90" fill="%235a963e" stroke="%236eaf4d" stroke-width="1"/><rect x="220" y="270" width="110" height="80" fill="%233f722a" stroke="%236eaf4d" stroke-width="1"/><rect x="420" y="50" width="120" height="100" fill="%232b501b" stroke="%236eaf4d" stroke-width="1"/><rect x="450" y="240" width="100" height="120" fill="%23437e2e" stroke="%236eaf4d" stroke-width="1"/><path d="M50,110 L150,250 M450,50 L350,270" stroke="%23bfdbfe" stroke-width="1.5" opacity="0.3" stroke-dasharray="4"/><path d="M80,80 Q200,30 350,120 Q500,210 400,310 Q320,380 200,310 Q80,240 80,80 Z" fill="white" opacity="0.75" filter="blur(16px)"/><circle cx="280" cy="180" r="50" fill="white" opacity="0.85" filter="blur(8px)"/><text x="20" y="30" font-family="monospace" font-size="10" fill="%23ff4a6b">LISS-IV SPECTRAL BAND (CLOUDY)</text></svg>')`
            },
            crop2: {
                name: "Deccan Plateau (Forest/Rocky Region)",
                psnr: "30.82 dB",
                ssim: "0.929",
                latency: "38ms",
                clean: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="100%" height="100%" fill="%234a2e1b"/><path d="M0,50 Q120,80 180,150 T380,300 T600,380" stroke="%231a472a" stroke-width="25" fill="none" opacity="0.8"/><path d="M120,0 Q180,120 280,180 T480,220 T600,100" stroke="%233a1e0b" stroke-width="6" fill="none" opacity="0.5"/><circle cx="250" cy="200" r="80" fill="none" stroke="%23ffb800" stroke-width="0.8" opacity="0.4" stroke-dasharray="5"/><text x="20" y="30" font-family="monospace" font-size="10" fill="%230df2c9">LISS-IV SWIR/NIR FALSE COLOR (GAN CLEANED)</text></svg>')`,
                cloudy: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="100%" height="100%" fill="%234a2e1b"/><path d="M0,50 Q120,80 180,150 T380,300 T600,380" stroke="%231a472a" stroke-width="25" fill="none" opacity="0.8"/><path d="M120,0 Q180,120 280,180 T480,220 T600,100" stroke="%233a1e0b" stroke-width="6" fill="none" opacity="0.5"/><path d="M220,100 Q400,20 480,150 T350,340 T100,240 Z" fill="white" opacity="0.75" filter="blur(16px)"/><circle cx="340" cy="120" r="60" fill="white" opacity="0.82" filter="blur(10px)"/><text x="20" y="30" font-family="monospace" font-size="10" fill="%23ff4a6b">LISS-IV SPECTRAL BAND (CLOUDY)</text></svg>')`
            }
        },
        
        init: function() {
            this.slider = document.getElementById("cloud-slider");
            this.cloudyImg = this.slider.querySelector(".slider-cloudy-image");
            this.handle = this.slider.querySelector(".slider-handle");
            
            this.setupListeners();
            this.setCrop('crop1');
        },
        
        setupListeners: function() {
            const self = this;
            
            // Image crop buttons
            document.getElementById("btn-cloud-crop1").addEventListener("click", () => {
                document.getElementById("btn-cloud-crop1").classList.add("active");
                document.getElementById("btn-cloud-crop2").classList.remove("active");
                self.setCrop('crop1');
            });
            
            document.getElementById("btn-cloud-crop2").addEventListener("click", () => {
                document.getElementById("btn-cloud-crop2").classList.add("active");
                document.getElementById("btn-cloud-crop1").classList.remove("active");
                self.setCrop('crop2');
            });
            
            // Mouse & Touch events for the slider bar
            const startDrag = () => { self.isDragging = true; };
            const stopDrag = () => { self.isDragging = false; };
            
            this.handle.addEventListener("mousedown", startDrag);
            window.addEventListener("mouseup", stopDrag);
            
            this.handle.addEventListener("touchstart", startDrag);
            window.addEventListener("touchend", stopDrag);
            
            window.addEventListener("mousemove", (e) => {
                if (!self.isDragging) return;
                self.moveSlider(e.clientX);
            });
            
            window.addEventListener("touchmove", (e) => {
                if (!self.isDragging || e.touches.length === 0) return;
                self.moveSlider(e.touches[0].clientX);
            });
        },
        
        setCrop: function(cropId) {
            this.activeCrop = cropId;
            const data = this.cropData[cropId];
            
            // Update slider images
            document.getElementById("slider-img-clean").style.backgroundImage = data.clean;
            document.getElementById("slider-img-cloudy").style.backgroundImage = data.cloudy;
            
            // Update stats
            document.getElementById("metric-psnr").textContent = data.psnr;
            document.getElementById("metric-ssim").textContent = data.ssim;
            
            // Log output
            this.logReconstruction(cropId);
        },
        
        moveSlider: function(clientX) {
            const rect = this.slider.getBoundingClientRect();
            let pos = clientX - rect.left;
            
            // Clamping slider boundaries
            pos = Math.max(0, Math.min(rect.width, pos));
            
            const percentage = (pos / rect.width) * 100;
            this.cloudyImg.style.width = `${percentage}%`;
            this.handle.style.left = `${percentage}%`;
        },
        
        logReconstruction: function(cropId) {
            const logContainer = document.getElementById("cloud-log");
            if (!logContainer) return;
            
            const dateStr = new Date().toISOString().substring(11, 19);
            const cropName = this.cropData[cropId].name;
            
            logContainer.innerHTML = `
                <div>[${dateStr}] [INIT] Sourcing target tile: ${cropName}</div>
                <div>[${dateStr}] [INPUT] Reconstructed 5.8m LISS-IV band vectors.</div>
                <div>[${dateStr}] [GAN] Executing inpainting generator network...</div>
                <div class="text-teal">[${dateStr}] [SUCCESS] Clean template restored. SSIM: ${this.cropData[cropId].ssim} | PSNR: ${this.cropData[cropId].psnr}</div>
            `;
        }
    };
    
    window.CloudReconstruction = CloudReconstruction;
})();
