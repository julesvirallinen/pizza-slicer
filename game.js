class PizzaSlicerGame {
    constructor() {
        this.canvas = document.getElementById('pizzaCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.centerX = this.canvas.width / 2;
        this.centerY = this.canvas.height / 2;
        this.pizzaRadius = 220;
        this.cuts = []; // Array of {x1, y1, x2, y2} line segments
        this.requiredSlices = 6;
        this.isDrawing = false;
        this.currentCut = null;
		this.isStarted = false;
        this.participants = [
			'Willie', 'Ilmari', 'Jules', 'Silva', 'Kia', 'Pinja',
			'Eetu', 'Yogi', 'Joonas', 'Jukka', 'Joni', 'Jules', "Juha", "Jorma", "Claude"
        ];
		
		// Deterministic RNG and precomputed visual elements for stable rendering
		this.rng = this.createRng(2025);
		this.precomputed = this.precomputePizzaTextures();
		
		this.init();
    }

	init() {
        this.setupEventListeners();
        this.updateRequiredSlices();
    }

    setupEventListeners() {
        // Mouse events
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('mouseleave', () => this.handleMouseLeave());
        
        // Touch events for mobile
        this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e));
        this.canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e));
        this.canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e));
        this.canvas.addEventListener('touchcancel', () => this.handleMouseLeave());
        
		document.getElementById('new-meeting').addEventListener('click', () => this.reset());
        document.getElementById('reset-cuts').addEventListener('click', () => this.resetCuts());
        document.getElementById('check').addEventListener('click', () => this.checkResult());
		document.getElementById('slices').addEventListener('input', (e) => {
            this.requiredSlices = parseInt(e.target.value);
            this.updateRequiredSlices();
			this.reset(false);
        });

		// Preset buttons
		const presetButtons = document.querySelectorAll('.preset-button');
		presetButtons.forEach(btn => {
			btn.addEventListener('click', () => {
				presetButtons.forEach(b => b.classList.remove('active'));
				btn.classList.add('active');
				const v = parseInt(btn.getAttribute('data-slices'));
				document.getElementById('slices').value = String(v);
				this.requiredSlices = v;
				this.updateRequiredSlices();
				this.reset(false);
			});
		});

		document.getElementById('start').addEventListener('click', () => {
			this.startGame();
		});
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    getTouchPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const touch = e.touches[0] || e.changedTouches[0];
        return {
            x: (touch.clientX - rect.left) * scaleX,
            y: (touch.clientY - rect.top) * scaleY
        };
    }

	handleMouseDown(e) {
		if (!this.isStarted) return;
        const pos = this.getMousePos(e);
        this.isDrawing = true;
        this.currentCut = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
    }

	handleMouseMove(e) {
		if (!this.isStarted) return;
        if (!this.isDrawing) return;
        const pos = this.getMousePos(e);
        this.currentCut.x2 = pos.x;
        this.currentCut.y2 = pos.y;
        this.draw();
    }

	handleMouseUp(e) {
		if (!this.isStarted) return;
        if (!this.isDrawing) return;
        const pos = this.getMousePos(e);
        this.currentCut.x2 = pos.x;
        this.currentCut.y2 = pos.y;
        
        // Check if the line intersects the pizza
        if (this.lineIntersectsPizza(this.currentCut)) {
            this.cuts.push({ ...this.currentCut });
            this.updateCutCount();
        }
        
        this.isDrawing = false;
        this.currentCut = null;
        this.draw();
        document.getElementById('result').classList.add('hidden');
    }

    handleMouseLeave() {
        if (this.isDrawing) {
            this.isDrawing = false;
            this.currentCut = null;
            this.draw();
        }
    }

    handleTouchStart(e) {
        e.preventDefault(); // Prevent scrolling while cutting
        if (!this.isStarted) return;
        const pos = this.getTouchPos(e);
        this.isDrawing = true;
        this.currentCut = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
    }

    handleTouchMove(e) {
        e.preventDefault(); // Prevent scrolling while cutting
        if (!this.isStarted) return;
        if (!this.isDrawing) return;
        const pos = this.getTouchPos(e);
        this.currentCut.x2 = pos.x;
        this.currentCut.y2 = pos.y;
        this.draw();
    }

    handleTouchEnd(e) {
        e.preventDefault();
        if (!this.isStarted) return;
        if (!this.isDrawing) return;
        const pos = this.getTouchPos(e);
        this.currentCut.x2 = pos.x;
        this.currentCut.y2 = pos.y;
        
        // Check if the line intersects the pizza
        if (this.lineIntersectsPizza(this.currentCut)) {
            this.cuts.push({ ...this.currentCut });
            this.updateCutCount();
        }
        
        this.isDrawing = false;
        this.currentCut = null;
        this.draw();
        document.getElementById('result').classList.add('hidden');
    }

    lineIntersectsPizza(line) {
        // Check if line segment intersects the pizza circle
        const intersections = this.getLineCircleIntersections(line);
        return intersections.length > 0;
    }

    getLineCircleIntersections(line) {
        // Find where a line segment intersects the pizza circle
        const dx = line.x2 - line.x1;
        const dy = line.y2 - line.y1;
        const fx = line.x1 - this.centerX;
        const fy = line.y1 - this.centerY;
        
        const a = dx * dx + dy * dy;
        const b = 2 * (fx * dx + fy * dy);
        const c = fx * fx + fy * fy - this.pizzaRadius * this.pizzaRadius;
        
        const discriminant = b * b - 4 * a * c;
        
        if (discriminant < 0 || a === 0) return [];
        
        const t1 = (-b - Math.sqrt(discriminant)) / (2 * a);
        const t2 = (-b + Math.sqrt(discriminant)) / (2 * a);
        
        const intersections = [];
        
        // Extend the line slightly beyond the segment to catch edge cases
        const epsilon = 0.1;
        if (t1 >= -epsilon && t1 <= 1 + epsilon) {
            intersections.push({
                x: line.x1 + t1 * dx,
                y: line.y1 + t1 * dy,
                t: t1
            });
        }
        if (t2 >= -epsilon && t2 <= 1 + epsilon && Math.abs(t2 - t1) > 0.01) {
            intersections.push({
                x: line.x1 + t2 * dx,
                y: line.y1 + t2 * dy,
                t: t2
            });
        }
        
        return intersections;
    }

    startGame() {
        this.isStarted = true;
        
        // Hide selection phase, show game phase
        document.getElementById('selection-phase').classList.add('hidden');
        document.getElementById('game-phase').classList.remove('hidden');
        
        // Draw pizza for the first time
        this.drawPizza();
    }

    updateRequiredSlices() {
        const slicesText = document.getElementById('required-slices');
        slicesText.textContent = this.requiredSlices;
    }

    updateCutCount() {
        document.getElementById('cut-count').textContent = this.cuts.length;
    }

    resetCuts() {
        this.cuts = [];
        this.currentCut = null;
        this.isDrawing = false;
        this.draw();
        this.updateCutCount();
        document.getElementById('result').classList.add('hidden');
        document.getElementById('pieces-display').classList.add('hidden');
    }

	reset(resetStart = true) {
        this.cuts = [];
        this.currentCut = null;
        this.isDrawing = false;
		if (resetStart) {
			this.isStarted = false;
            
            // Show selection phase, hide game phase
            document.getElementById('selection-phase').classList.remove('hidden');
            document.getElementById('game-phase').classList.add('hidden');
		} else {
            this.draw();
        }
        this.updateCutCount();
        document.getElementById('result').classList.add('hidden');
        document.getElementById('pieces-display').classList.add('hidden');
    }

    drawPizza() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw shadow
        this.ctx.beginPath();
        this.ctx.arc(this.centerX + 3, this.centerY + 3, this.pizzaRadius, 0, Math.PI * 2);
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        this.ctx.fill();

        // Draw crust (outer ring)
        const crustGradient = this.ctx.createRadialGradient(
            this.centerX, this.centerY, this.pizzaRadius - 25,
            this.centerX, this.centerY, this.pizzaRadius
        );
        crustGradient.addColorStop(0, '#d4a574');
        crustGradient.addColorStop(0.5, '#c8955e');
        crustGradient.addColorStop(1, '#b8803f');

        this.ctx.beginPath();
        this.ctx.arc(this.centerX, this.centerY, this.pizzaRadius, 0, Math.PI * 2);
        this.ctx.fillStyle = crustGradient;
        this.ctx.fill();

		// Draw sauce ring (peeking under cheese near the edge)
		this.drawSauceRing();

		// Draw cheese base
        const cheeseGradient = this.ctx.createRadialGradient(
            this.centerX - 30, this.centerY - 30, 0,
            this.centerX, this.centerY, this.pizzaRadius - 20
        );
        cheeseGradient.addColorStop(0, '#ffd97d');
        cheeseGradient.addColorStop(0.5, '#f4c430');
        cheeseGradient.addColorStop(1, '#d4a037');

        this.ctx.beginPath();
        this.ctx.arc(this.centerX, this.centerY, this.pizzaRadius - 20, 0, Math.PI * 2);
        this.ctx.fillStyle = cheeseGradient;
        this.ctx.fill();

		// Add cheese texture/bubbles
        this.drawCheeseTexture();

		// Modern mozzarella patches and oil shine
		this.drawMozzarellaPatches();
		this.drawOilShine();

		// Oregano specks
		this.drawOreganoSpecks();

        // Draw toppings
        this.drawToppings();

		// Crust char marks
		this.drawCrustChars();

        // Subtle crust outline
        this.ctx.beginPath();
        this.ctx.arc(this.centerX, this.centerY, this.pizzaRadius, 0, Math.PI * 2);
        this.ctx.strokeStyle = 'rgba(139, 90, 43, 0.3)';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
    }

    drawCheeseTexture() {
        // Add subtle cheese bubbles/texture
        const bubbles = [
            { x: -50, y: -80, r: 8 },
            { x: 70, y: -30, r: 6 },
            { x: -90, y: 20, r: 7 },
            { x: 30, y: 70, r: 5 },
            { x: -20, y: 50, r: 6 },
            { x: 80, y: 80, r: 7 },
            { x: -70, y: -30, r: 5 },
        ];

        bubbles.forEach(bubble => {
            this.ctx.beginPath();
            this.ctx.arc(
                this.centerX + bubble.x,
                this.centerY + bubble.y,
                bubble.r,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
            this.ctx.fill();
        });
    }

	// ===== 2025 Visuals Helpers =====
	createRng(seed) {
		// Mulberry32 deterministic PRNG
		let t = seed >>> 0;
		return () => {
			t += 0x6D2B79F5;
			let x = Math.imul(t ^ (t >>> 15), 1 | t);
			x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
			return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
		};
	}

	precomputePizzaTextures() {
		// Precompute oregano specks, oil shines, mozzarella patches, crust chars
		const oregano = [];
		const speckCount = 160;
		for (let i = 0; i < speckCount; i++) {
			const ang = this.rng() * Math.PI * 2;
			const rad = (this.pizzaRadius - 28) * Math.sqrt(this.rng());
			const x = this.centerX + Math.cos(ang) * rad;
			const y = this.centerY + Math.sin(ang) * rad;
			const r = 0.9 + this.rng() * 1.6;
			const a = 0.25 + this.rng() * 0.35;
			oregano.push({ x, y, r, a });
		}

		const mozz = [];
		const mozzCount = 12;
		for (let i = 0; i < mozzCount; i++) {
			const ang = this.rng() * Math.PI * 2;
			const rad = (this.pizzaRadius - 50) * Math.sqrt(this.rng());
			const x = this.centerX + Math.cos(ang) * rad;
			const y = this.centerY + Math.sin(ang) * rad;
			const rx = 20 + this.rng() * 36;
			const ry = 14 + this.rng() * 22;
			const rot = this.rng() * Math.PI;
			mozz.push({ x, y, rx, ry, rot });
		}

		const oil = [];
		const oilCount = 8;
		for (let i = 0; i < oilCount; i++) {
			const start = this.rng() * Math.PI * 2;
			const len = 0.18 + this.rng() * 0.22;
			const inner = this.pizzaRadius - (65 + this.rng() * 35);
			const width = 3 + this.rng() * 3;
			oil.push({ start, len, inner, width });
		}

		const chars = [];
		const charCount = 34;
		for (let i = 0; i < charCount; i++) {
			const ang = this.rng() * Math.PI * 2;
			const len = 0.05 + this.rng() * 0.12;
			const thickness = 1 + this.rng() * 2;
			chars.push({ ang, len, thickness });
		}

		return { oregano, mozz, oil, chars };
	}

	drawSauceRing() {
		const outer = this.pizzaRadius - 24;
		const inner = this.pizzaRadius - 38;
		const g = this.ctx.createRadialGradient(
			this.centerX, this.centerY, inner,
			this.centerX, this.centerY, outer
		);
		g.addColorStop(0, 'rgba(178, 28, 10, 0.55)');
		g.addColorStop(1, 'rgba(212, 63, 32, 0.35)');
		this.ctx.save();
		this.ctx.beginPath();
		this.ctx.arc(this.centerX, this.centerY, outer, 0, Math.PI * 2);
		this.ctx.arc(this.centerX, this.centerY, inner, 0, Math.PI * 2, true);
		this.ctx.closePath();
		this.ctx.fillStyle = g;
		this.ctx.fill();
		this.ctx.restore();
	}

	drawMozzarellaPatches() {
		const ctx = this.ctx;
		ctx.save();
		this.precomputed.mozz.forEach(p => {
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.rotate(p.rot);
			ctx.shadowColor = 'rgba(255,255,220,0.4)';
			ctx.shadowBlur = 6;
			ctx.beginPath();
			ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(255, 247, 214, 0.35)';
			ctx.fill();
			ctx.restore();
		});
		ctx.restore();
	}

	drawOilShine() {
		const ctx = this.ctx;
		ctx.save();
		ctx.lineCap = 'round';
		this.precomputed.oil.forEach(seg => {
			ctx.beginPath();
			ctx.strokeStyle = 'rgba(255,255,255,0.22)';
			ctx.lineWidth = seg.width;
			ctx.arc(this.centerX, this.centerY, seg.inner, seg.start, seg.start + seg.len);
			ctx.stroke();

			ctx.beginPath();
			ctx.strokeStyle = 'rgba(255,220,120,0.15)';
			ctx.lineWidth = Math.max(1, seg.width - 1);
			ctx.arc(this.centerX, this.centerY, seg.inner + 6, seg.start + 0.02, seg.start + seg.len - 0.02);
			ctx.stroke();
		});
		ctx.restore();
	}

	drawOreganoSpecks() {
		const ctx = this.ctx;
		this.precomputed.oregano.forEach(s => {
			ctx.beginPath();
			ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
			ctx.fillStyle = `rgba(73, 122, 64, ${s.a})`;
			ctx.fill();
		});
	}

	drawCrustChars() {
		const ctx = this.ctx;
		ctx.save();
		this.precomputed.chars.forEach(c => {
			ctx.beginPath();
			ctx.strokeStyle = 'rgba(80, 40, 15, 0.55)';
			ctx.lineWidth = c.thickness;
			const r = this.pizzaRadius - 3;
			ctx.arc(this.centerX, this.centerY, r, c.ang, c.ang + c.len);
			ctx.stroke();
		});
		ctx.restore();
	}

    drawToppings() {
        // Mushrooms (draw first so they're under other toppings)
        const mushrooms = [
            { x: -150, y: -60, size: 18 },
            { x: 80, y: -130, size: 16 },
            { x: -110, y: 90, size: 17 },
            { x: 160, y: 30, size: 15 },
            { x: 40, y: 150, size: 16 },
            { x: -60, y: -120, size: 14 },
            { x: 130, y: -80, size: 15 },
            { x: -140, y: 50, size: 16 },
        ];

        mushrooms.forEach(mush => {
            // Shadow
            this.ctx.beginPath();
            this.ctx.ellipse(
                this.centerX + mush.x + 1,
                this.centerY + mush.y + 1,
                mush.size * 0.8,
                mush.size * 0.6,
                0.3,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
            this.ctx.fill();

            // Mushroom cap
            this.ctx.beginPath();
            this.ctx.ellipse(
                this.centerX + mush.x,
                this.centerY + mush.y,
                mush.size * 0.8,
                mush.size * 0.6,
                0.3,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = '#e8dcc4';
            this.ctx.fill();
            this.ctx.strokeStyle = '#d4c4a8';
            this.ctx.lineWidth = 1;
            this.ctx.stroke();

            // Mushroom gills
            this.ctx.beginPath();
            this.ctx.ellipse(
                this.centerX + mush.x - 2,
                this.centerY + mush.y + 2,
                mush.size * 0.5,
                mush.size * 0.35,
                0.3,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = '#c9b99a';
            this.ctx.fill();
        });

        // Bell peppers
        const peppers = [
            { x: -80, y: -140, size: 16, color: '#e74c3c' },
            { x: 140, y: -90, size: 14, color: '#e67e22' },
            { x: -150, y: 60, size: 15, color: '#e74c3c' },
            { x: 100, y: 110, size: 14, color: '#f39c12' },
            { x: -40, y: 150, size: 13, color: '#e67e22' },
            { x: 170, y: -30, size: 15, color: '#e74c3c' },
            { x: 50, y: -160, size: 14, color: '#f39c12' },
        ];

        peppers.forEach((pepper, index) => {
            this.ctx.save();
            this.ctx.translate(this.centerX + pepper.x, this.centerY + pepper.y);
            // Use deterministic rotation based on position instead of random
            this.ctx.rotate((pepper.x + pepper.y) * 0.1 + index);
            
            // Pepper strip
            this.ctx.beginPath();
            this.ctx.rect(-pepper.size * 0.8, -pepper.size * 0.3, pepper.size * 1.6, pepper.size * 0.6);
            this.ctx.fillStyle = pepper.color;
            this.ctx.fill();
            
            // Highlight
            this.ctx.beginPath();
            this.ctx.rect(-pepper.size * 0.5, -pepper.size * 0.2, pepper.size * 0.8, pepper.size * 0.15);
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            this.ctx.fill();
            
            this.ctx.restore();
        });

        // Black olives
        const olives = [
            { x: -50, y: -80, r: 10 },
            { x: 120, y: -40, r: 9 },
            { x: -130, y: 120, r: 11 },
            { x: 60, y: 80, r: 10 },
            { x: -160, y: -20, r: 10 },
            { x: 140, y: 140, r: 9 },
            { x: 30, y: -140, r: 10 },
            { x: -100, y: -110, r: 9 },
        ];

        olives.forEach(olive => {
            // Shadow
            this.ctx.beginPath();
            this.ctx.arc(
                this.centerX + olive.x + 1,
                this.centerY + olive.y + 1,
                olive.r,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            this.ctx.fill();

            // Olive
            this.ctx.beginPath();
            this.ctx.arc(
                this.centerX + olive.x,
                this.centerY + olive.y,
                olive.r,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = '#2c3e50';
            this.ctx.fill();

            // Highlight
            this.ctx.beginPath();
            this.ctx.arc(
                this.centerX + olive.x - olive.r * 0.3,
                this.centerY + olive.y - olive.r * 0.3,
                olive.r * 0.3,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            this.ctx.fill();

            // Center hole (sliced olives)
            this.ctx.beginPath();
            this.ctx.arc(
                this.centerX + olive.x,
                this.centerY + olive.y,
                olive.r * 0.35,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = '#f4c430';
            this.ctx.fill();
        });

        // Pepperoni slices
        const pepperonis = [
            { x: -120, y: -80, r: 20 },
            { x: 100, y: -110, r: 18 },
            { x: -60, y: 130, r: 22 },
            { x: 140, y: 70, r: 19 },
            { x: -140, y: 110, r: 21 },
            { x: 80, y: 140, r: 20 },
            { x: -100, y: -150, r: 18 },
            { x: 160, y: -60, r: 20 },
            { x: 20, y: -90, r: 19 },
            { x: -150, y: -120, r: 20 },
            { x: 30, y: 110, r: 18 },
            { x: -90, y: 20, r: 19 },
            { x: 110, y: -30, r: 20 },
            { x: -30, y: -120, r: 18 },
            { x: 70, y: 50, r: 19 },
        ];

        pepperonis.forEach((pep, index) => {
            // Shadow
            this.ctx.beginPath();
            this.ctx.arc(
                this.centerX + pep.x + 1,
                this.centerY + pep.y + 1,
                pep.r,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            this.ctx.fill();

            // Main pepperoni
            const pepGradient = this.ctx.createRadialGradient(
                this.centerX + pep.x - pep.r * 0.3,
                this.centerY + pep.y - pep.r * 0.3,
                0,
                this.centerX + pep.x,
                this.centerY + pep.y,
                pep.r
            );
            pepGradient.addColorStop(0, '#e74c3c');
            pepGradient.addColorStop(0.6, '#c0392b');
            pepGradient.addColorStop(1, '#922b21');

            this.ctx.beginPath();
            this.ctx.arc(
                this.centerX + pep.x,
                this.centerY + pep.y,
                pep.r,
                0,
                Math.PI * 2
            );
            this.ctx.fillStyle = pepGradient;
            this.ctx.fill();

            // Pepperoni texture spots - use deterministic positions based on index
            const spots = 3 + (index % 3);
            for (let i = 0; i < spots; i++) {
                // Use deterministic angle and distance based on index and i
                const angle = (index * 0.5 + i * 2.1) % (Math.PI * 2);
                const dist = ((index + i * 7) % 10) / 20 * pep.r;
                this.ctx.beginPath();
                this.ctx.arc(
                    this.centerX + pep.x + Math.cos(angle) * dist,
                    this.centerY + pep.y + Math.sin(angle) * dist,
                    pep.r * 0.12,
                    0,
                    Math.PI * 2
                );
                this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                this.ctx.fill();
            }
        });

        // Onion slices
        const onions = [
            { x: 40, y: -130, size: 16 },
            { x: -150, y: -30, size: 14 },
            { x: 90, y: 40, size: 15 },
            { x: -100, y: 140, size: 13 },
            { x: 150, y: 100, size: 14 },
        ];

        onions.forEach(onion => {
            this.ctx.save();
            this.ctx.translate(this.centerX + onion.x, this.centerY + onion.y);
            
            // Onion ring
            this.ctx.beginPath();
            this.ctx.arc(0, 0, onion.size, 0, Math.PI * 2);
            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
            this.ctx.lineWidth = 3;
            this.ctx.stroke();
            
            // Inner ring
            this.ctx.beginPath();
            this.ctx.arc(0, 0, onion.size * 0.6, 0, Math.PI * 2);
            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
            
            this.ctx.restore();
        });

        // Basil leaves (on top)
        const basils = [
            { x: 0, y: -60, size: 15, rotation: 0.3 },
            { x: -80, y: -40, size: 12, rotation: -0.5 },
            { x: 100, y: 60, size: 14, rotation: 1.2 },
            { x: 130, y: -120, size: 13, rotation: 0.8 },
            { x: -120, y: -100, size: 14, rotation: -0.9 },
            { x: -50, y: 120, size: 13, rotation: 0.5 },
        ];

        basils.forEach(basil => {
            this.ctx.save();
            this.ctx.translate(this.centerX + basil.x, this.centerY + basil.y);
            this.ctx.rotate(basil.rotation);

            // Basil leaf shape
            this.ctx.beginPath();
            this.ctx.ellipse(0, 0, basil.size, basil.size * 0.6, 0, 0, Math.PI * 2);
            this.ctx.fillStyle = '#27ae60';
            this.ctx.fill();

            // Leaf vein
            this.ctx.beginPath();
            this.ctx.moveTo(-basil.size * 0.7, 0);
            this.ctx.lineTo(basil.size * 0.7, 0);
            this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
            this.ctx.lineWidth = 1;
            this.ctx.stroke();

            this.ctx.restore();
        });
    }

    drawCuts() {
        this.ctx.strokeStyle = '#2c3e50';
        this.ctx.lineWidth = 3;
        this.ctx.lineCap = 'round';

        // Draw completed cuts
        this.cuts.forEach((cut) => {
            this.ctx.beginPath();
            this.ctx.moveTo(cut.x1, cut.y1);
            this.ctx.lineTo(cut.x2, cut.y2);
            this.ctx.stroke();
        });

        // Draw current cut being drawn
        if (this.currentCut && this.isDrawing) {
            this.ctx.strokeStyle = '#e74c3c';
            this.ctx.setLineDash([5, 5]);
            this.ctx.beginPath();
            this.ctx.moveTo(this.currentCut.x1, this.currentCut.y1);
            this.ctx.lineTo(this.currentCut.x2, this.currentCut.y2);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
        }
    }

    draw() {
        this.drawPizza();
        this.drawCuts();
    }

    checkResult() {
        if (this.cuts.length === 0) {
            this.showResult('No cuts made yet! The meeting participants are still waiting...', 'poor');
            return;
        }

        // Calculate the areas of all resulting pieces
        const pieces = this.calculatePieceAreas();
        
        if (pieces.length < this.requiredSlices) {
            const missing = this.requiredSlices - pieces.length;
            let msg = `Only ${pieces.length} slice${pieces.length !== 1 ? 's' : ''} created. ${missing} ${missing === 1 ? 'person gets' : 'people get'} no pizza! 😢`;
            if (this.requiredSlices > 6 && Math.random() < 0.1) {
                msg += ` 💡 Maybe consider a smaller meeting group?`;
            }
            this.showResult(msg, 'poor');
            
            // Still show distribution, but with some people getting nothing
            const avgArea = pieces.reduce((sum, area) => sum + area, 0) / pieces.length;
            this.displayPieces(pieces, avgArea, true);
            return;
        }

        if (pieces.length > this.requiredSlices) {
            let msg = `Too many slices! You have ${pieces.length} slices but only ${this.requiredSlices} people.`;
            if (this.requiredSlices > 6 && Math.random() < 0.1) {
                msg += ` 💡 Maybe consider a smaller meeting group?`;
            }
            this.showResult(msg, 'poor');
            return;
        }

        // Calculate statistics
        const avgArea = pieces.reduce((sum, area) => sum + area, 0) / pieces.length;
        const deviations = pieces.map(area => Math.abs(area - avgArea));
        const maxDeviation = Math.max(...deviations);
        const percentError = (maxDeviation / avgArea) * 100;

        // Score based on how close to equal the pieces are
        let message, className;
        
        if (percentError < 2) {
            message = `🎉 PERFECT division! Everyone gets equal shares (±${percentError.toFixed(1)}%). No complaints!`;
            className = 'perfect';
        } else if (percentError < 5) {
            message = `👍 Fair enough! Max difference: ${percentError.toFixed(1)}%. Most people are happy!`;
            className = 'good';
        } else if (percentError < 15) {
            message = `😐 Somewhat uneven. Max difference: ${percentError.toFixed(1)}%. Someone might complain...`;
            className = 'okay';
            if (this.requiredSlices > 6 && Math.random() < 0.1) {
                message += ` 💡 Try a smaller meeting group?`;
            }
        } else {
            message = `😠 Very unfair! Max difference: ${percentError.toFixed(1)}%. Expect office drama!`;
            className = 'poor';
            if (this.requiredSlices > 6 && Math.random() < 0.1) {
                message += ` 💡 Consider a smaller meeting group!`;
            }
        }

        this.showResult(message, className);
        this.displayPieces(pieces, avgArea, false);
    }

    calculatePieceAreas() {
        // This is a simplified approximation using a grid-based approach
        // More accurate than trying to do complex polygon intersection math
        const gridSize = 200;
        const cellArea = (this.pizzaRadius * 2 / gridSize) ** 2;
        const grid = [];
        
        // Initialize grid - mark which cells are inside the pizza
        for (let i = 0; i < gridSize; i++) {
            grid[i] = [];
            for (let j = 0; j < gridSize; j++) {
                const x = this.centerX - this.pizzaRadius + (i / gridSize) * (this.pizzaRadius * 2);
                const y = this.centerY - this.pizzaRadius + (j / gridSize) * (this.pizzaRadius * 2);
                const dist = Math.sqrt((x - this.centerX) ** 2 + (y - this.centerY) ** 2);
                grid[i][j] = dist <= this.pizzaRadius ? -1 : -2; // -1 = unassigned, -2 = outside pizza
            }
        }

        // Assign each cell to a piece based on which cuts it's on which side of
        for (let i = 0; i < gridSize; i++) {
            for (let j = 0; j < gridSize; j++) {
                if (grid[i][j] === -2) continue;
                
                const x = this.centerX - this.pizzaRadius + (i / gridSize) * (this.pizzaRadius * 2);
                const y = this.centerY - this.pizzaRadius + (j / gridSize) * (this.pizzaRadius * 2);
                
                // Create a signature for this cell based on which side of each cut it's on
                let signature = 0;
                for (let k = 0; k < this.cuts.length; k++) {
                    const cut = this.cuts[k];
                    const side = this.pointSideOfLine(x, y, cut);
                    if (side > 0) {
                        signature |= (1 << k);
                    }
                }
                
                grid[i][j] = signature;
            }
        }

        // Count cells in each piece
        const pieceCounts = {};
        for (let i = 0; i < gridSize; i++) {
            for (let j = 0; j < gridSize; j++) {
                if (grid[i][j] >= 0) {
                    pieceCounts[grid[i][j]] = (pieceCounts[grid[i][j]] || 0) + 1;
                }
            }
        }

        // Store signatures for later use
        this.pieceSignatures = Object.keys(pieceCounts).map(sig => parseInt(sig));

        // Convert counts to areas
        return Object.values(pieceCounts).map(count => count * cellArea);
    }

    pointSideOfLine(x, y, line) {
        // Returns positive if point is on one side, negative if on the other
        return (line.x2 - line.x1) * (y - line.y1) - (line.y2 - line.y1) * (x - line.x1);
    }

    showResult(message, className) {
        const resultDiv = document.getElementById('result');
        resultDiv.textContent = message;
        resultDiv.className = `result ${className}`;
        
        // Smooth scroll to result after a brief delay
        setTimeout(() => {
            resultDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 100);
    }

    displayPieces(pieces, avgArea, hasStarving = false) {
        const display = document.getElementById('pieces-display');
        display.classList.remove('hidden');

        // Sort pieces from smallest to largest
        const sortedPieces = pieces
            .map((area, index) => ({ 
                area, 
                index, 
                signature: this.pieceSignatures[index],
                cells: this.getPieceCells(this.pieceSignatures[index])
            }))
            .sort((a, b) => a.area - b.area);

        const totalArea = pieces.reduce((sum, area) => sum + area, 0);

        let html = '<h3>Pizza Distribution 📊</h3><div class="pieces-grid">';

        sortedPieces.forEach(({ area, index, signature, cells }, sortIndex) => {
            const participant = this.participants[index];
            const percentage = (area / totalArea * 100).toFixed(1);
            const deviation = ((area - avgArea) / avgArea * 100).toFixed(1);
            const isSmallest = sortIndex === 0 && !hasStarving;
            const isLargest = sortIndex === sortedPieces.length - 1;
            
            const cardClass = isSmallest ? 'smallest' : (isLargest ? 'largest' : '');
            const label = isSmallest ? '🔻 Smallest' : (isLargest ? '🔺 Largest' : '');
            
            const canvasId = `piece-canvas-${sortIndex}`;
            
            html += `
                <div class="piece-card ${cardClass}">
                    <canvas id="${canvasId}" width="100" height="100" class="piece-canvas"></canvas>
                    <div class="participant">${participant}</div>
                    <div class="size">${percentage}%</div>
                    <div class="percentage">${deviation > 0 ? '+' : ''}${deviation}% vs avg</div>
                    ${label ? `<div class="piece-label">${label}</div>` : ''}
                </div>
            `;
        });

        // Add empty cards for people who get no pizza
        if (hasStarving) {
            const starvingCount = this.requiredSlices - pieces.length;
            for (let i = 0; i < starvingCount; i++) {
                const participantIndex = pieces.length + i;
                const participant = this.participants[participantIndex];
                html += `
                    <div class="piece-card no-pizza">
                        <div class="no-pizza-icon">😢</div>
                        <div class="participant">${participant}</div>
                        <div class="size">0%</div>
                        <div class="percentage">No pizza!</div>
                        <div class="piece-label">🚫 Nothing</div>
                    </div>
                `;
            }
        }

        html += '</div>';
        display.innerHTML = html;

        // Now draw each piece
        sortedPieces.forEach(({ cells }, sortIndex) => {
            this.drawPieceCanvas(`piece-canvas-${sortIndex}`, cells);
        });
        
        // Smooth scroll to pieces display after a brief delay
        setTimeout(() => {
            display.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 100);
    }

    getPieceCells(targetSignature) {
        // Get all the grid cells that belong to this piece signature
        const gridSize = 200;
        const cells = [];
        
        for (let i = 0; i < gridSize; i++) {
            for (let j = 0; j < gridSize; j++) {
                const x = this.centerX - this.pizzaRadius + (i / gridSize) * (this.pizzaRadius * 2);
                const y = this.centerY - this.pizzaRadius + (j / gridSize) * (this.pizzaRadius * 2);
                const dist = Math.sqrt((x - this.centerX) ** 2 + (y - this.centerY) ** 2);
                
                if (dist <= this.pizzaRadius) {
                    let signature = 0;
                    for (let k = 0; k < this.cuts.length; k++) {
                        const cut = this.cuts[k];
                        const side = this.pointSideOfLine(x, y, cut);
                        if (side > 0) {
                            signature |= (1 << k);
                        }
                    }
                    
                    if (signature === targetSignature) {
                        cells.push({ x, y });
                    }
                }
            }
        }
        
        return cells;
    }

    drawPieceCanvas(canvasId, cells) {
        const canvas = document.getElementById(canvasId);
        if (!canvas || cells.length === 0) return;
        
        const ctx = canvas.getContext('2d');
        const size = 100;
        
        // Clear canvas
        ctx.clearRect(0, 0, size, size);
        
        // Find bounds of this piece
        const xs = cells.map(c => c.x);
        const ys = cells.map(c => c.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        
        const pieceWidth = maxX - minX;
        const pieceHeight = maxY - minY;
        const scale = Math.min(size / pieceWidth, size / pieceHeight) * 0.8;
        
        // Center the piece
        const offsetX = (size - pieceWidth * scale) / 2 - minX * scale;
        const offsetY = (size - pieceHeight * scale) / 2 - minY * scale;
        
        // Draw each cell as a small rectangle
        const cellSize = (this.pizzaRadius * 2 / 200) * scale;
        
        cells.forEach(cell => {
            const px = cell.x * scale + offsetX;
            const py = cell.y * scale + offsetY;
            
            // Determine if this point is near the pizza edge for crust
            const distFromCenter = Math.sqrt(
                (cell.x - this.centerX) ** 2 + 
                (cell.y - this.centerY) ** 2
            );
            const isNearCrust = distFromCenter > this.pizzaRadius - 20;
            
            ctx.fillStyle = isNearCrust ? '#c8955e' : '#f4c430';
            ctx.fillRect(px, py, cellSize + 0.5, cellSize + 0.5);
        });
        
        // Draw outline
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.beginPath();
        
        // Simple outline by tracing the boundary
        const sortedCells = cells.sort((a, b) => {
            const angleA = Math.atan2(a.y - (minY + maxY) / 2, a.x - (minX + maxX) / 2);
            const angleB = Math.atan2(b.y - (minY + maxY) / 2, b.x - (minX + maxX) / 2);
            return angleA - angleB;
        });
        
        if (sortedCells.length > 0) {
            ctx.moveTo(
                sortedCells[0].x * scale + offsetX,
                sortedCells[0].y * scale + offsetY
            );
        }
        
        ctx.stroke();
    }
}

// Initialize game when page loads
window.addEventListener('DOMContentLoaded', () => {
    new PizzaSlicerGame();
});
