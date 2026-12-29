(() => {
    const POINT_RESOLUTION = 180;
    const MAX_POINTS = 18000;
    const DEFAULT_DEPTH = 85;
    const MIN_ZOOM = 0.65;
    const MAX_ZOOM = 2.5;

    const viewer = {
        initialized: false,
        open: false,
        target: null,
        opportunity: null,
        targets: [],
        getOpportunity: null,
        onUseInSession: null,
        lastFocused: null,
        previousOverflow: '',
        loadToken: 0,
        mode: '3d',
        image: null,
        gl: null,
        program: null,
        buffers: null,
        locations: null,
        pointCount: 0,
        aspect: 1,
        baseDistance: 4,
        rotationX: -0.18,
        rotationY: 0.35,
        zoom: 1,
        depthScale: DEFAULT_DEPTH / 100,
        autoRotate: false,
        reducedMotion: false,
        frame: null,
        lastFrameTime: 0,
        pointers: new Map(),
        dragX: 0,
        dragY: 0,
        pinchDistance: 0,
        pinchZoom: 1,
    };

    const elements = {};

    function escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = String(value ?? '');
        return div.innerHTML;
    }

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    function cacheElements() {
        const ids = [
            'nebula-viewer', 'nebula-viewer-title', 'nebula-viewer-subtitle',
            'nebula-viewer-close', 'nebula-viewer-stage', 'nebula-viewer-canvas',
            'nebula-viewer-fallback', 'nebula-viewer-loading', 'nebula-depth',
            'nebula-depth-value', 'nebula-rotate', 'nebula-reset', 'nebula-2d',
            'nebula-viewer-window', 'nebula-viewer-image-note',
            'nebula-viewer-credit-link', 'nebula-viewer-license-link',
            'nebula-viewer-plan', 'nebula-viewer-status', 'nebula-gallery',
        ];
        ids.forEach(id => {
            const key = id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
            elements[key] = document.getElementById(id);
        });
        elements.root = elements.nebulaViewer;
        elements.canvas = elements.nebulaViewerCanvas;
        elements.fallback = elements.nebulaViewerFallback;
        elements.loading = elements.nebulaViewerLoading;
        elements.stage = elements.nebulaViewerStage;
        elements.closeButton = elements.nebulaViewerClose;
        elements.depth = elements.nebulaDepth;
        elements.depthValue = elements.nebulaDepthValue;
        elements.rotate = elements.nebulaRotate;
        elements.reset = elements.nebulaReset;
        elements.mode = document.getElementById('nebula-2d');
        elements.window = elements.nebulaViewerWindow;
        elements.imageNote = elements.nebulaViewerImageNote;
        elements.creditLink = elements.nebulaViewerCreditLink;
        elements.licenseLink = elements.nebulaViewerLicenseLink;
        elements.plan = elements.nebulaViewerPlan;
        elements.status = elements.nebulaViewerStatus;
        elements.gallery = elements.nebulaGallery;
    }

    function renderGallery() {
        if (!elements.gallery) return;
        elements.gallery.innerHTML = viewer.targets.map(target => `
            <button class="nebula-tile" type="button" data-nebula-target="${escapeHtml(target.key)}" aria-label="Open dot-colour hologram of ${escapeHtml(target.name)}">
                <img src="${escapeHtml(target.image)}" alt="" loading="lazy" decoding="async">
                <span class="nebula-tile-shade" aria-hidden="true"></span>
                <span class="nebula-tile-content">
                    <span class="nebula-tile-name">${escapeHtml(target.name)}</span>
                    <span class="nebula-tile-id">${escapeHtml(target.id)}</span>
                    <span class="nebula-tile-cta">✦ Dot hologram</span>
                </span>
            </button>
        `).join('');
    }

    function init(options = {}) {
        if (viewer.initialized) return;
        cacheElements();
        if (!elements.root) return;
        viewer.targets = options.targets || [];
        viewer.getOpportunity = options.getOpportunity || null;
        viewer.onUseInSession = options.onUseInSession || null;
        viewer.reducedMotion = typeof window.matchMedia === 'function'
            ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
            : false;
        renderGallery();
        bindEvents();
        updateModeButtons();
        viewer.initialized = true;
    }

    function bindEvents() {
        document.addEventListener('click', event => {
            const button = event.target.closest?.('[data-nebula-target]');
            if (!button) return;
            const target = viewer.targets.find(item => item.key === button.dataset.nebulaTarget);
            if (!target) return;
            const index = button.dataset.opportunityIndex;
            const opportunity = index === undefined
                ? null
                : viewer.getOpportunity?.(target.key, Number(index)) || null;
            open(target, opportunity, button);
        });

        elements.root.addEventListener('click', event => {
            if (event.target.closest?.('[data-viewer-close]')) close();
        });

        document.addEventListener('keydown', handleDocumentKeydown);
        elements.depth.addEventListener('input', () => {
            viewer.depthScale = Number(elements.depth.value) / 100;
            elements.depthValue.textContent = `${elements.depth.value}%`;
            requestRender();
        });
        elements.rotate.addEventListener('click', toggleAutoRotate);
        elements.reset.addEventListener('click', () => {
            resetView();
            requestRender();
        });
        elements.mode.addEventListener('click', toggleMode);
        elements.plan.addEventListener('click', () => {
            const target = viewer.target;
            const opportunity = viewer.opportunity;
            close();
            viewer.onUseInSession?.(target, opportunity);
        });

        elements.canvas.addEventListener('pointerdown', handlePointerDown);
        elements.canvas.addEventListener('pointermove', handlePointerMove);
        elements.canvas.addEventListener('pointerup', handlePointerUp);
        elements.canvas.addEventListener('pointercancel', handlePointerUp);
        elements.canvas.addEventListener('wheel', handleWheel, { passive: false });
        elements.canvas.addEventListener('keydown', handleCanvasKeydown);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                cancelFrame();
            } else if (viewer.open) {
                viewer.lastFrameTime = 0;
                requestRender();
            }
        });

        if (typeof window.matchMedia === 'function') {
            const media = window.matchMedia('(prefers-reduced-motion: reduce)');
            const changed = event => {
                viewer.reducedMotion = event.matches;
                if (viewer.reducedMotion) viewer.autoRotate = false;
                updateModeButtons();
                requestRender();
            };
            if (typeof media.addEventListener === 'function') media.addEventListener('change', changed);
            else if (typeof media.addListener === 'function') media.addListener(changed);
        }
    }

    function formatTime(date, timeZone) {
        try {
            return date.toLocaleTimeString('en-US', {
                hour: '2-digit', minute: '2-digit', hour12: false, timeZone: timeZone || undefined,
            });
        } catch {
            return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
        }
    }

    function formatOpportunity(opportunity) {
        if (!opportunity) return 'No forecast window selected · browse the full catalog';
        const date = new Date(`${opportunity.night.date}T12:00:00`);
        const day = date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
        const start = formatTime(opportunity.start, opportunity.timezone);
        const end = formatTime(opportunity.end, opportunity.timezone);
        const confidence = opportunity.confidence === 'possible' ? 'Possible' : opportunity.confidence === 'legacy' ? 'Single-source estimate' : 'Confident';
        return `${day} · ${start}–${end} · ${opportunity.hours}h · max altitude ${Math.round(opportunity.maxAltitude)}° · ${confidence} window`;
    }

    function open(target, opportunity = null, trigger = null) {
        if (!target || !elements.root) return;
        cancelFrame();
        cleanupGL();
        viewer.loadToken += 1;
        const token = viewer.loadToken;
        viewer.open = true;
        viewer.target = target;
        viewer.opportunity = opportunity;
        viewer.lastFocused = trigger || document.activeElement;
        viewer.previousOverflow = document.body.style.overflow;
        viewer.mode = '3d';
        viewer.image = null;
        viewer.autoRotate = false;
        viewer.depthScale = DEFAULT_DEPTH / 100;
        viewer.pointers.clear();
        resetView();

        elements.root.hidden = false;
        elements.root.classList.add('is-open');
        document.body.classList.add('viewer-open');
        document.body.style.overflow = 'hidden';
        elements.nebulaViewerTitle.textContent = target.name;
        elements.nebulaViewerSubtitle.textContent = `${target.id} · interactive dot-colour hologram`;
        elements.window.textContent = formatOpportunity(opportunity);
        elements.imageNote.textContent = [target.imageTitle, target.imageNote].filter(Boolean).join(' · ');
        elements.creditLink.textContent = target.imageCredit || 'Image credit';
        elements.creditLink.href = target.imageSource || 'CREDITS.md';
        elements.licenseLink.textContent = target.imageLicense || 'Usage information';
        elements.licenseLink.href = target.imageLicenseUrl || 'CREDITS.md';
        elements.depth.value = String(DEFAULT_DEPTH);
        elements.depthValue.textContent = `${DEFAULT_DEPTH}%`;
        elements.status.textContent = '';
        elements.plan.disabled = false;
        elements.fallback.src = target.image;
        elements.fallback.alt = `${target.name} — original 2D image: ${target.imageTitle || ''}`;
        elements.fallback.hidden = false;
        elements.canvas.hidden = true;
        elements.loading.hidden = false;
        elements.loading.textContent = 'Sampling image colours into dots…';
        updateModeButtons();
        elements.closeButton.focus({ preventScroll: true });

        const image = new Image();
        viewer.image = image;
        image.onload = () => {
            if (!viewer.open || token !== viewer.loadToken) return;
            elements.loading.hidden = true;
            if (viewer.mode === '2d') {
                showFallback('Showing the original 2D image.');
                return;
            }
            setupGL(image);
        };
        image.onerror = () => {
            if (!viewer.open || token !== viewer.loadToken) return;
            showFallback('The image could not be loaded. Please try again when the local asset is available.');
        };
        image.src = target.image;
    }

    function close() {
        if (!viewer.open) return;
        viewer.open = false;
        viewer.loadToken += 1;
        cancelFrame();
        cleanupGL();
        viewer.pointers.clear();
        elements.root.hidden = true;
        elements.root.classList.remove('is-open');
        document.body.classList.remove('viewer-open');
        document.body.style.overflow = viewer.previousOverflow;
        viewer.target = null;
        viewer.opportunity = null;
        viewer.image = null;
        if (viewer.lastFocused && typeof viewer.lastFocused.focus === 'function') {
            viewer.lastFocused.focus({ preventScroll: true });
        }
    }

    function showFallback(message) {
        viewer.mode = '2d';
        cancelFrame();
        elements.canvas.hidden = true;
        elements.fallback.hidden = false;
        elements.loading.hidden = true;
        elements.status.textContent = message || 'The hologram is unavailable in this browser. Showing the original 2D image.';
        updateModeButtons();
    }

    function toggleMode() {
        if (!viewer.open) return;
        if (viewer.mode === '2d') {
            if (viewer.image?.complete && !viewer.image.naturalWidth) {
                showFallback('The image could not be loaded. Please try again when the local asset is available.');
                return;
            }
            viewer.mode = '3d';
            elements.status.textContent = '';
            if (viewer.image && viewer.image.naturalWidth) {
                setupGL(viewer.image);
            } else {
                elements.fallback.hidden = false;
                elements.canvas.hidden = true;
                elements.loading.hidden = false;
                elements.loading.textContent = 'Sampling image colours into dots…';
                updateModeButtons();
            }
        } else {
            showFallback('Showing the original 2D image. Select “Show dot hologram” to return.');
        }
    }

    function updateModeButtons() {
        if (!elements.mode) return;
        const is2d = viewer.mode === '2d';
        const hasGL = Boolean(viewer.gl && viewer.program);
        elements.mode.textContent = is2d ? 'Show dot hologram' : '2D image';
        elements.mode.setAttribute('aria-pressed', String(is2d));
        elements.depth.disabled = is2d || !hasGL;
        elements.rotate.disabled = is2d || !hasGL || viewer.reducedMotion;
        elements.reset.disabled = is2d || !hasGL;
        elements.rotate.setAttribute('aria-pressed', String(viewer.autoRotate));
        elements.rotate.textContent = viewer.reducedMotion ? 'Auto-rotate off' : viewer.autoRotate ? 'Stop rotation' : 'Auto-rotate';
        elements.rotate.title = viewer.reducedMotion ? 'Reduced motion is enabled on this device' : 'Toggle slow automatic rotation';
    }

    function toggleAutoRotate() {
        if (viewer.reducedMotion || !viewer.gl) return;
        viewer.autoRotate = !viewer.autoRotate;
        viewer.lastFrameTime = 0;
        updateModeButtons();
        requestRender();
    }

    function resetView() {
        viewer.rotationX = -0.18;
        viewer.rotationY = 0.35;
        viewer.zoom = 1;
    }

    function handleDocumentKeydown(event) {
        if (!viewer.open) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            close();
            return;
        }
        if (event.key !== 'Tab') return;
        const focusable = Array.from(elements.root.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), canvas[tabindex="0"]'))
            .filter(element => !element.hidden && !element.closest('[hidden]'));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    function handleCanvasKeydown(event) {
        const rotations = {
            ArrowLeft: () => { viewer.rotationY -= 0.12; },
            ArrowRight: () => { viewer.rotationY += 0.12; },
            ArrowUp: () => { viewer.rotationX = clamp(viewer.rotationX - 0.12, -1.15, 1.15); },
            ArrowDown: () => { viewer.rotationX = clamp(viewer.rotationX + 0.12, -1.15, 1.15); },
        };
        if (rotations[event.key]) {
            event.preventDefault();
            rotations[event.key]();
            requestRender();
        } else if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            viewer.zoom = clamp(viewer.zoom - 0.1, MIN_ZOOM, MAX_ZOOM);
            requestRender();
        } else if (event.key === '-') {
            event.preventDefault();
            viewer.zoom = clamp(viewer.zoom + 0.1, MIN_ZOOM, MAX_ZOOM);
            requestRender();
        } else if (event.key === '0') {
            event.preventDefault();
            resetView();
            requestRender();
        }
    }

    function handlePointerDown(event) {
        if (viewer.mode !== '3d' || !viewer.gl) return;
        elements.canvas.setPointerCapture?.(event.pointerId);
        viewer.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (viewer.pointers.size === 1) {
            viewer.dragX = event.clientX;
            viewer.dragY = event.clientY;
        } else if (viewer.pointers.size === 2) {
            viewer.pinchDistance = pointerDistance();
            viewer.pinchZoom = viewer.zoom;
        }
    }

    function handlePointerMove(event) {
        if (!viewer.pointers.has(event.pointerId)) return;
        viewer.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (viewer.pointers.size === 1) {
            const dx = event.clientX - viewer.dragX;
            const dy = event.clientY - viewer.dragY;
            viewer.dragX = event.clientX;
            viewer.dragY = event.clientY;
            viewer.rotationY += dx * 0.008;
            viewer.rotationX = clamp(viewer.rotationX + dy * 0.008, -1.15, 1.15);
            requestRender();
        } else if (viewer.pointers.size === 2 && viewer.pinchDistance > 0) {
            const distance = pointerDistance();
            if (distance > 0) {
                viewer.zoom = clamp(viewer.pinchZoom * (viewer.pinchDistance / distance), MIN_ZOOM, MAX_ZOOM);
                requestRender();
            }
        }
    }

    function handlePointerUp(event) {
        viewer.pointers.delete(event.pointerId);
        viewer.pinchDistance = 0;
        const remaining = Array.from(viewer.pointers.values())[0];
        if (remaining) {
            viewer.dragX = remaining.x;
            viewer.dragY = remaining.y;
        }
    }

    function pointerDistance() {
        const points = Array.from(viewer.pointers.values());
        if (points.length < 2) return 0;
        return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
    }

    function handleWheel(event) {
        if (viewer.mode !== '3d' || !viewer.gl) return;
        event.preventDefault();
        viewer.zoom = clamp(viewer.zoom * Math.exp(event.deltaY * 0.001), MIN_ZOOM, MAX_ZOOM);
        requestRender();
    }

    function cancelFrame() {
        if (viewer.frame !== null) {
            cancelAnimationFrame(viewer.frame);
            viewer.frame = null;
        }
    }

    function requestRender() {
        if (!viewer.open || viewer.mode !== '3d' || !viewer.gl || viewer.frame !== null || document.hidden) return;
        viewer.frame = requestAnimationFrame(renderFrame);
    }

    function renderFrame(time) {
        viewer.frame = null;
        if (!viewer.open || viewer.mode !== '3d' || !viewer.gl || document.hidden) return;
        if (viewer.autoRotate && !viewer.reducedMotion) {
            const delta = viewer.lastFrameTime ? Math.min(40, time - viewer.lastFrameTime) : 16;
            viewer.rotationY += delta * 0.00018;
            viewer.lastFrameTime = time;
        }
        draw();
        if (viewer.autoRotate && !viewer.reducedMotion) {
            viewer.frame = requestAnimationFrame(renderFrame);
        }
    }

    function createShader(gl, type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            const message = gl.getShaderInfoLog(shader) || 'Shader compilation failed';
            gl.deleteShader(shader);
            throw new Error(message);
        }
        return shader;
    }

    function createProgram(gl) {
        const vertexSource = `
            attribute vec3 aPosition;
            attribute vec3 aColor;
            attribute float aAlpha;
            attribute float aSize;
            uniform mat4 uProjection;
            uniform mat4 uView;
            uniform mat4 uModel;
            uniform float uDepthScale;
            uniform float uReferenceDistance;
            uniform float uPixelRatio;
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
                vec3 position = aPosition;
                position.z *= uDepthScale;
                vec4 viewPosition = uView * uModel * vec4(position, 1.0);
                gl_Position = uProjection * viewPosition;
                float perspective = uReferenceDistance / max(0.5, -viewPosition.z);
                gl_PointSize = clamp(aSize * uPixelRatio * perspective, 1.0, 9.0);
                vColor = aColor;
                vAlpha = aAlpha;
            }
        `;
        const fragmentSource = `
            precision mediump float;
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
                vec2 point = gl_PointCoord - vec2(0.5);
                float radius = length(point);
                if (radius > 0.5) discard;
                float glow = 1.0 - smoothstep(0.08, 0.5, radius);
                float core = 1.0 - smoothstep(0.0, 0.16, radius);
                vec3 color = vColor * (0.72 + 0.55 * core) + vec3(0.04, 0.08, 0.14) * glow;
                gl_FragColor = vec4(color, vAlpha * glow);
            }
        `;
        const vertex = createShader(gl, gl.VERTEX_SHADER, vertexSource);
        const fragment = createShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
        const program = gl.createProgram();
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            const message = gl.getProgramInfoLog(program) || 'Shader linking failed';
            gl.deleteProgram(program);
            throw new Error(message);
        }
        return program;
    }

    function blurLuminance(source, width, height) {
        const temporary = new Float32Array(source.length);
        const output = new Float32Array(source.length);
        for (let y = 0; y < height; y += 1) {
            for (let x = 0; x < width; x += 1) {
                const left = Math.max(0, x - 1);
                const right = Math.min(width - 1, x + 1);
                temporary[y * width + x] = (source[y * width + left] + source[y * width + x] + source[y * width + right]) / 3;
            }
        }
        for (let y = 0; y < height; y += 1) {
            const up = Math.max(0, y - 1);
            const down = Math.min(height - 1, y + 1);
            for (let x = 0; x < width; x += 1) {
                output[y * width + x] = (temporary[up * width + x] + temporary[y * width + x] + temporary[down * width + x]) / 3;
            }
        }
        return output;
    }

    function smoothStep(edge0, edge1, value) {
        const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
    }

    function hash01(value) {
        const hashed = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
        return hashed - Math.floor(hashed);
    }

    function createPointCloud(image) {
        const naturalWidth = image.naturalWidth || image.width;
        const naturalHeight = image.naturalHeight || image.height;
        if (!naturalWidth || !naturalHeight) throw new Error('Image has no dimensions');
        const scale = Math.min(1, POINT_RESOLUTION / Math.max(naturalWidth, naturalHeight));
        const width = Math.max(16, Math.round(naturalWidth * scale));
        const height = Math.max(16, Math.round(naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('2D canvas is unavailable');
        context.drawImage(image, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        const luminance = new Float32Array(width * height);
        for (let i = 0; i < luminance.length; i += 1) {
            const offset = i * 4;
            luminance[i] = (pixels[offset] * 0.2126 + pixels[offset + 1] * 0.7152 + pixels[offset + 2] * 0.0722) / 255;
        }
        const soft = blurLuminance(blurLuminance(luminance, width, height), width, height);
        const visibilityMap = new Float32Array(luminance.length);
        const scoreMap = new Float32Array(luminance.length);
        const candidates = [];
        for (let y = 0; y < height; y += 1) {
            for (let x = 0; x < width; x += 1) {
                const index = y * width + x;
                const u = x / Math.max(1, width - 1);
                const v = y / Math.max(1, height - 1);
                const nx = (u - 0.5) * 2;
                const ny = (v - 0.5) * 2;
                const radial = Math.hypot(nx * 0.82, ny * 0.92);
                const envelope = 1 - smoothStep(0.72, 1.28, radial);
                const edge = smoothStep(0, 0.075, Math.min(u, 1 - u, v, 1 - v));
                const visibility = envelope * edge;
                const raw = luminance[index];
                const structure = clamp(soft[index] * 0.8 + raw * 0.2, 0, 1);
                const score = Math.max(raw, structure);
                visibilityMap[index] = visibility;
                scoreMap[index] = score;
                const chance = (0.16 + score * 0.84) * visibility;
                if (visibility > 0.01 && score > 0.025 && hash01(index + 1) < chance) {
                    candidates.push(index);
                }
            }
        }
        if (candidates.length < 500) {
            const existing = new Set(candidates);
            for (let index = 0; index < luminance.length; index += 1) {
                if (!existing.has(index) && visibilityMap[index] > 0.01 && scoreMap[index] > 0.008 && hash01(index + 999) < visibilityMap[index]) {
                    candidates.push(index);
                }
            }
        }
        if (!candidates.length) throw new Error('No visible pixels available for the hologram');
        const selected = candidates.length > MAX_POINTS
            ? Array.from({ length: MAX_POINTS }, (_, index) => candidates[Math.floor(index * candidates.length / MAX_POINTS)])
            : candidates;
        const aspect = naturalWidth / naturalHeight;
        const worldWidth = aspect >= 1 ? 2 * aspect : 2;
        const worldHeight = aspect >= 1 ? 2 : 2 / aspect;
        const positions = new Float32Array(selected.length * 3);
        const colors = new Float32Array(selected.length * 3);
        const alphas = new Float32Array(selected.length);
        const sizes = new Float32Array(selected.length);
        selected.forEach((pixelIndex, pointIndex) => {
            const x = pixelIndex % width;
            const y = Math.floor(pixelIndex / width);
            const u = x / Math.max(1, width - 1);
            const v = y / Math.max(1, height - 1);
            const raw = luminance[pixelIndex];
            const score = scoreMap[pixelIndex];
            const visibility = visibilityMap[pixelIndex];
            const offset3 = pointIndex * 3;
            const offset4 = pixelIndex * 4;
            const depth = clamp(score * 1.25 - 0.3, -0.5, 1);
            positions[offset3] = (u - 0.5) * worldWidth + (hash01(pixelIndex + 17) - 0.5) * 0.035;
            positions[offset3 + 1] = (0.5 - v) * worldHeight + (hash01(pixelIndex + 29) - 0.5) * 0.035;
            positions[offset3 + 2] = depth * (0.35 + 0.65 * visibility) + (hash01(pixelIndex + 41) - 0.5) * 0.22;
            const boost = 0.72 + Math.min(1, raw * 1.6) * 0.7;
            colors[offset3] = clamp(pixels[offset4] / 255 * boost, 0, 1);
            colors[offset3 + 1] = clamp(pixels[offset4 + 1] / 255 * boost, 0, 1);
            colors[offset3 + 2] = clamp(pixels[offset4 + 2] / 255 * boost, 0, 1);
            alphas[pointIndex] = clamp((0.1 + score * 0.62) * visibility * (0.72 + hash01(pixelIndex + 53) * 0.28), 0, 0.9);
            sizes[pointIndex] = 0.7 + score * 2.1 + hash01(pixelIndex + 67) * 0.7;
        });
        return {
            positions,
            colors,
            alphas,
            sizes,
            count: selected.length,
            width: worldWidth,
            height: worldHeight,
        };
    }

    function setupGL(image) {
        try {
            cleanupGL();
            const gl = elements.canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false })
                || elements.canvas.getContext('experimental-webgl');
            if (!gl) throw new Error('WebGL is unavailable');
            const program = createProgram(gl);
            const pointCloud = createPointCloud(image);
            const buffers = {
                position: gl.createBuffer(),
                color: gl.createBuffer(),
                alpha: gl.createBuffer(),
                size: gl.createBuffer(),
            };
            gl.bindBuffer(gl.ARRAY_BUFFER, buffers.position);
            gl.bufferData(gl.ARRAY_BUFFER, pointCloud.positions, gl.STATIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffers.color);
            gl.bufferData(gl.ARRAY_BUFFER, pointCloud.colors, gl.STATIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffers.alpha);
            gl.bufferData(gl.ARRAY_BUFFER, pointCloud.alphas, gl.STATIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffers.size);
            gl.bufferData(gl.ARRAY_BUFFER, pointCloud.sizes, gl.STATIC_DRAW);
            viewer.gl = gl;
            viewer.program = program;
            viewer.buffers = buffers;
            viewer.pointCount = pointCloud.count;
            viewer.aspect = (image.naturalWidth || image.width) / (image.naturalHeight || image.height);
            viewer.baseDistance = Math.max(3.4, pointCloud.width * 1.45, pointCloud.height * 1.45);
            viewer.locations = {
                position: gl.getAttribLocation(program, 'aPosition'),
                color: gl.getAttribLocation(program, 'aColor'),
                alpha: gl.getAttribLocation(program, 'aAlpha'),
                size: gl.getAttribLocation(program, 'aSize'),
                projection: gl.getUniformLocation(program, 'uProjection'),
                view: gl.getUniformLocation(program, 'uView'),
                model: gl.getUniformLocation(program, 'uModel'),
                depthScale: gl.getUniformLocation(program, 'uDepthScale'),
                referenceDistance: gl.getUniformLocation(program, 'uReferenceDistance'),
                pixelRatio: gl.getUniformLocation(program, 'uPixelRatio'),
            };
            gl.disable(gl.DEPTH_TEST);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            viewer.mode = '3d';
            elements.canvas.hidden = false;
            elements.fallback.hidden = true;
            elements.loading.hidden = true;
            elements.status.textContent = 'Drag to orbit · scroll or pinch to zoom · colored dots sampled from the image';
            updateModeButtons();
            draw();
            requestRender();
        } catch (error) {
            console.warn('Nebula hologram fallback:', error.message);
            cleanupGL();
            showFallback('The hologram is unavailable in this browser or the image cannot be read here. Showing the original 2D image.');
        }
    }

    function cleanupGL() {
        const gl = viewer.gl;
        if (gl) {
            if (viewer.buffers) {
                Object.values(viewer.buffers).forEach(buffer => gl.deleteBuffer(buffer));
            }
            if (viewer.program) gl.deleteProgram(viewer.program);
        }
        viewer.gl = null;
        viewer.program = null;
        viewer.buffers = null;
        viewer.locations = null;
        viewer.pointCount = 0;
    }

    function perspective(fov, aspect, near, far) {
        const output = new Float32Array(16);
        const f = 1 / Math.tan(fov / 2);
        output[0] = f / aspect;
        output[5] = f;
        output[10] = (far + near) / (near - far);
        output[11] = -1;
        output[14] = (2 * far * near) / (near - far);
        return output;
    }

    function multiplyMatrices(a, b) {
        const output = new Float32Array(16);
        for (let column = 0; column < 4; column += 1) {
            for (let row = 0; row < 4; row += 1) {
                output[column * 4 + row] = a[row] * b[column * 4]
                    + a[4 + row] * b[column * 4 + 1]
                    + a[8 + row] * b[column * 4 + 2]
                    + a[12 + row] * b[column * 4 + 3];
            }
        }
        return output;
    }

    function rotationXMatrix(angle) {
        const output = new Float32Array(16);
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        output[0] = 1;
        output[5] = cosine;
        output[6] = sine;
        output[9] = -sine;
        output[10] = cosine;
        output[15] = 1;
        return output;
    }

    function rotationYMatrix(angle) {
        const output = new Float32Array(16);
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        output[0] = cosine;
        output[2] = -sine;
        output[5] = 1;
        output[8] = sine;
        output[10] = cosine;
        output[15] = 1;
        return output;
    }

    function viewMatrix(distance) {
        const output = new Float32Array(16);
        output[0] = 1;
        output[5] = 1;
        output[10] = 1;
        output[14] = -distance;
        output[15] = 1;
        return output;
    }

    function resizeCanvas() {
        const rectangle = elements.stage.getBoundingClientRect();
        const width = Math.max(1, Math.round(rectangle.width));
        const height = Math.max(1, Math.round(rectangle.height));
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const pixelWidth = Math.round(width * ratio);
        const pixelHeight = Math.round(height * ratio);
        if (elements.canvas.width !== pixelWidth || elements.canvas.height !== pixelHeight) {
            elements.canvas.width = pixelWidth;
            elements.canvas.height = pixelHeight;
        }
        return width / height;
    }

    function bindAttribute(gl, buffer, location, size) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    }

    function draw() {
        const gl = viewer.gl;
        if (!gl || !viewer.program || !viewer.locations) return;
        const aspect = resizeCanvas();
        gl.viewport(0, 0, elements.canvas.width, elements.canvas.height);
        gl.clearColor(0.008, 0.012, 0.03, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(viewer.program);
        const projection = perspective(Math.PI / 4, aspect, 0.1, 100);
        const view = viewMatrix(viewer.baseDistance * viewer.zoom);
        const model = multiplyMatrices(rotationXMatrix(viewer.rotationX), rotationYMatrix(viewer.rotationY));
        gl.uniformMatrix4fv(viewer.locations.projection, false, projection);
        gl.uniformMatrix4fv(viewer.locations.view, false, view);
        gl.uniformMatrix4fv(viewer.locations.model, false, model);
        gl.uniform1f(viewer.locations.depthScale, viewer.depthScale);
        gl.uniform1f(viewer.locations.referenceDistance, viewer.baseDistance);
        gl.uniform1f(viewer.locations.pixelRatio, Math.min(2, window.devicePixelRatio || 1));
        bindAttribute(gl, viewer.buffers.position, viewer.locations.position, 3);
        bindAttribute(gl, viewer.buffers.color, viewer.locations.color, 3);
        bindAttribute(gl, viewer.buffers.alpha, viewer.locations.alpha, 1);
        bindAttribute(gl, viewer.buffers.size, viewer.locations.size, 1);
        gl.drawArrays(gl.POINTS, 0, viewer.pointCount);
    }

    window.NebulaViewer = { init, open, close };
})();
