(() => {
    const POINT_RESOLUTION = 180;
    const MAX_POINTS = 18000;
    const VOLUME_SIZE = 64;
    const COMPACT_VOLUME_SIZE = 48;
    const SOURCE_RESOLUTION = 512;
    const COMPACT_SOURCE_RESOLUTION = 256;
    const FIXED_DEPTH = 0.18;
    const MIN_ZOOM = 0.65;
    const MAX_ZOOM = 2.5;
    const FLIGHT_SPEED = 1.1;
    const FLIGHT_LIMIT = 25;
    const NEBULA_RADII = [4.6, 3.4, 5.2];
    const APPROACH_POSITION = [0, 0.8, 12];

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
        setupRequest: 0,
        mode: '3d',
        image: null,
        gl: null,
        program: null,
        texture: null,
        rendererType: 'points',
        time: 0,
        lastDrawTime: 0,
        position: [...APPROACH_POSITION],
        travel: 0,
        insideNebula: false,
        hasEnteredNebula: false,
        renderSteps: 96,
        renderRatio: 1.25,
        frameInterval: 24,
        buffers: null,
        locations: null,
        pointCount: 0,
        aspect: 1,
        baseDistance: 4,
        rotationX: -0.18,
        rotationY: 0.35,
        zoom: 1,
        depthScale: FIXED_DEPTH,
        autoFlight: false,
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

    function isCompactViewer() {
        return (window.innerWidth || 1024) < 768;
    }

    function cacheElements() {
        const ids = [
            'nebula-viewer', 'nebula-viewer-title', 'nebula-viewer-subtitle',
            'nebula-viewer-close', 'nebula-viewer-stage', 'nebula-viewer-canvas',
            'nebula-viewer-fallback', 'nebula-viewer-loading',
            'nebula-rotate', 'nebula-reset', 'nebula-2d',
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
            <button class="nebula-tile" type="button" data-nebula-target="${escapeHtml(target.key)}" aria-label="Open immersive 3D flight through ${escapeHtml(target.name)}">
                <img src="${escapeHtml(target.image)}" alt="" loading="lazy" decoding="async">
                <span class="nebula-tile-shade" aria-hidden="true"></span>
                <span class="nebula-tile-content">
                    <span class="nebula-tile-name">${escapeHtml(target.name)}</span>
                    <span class="nebula-tile-id">${escapeHtml(target.id)}</span>
                    <span class="nebula-tile-cta">✦ Fly through</span>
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
        elements.rotate.addEventListener('click', toggleAutoFlight);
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
                if (viewer.reducedMotion) viewer.autoFlight = false;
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

    function scheduleGLSetup(image) {
        const request = ++viewer.setupRequest;
        const token = viewer.loadToken;
        elements.loading.hidden = false;
        elements.loading.textContent = 'Preparing the approach…';
        setTimeout(() => {
            if (!viewer.open || viewer.mode !== '3d' || token !== viewer.loadToken || request !== viewer.setupRequest || viewer.image !== image) return;
            setupGL(image);
        }, 0);
    }

    function open(target, opportunity = null, trigger = null) {
        if (!target || !elements.root) return;
        cancelFrame();
        cleanupGL();
        viewer.loadToken += 1;
        viewer.setupRequest += 1;
        const token = viewer.loadToken;
        viewer.open = true;
        viewer.target = target;
        viewer.opportunity = opportunity;
        viewer.lastFocused = trigger || document.activeElement;
        viewer.previousOverflow = document.body.style.overflow;
        viewer.mode = '3d';
        viewer.image = null;
        viewer.autoFlight = false;
        viewer.time = 0;
        viewer.lastDrawTime = 0;
        viewer.position = [...APPROACH_POSITION];
        viewer.travel = 0;
        viewer.depthScale = FIXED_DEPTH;
        viewer.pointers.clear();
        resetView();

        elements.root.hidden = false;
        elements.root.classList.add('is-open');
        document.body.classList.add('viewer-open');
        document.body.style.overflow = 'hidden';
        elements.nebulaViewerTitle.textContent = target.name;
        elements.nebulaViewerSubtitle.textContent = `${target.id} · immersive artistic space flight`;
        elements.window.textContent = formatOpportunity(opportunity);
        elements.imageNote.textContent = [target.imageTitle, target.imageNote].filter(Boolean).join(' · ');
        elements.creditLink.textContent = target.imageCredit || 'Image credit';
        elements.creditLink.href = target.imageSource || 'CREDITS.md';
        elements.licenseLink.textContent = target.imageLicense || 'Usage information';
        elements.licenseLink.href = target.imageLicenseUrl || 'CREDITS.md';
        elements.status.textContent = '';
        elements.plan.disabled = false;
        elements.fallback.src = target.image;
        elements.fallback.alt = `${target.name} — original 2D image: ${target.imageTitle || ''}`;
        elements.fallback.hidden = false;
        elements.canvas.hidden = true;
        elements.loading.hidden = false;
        elements.loading.textContent = 'Preparing the approach…';
        updateModeButtons();
        elements.closeButton.focus({ preventScroll: true });

        const image = new Image();
        viewer.image = image;
        image.onload = () => {
            if (!viewer.open || token !== viewer.loadToken) return;
            if (viewer.mode === '2d') {
                elements.loading.hidden = true;
                showFallback('Showing the original 2D image.');
                return;
            }
            scheduleGLSetup(image);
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
        viewer.setupRequest += 1;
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
        elements.status.textContent = message || 'The immersive 3D renderer is unavailable in this browser. Showing the original 2D image.';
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
                scheduleGLSetup(viewer.image);
            } else {
                elements.fallback.hidden = false;
                elements.canvas.hidden = true;
                elements.loading.hidden = false;
                elements.loading.textContent = 'Preparing the approach…';
                updateModeButtons();
            }
        } else {
            showFallback('Showing the original 2D image. Select “Show 3D flight” to return.');
        }
    }

    function updateModeButtons() {
        if (!elements.mode) return;
        const is2d = viewer.mode === '2d';
        const hasGL = Boolean(viewer.gl && viewer.program);
        const isVolume = viewer.rendererType === 'volume';
        elements.mode.textContent = is2d ? 'Show 3D flight' : '2D image';
        elements.mode.setAttribute('aria-pressed', String(is2d));
        elements.rotate.disabled = is2d || !hasGL || viewer.reducedMotion;
        elements.reset.disabled = is2d || !hasGL;
        elements.rotate.setAttribute('aria-pressed', String(viewer.autoFlight));
        if (viewer.reducedMotion) elements.rotate.textContent = 'Flight off';
        else if (isVolume && viewer.autoFlight) elements.rotate.textContent = 'Pause flight';
        else if (isVolume && viewer.travel >= FLIGHT_LIMIT) elements.rotate.textContent = 'Fly again';
        else if (isVolume) elements.rotate.textContent = 'Start flight';
        else elements.rotate.textContent = viewer.autoFlight ? 'Pause orbit' : 'Auto-orbit';
        elements.rotate.title = viewer.reducedMotion
            ? 'Reduced motion is enabled on this device'
            : isVolume ? 'Fly from outside, through the nebula, and into open space' : 'Toggle slow automatic orbit';
    }

    function toggleAutoFlight() {
        if (viewer.reducedMotion || !viewer.gl) return;
        if (!viewer.autoFlight && viewer.rendererType === 'volume' && viewer.travel >= FLIGHT_LIMIT) resetView();
        viewer.autoFlight = !viewer.autoFlight;
        viewer.lastFrameTime = 0;
        updateModeButtons();
        requestRender();
    }

    function resetView() {
        if (viewer.rendererType === 'volume') {
            viewer.rotationX = -0.06;
            viewer.rotationY = -0.08;
            viewer.position = [...APPROACH_POSITION];
            viewer.travel = 0;
            viewer.insideNebula = false;
            viewer.hasEnteredNebula = false;
            viewer.zoom = 1;
            elements.status.textContent = 'Outside the nebula · drag to look · scroll, pinch, or press W to fly through';
        } else {
            viewer.rotationX = -0.18;
            viewer.rotationY = 0.35;
            viewer.zoom = 1;
        }
    }

    function normalizeVector(vector) {
        const length = Math.hypot(...vector) || 1;
        return vector.map(value => value / length);
    }

    function crossVectors(a, b) {
        return [
            a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0],
        ];
    }

    function getCameraBasis() {
        const cosinePitch = Math.cos(viewer.rotationX);
        const forward = normalizeVector([
            Math.sin(viewer.rotationY) * cosinePitch,
            Math.sin(viewer.rotationX),
            -Math.cos(viewer.rotationY) * cosinePitch,
        ]);
        const right = normalizeVector(crossVectors(forward, [0, 1, 0]));
        const up = normalizeVector(crossVectors(right, forward));
        return { forward, right, up };
    }

    function moveCamera(amount) {
        if (viewer.rendererType !== 'volume') return;
        const { forward } = getCameraBasis();
        viewer.position = viewer.position.map((value, index) => value + forward[index] * amount);
        viewer.travel += amount;
        updateFlightStatus();
        if (viewer.travel >= FLIGHT_LIMIT && !viewer.autoFlight) updateModeButtons();
    }

    function updateFlightStatus() {
        const normalized = viewer.position.map((value, index) => value / NEBULA_RADII[index]);
        const inside = normalized.reduce((sum, value) => sum + value * value, 0) < 1;
        if (inside) viewer.hasEnteredNebula = true;
        if (inside === viewer.insideNebula) return;
        viewer.insideNebula = inside;
        if (inside) elements.status.textContent = 'Inside the nebula · continue forward to exit the far side';
        else if (viewer.hasEnteredNebula) elements.status.textContent = 'Outside the nebula · open starfield · Reset approach to replay';
        else elements.status.textContent = 'Outside the nebula · fly forward to approach';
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
        const isVolume = viewer.rendererType === 'volume';
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
        const rotations = {
            ArrowLeft: () => { viewer.rotationY -= isVolume ? 0.08 : 0.12; },
            ArrowRight: () => { viewer.rotationY += isVolume ? 0.08 : 0.12; },
            ArrowUp: () => { viewer.rotationX = clamp(viewer.rotationX - (isVolume ? 0.08 : 0.12), -1.35, 1.35); },
            ArrowDown: () => { viewer.rotationX = clamp(viewer.rotationX + (isVolume ? 0.08 : 0.12), -1.35, 1.35); },
        };
        if (rotations[event.key]) {
            event.preventDefault();
            rotations[event.key]();
            requestRender();
        } else if (key === '0') {
            event.preventDefault();
            resetView();
            requestRender();
        } else if (key === 'f') {
            event.preventDefault();
            toggleAutoFlight();
        } else if (isVolume && (key === '+' || key === '=' || key === 'w')) {
            event.preventDefault();
            moveCamera(0.35);
            requestRender();
        } else if (isVolume && (key === '-' || key === 's')) {
            event.preventDefault();
            moveCamera(-0.35);
            requestRender();
        } else if (!isVolume && (key === '+' || key === '=')) {
            event.preventDefault();
            viewer.zoom = clamp(viewer.zoom - 0.1, MIN_ZOOM, MAX_ZOOM);
            requestRender();
        } else if (!isVolume && key === '-') {
            event.preventDefault();
            viewer.zoom = clamp(viewer.zoom + 0.1, MIN_ZOOM, MAX_ZOOM);
            requestRender();
        }
    }

    function handlePointerDown(event) {
        if (viewer.mode !== '3d' || !viewer.gl) return;
        elements.canvas.focus({ preventScroll: true });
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
            if (viewer.rendererType === 'volume') {
                viewer.rotationY += dx * 0.004;
                viewer.rotationX = clamp(viewer.rotationX + dy * 0.004, -1.35, 1.35);
            } else {
                viewer.rotationY += dx * 0.008;
                viewer.rotationX = clamp(viewer.rotationX + dy * 0.008, -1.15, 1.15);
            }
            requestRender();
        } else if (viewer.pointers.size === 2 && viewer.pinchDistance > 0) {
            const distance = pointerDistance();
            if (distance <= 0) return;
            if (viewer.rendererType === 'volume') {
                moveCamera((viewer.pinchDistance - distance) * 0.012);
                viewer.pinchDistance = distance;
            } else {
                viewer.zoom = clamp(viewer.pinchZoom * (viewer.pinchDistance / distance), MIN_ZOOM, MAX_ZOOM);
            }
            requestRender();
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
        if (viewer.rendererType === 'volume') {
            moveCamera(clamp(-event.deltaY * 0.002, -0.6, 0.6));
        } else {
            viewer.zoom = clamp(viewer.zoom * Math.exp(event.deltaY * 0.001), MIN_ZOOM, MAX_ZOOM);
        }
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
        const isVolume = viewer.rendererType === 'volume';
        if (viewer.autoFlight && isVolume && viewer.lastDrawTime && time - viewer.lastDrawTime < viewer.frameInterval) {
            viewer.frame = requestAnimationFrame(renderFrame);
            return;
        }
        viewer.lastDrawTime = time;
        viewer.time = time * 0.001;
        if (viewer.autoFlight && !viewer.reducedMotion) {
            const delta = viewer.lastFrameTime ? Math.min(40, time - viewer.lastFrameTime) : 16;
            if (isVolume) {
                const remaining = Math.max(0, FLIGHT_LIMIT - viewer.travel);
                moveCamera(Math.min(delta * 0.001 * FLIGHT_SPEED, remaining));
                if (viewer.travel >= FLIGHT_LIMIT) {
                    viewer.autoFlight = false;
                    elements.status.textContent = 'Outside the nebula · flight complete · select Fly again to replay';
                    updateModeButtons();
                }
            } else {
                viewer.rotationY += delta * 0.00018;
            }
            viewer.lastFrameTime = time;
        }
        draw();
        if (viewer.autoFlight && !viewer.reducedMotion) {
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

    function createPointProgram(gl) {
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
        if (!candidates.length) throw new Error('No visible pixels available for the volume');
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

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function hash3(x, y, z) {
        let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041);
        hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
        return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295;
    }

    function noise3(x, y, z) {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const iz = Math.floor(z);
        const fx = x - ix;
        const fy = y - iy;
        const fz = z - iz;
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const uz = fz * fz * (3 - 2 * fz);
        const n000 = hash3(ix, iy, iz);
        const n100 = hash3(ix + 1, iy, iz);
        const n010 = hash3(ix, iy + 1, iz);
        const n110 = hash3(ix + 1, iy + 1, iz);
        const n001 = hash3(ix, iy, iz + 1);
        const n101 = hash3(ix + 1, iy, iz + 1);
        const n011 = hash3(ix, iy + 1, iz + 1);
        const n111 = hash3(ix + 1, iy + 1, iz + 1);
        const x00 = lerp(n000, n100, ux);
        const x10 = lerp(n010, n110, ux);
        const x01 = lerp(n001, n101, ux);
        const x11 = lerp(n011, n111, ux);
        return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
    }

    function sampleChannel(channel, width, height, u, v) {
        const x = clamp(u, 0, 1) * (width - 1);
        const y = clamp(v, 0, 1) * (height - 1);
        const x0 = Math.floor(x);
        const y0 = Math.floor(y);
        const x1 = Math.min(width - 1, x0 + 1);
        const y1 = Math.min(height - 1, y0 + 1);
        const fx = x - x0;
        const fy = y - y0;
        return lerp(
            lerp(channel[y0 * width + x0], channel[y0 * width + x1], fx),
            lerp(channel[y1 * width + x0], channel[y1 * width + x1], fx),
            fy
        );
    }

    function createVolume(image) {
        const naturalWidth = image.naturalWidth || image.width;
        const naturalHeight = image.naturalHeight || image.height;
        if (!naturalWidth || !naturalHeight) throw new Error('Image has no dimensions');
        const compact = isCompactViewer();
        const sourceResolution = compact ? COMPACT_SOURCE_RESOLUTION : SOURCE_RESOLUTION;
        const scale = Math.min(1, sourceResolution / Math.max(naturalWidth, naturalHeight));
        const width = Math.max(16, Math.round(naturalWidth * scale));
        const height = Math.max(16, Math.round(naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('2D canvas is unavailable');
        context.drawImage(image, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        const red = new Float32Array(width * height);
        const green = new Float32Array(width * height);
        const blue = new Float32Array(width * height);
        const luminance = new Float32Array(width * height);
        for (let i = 0; i < luminance.length; i += 1) {
            const offset = i * 4;
            red[i] = pixels[offset] / 255;
            green[i] = pixels[offset + 1] / 255;
            blue[i] = pixels[offset + 2] / 255;
            luminance[i] = red[i] * 0.2126 + green[i] * 0.7152 + blue[i] * 0.0722;
        }
        const soft = blurLuminance(blurLuminance(luminance, width, height), width, height);
        const size = compact ? COMPACT_VOLUME_SIZE : VOLUME_SIZE;
        const data = new Uint8Array(size * size * size * 4);
        for (let z = 0; z < size; z += 1) {
            const nz = (z / (size - 1)) * 2 - 1;
            for (let y = 0; y < size; y += 1) {
                const ny = (y / (size - 1)) * 2 - 1;
                for (let x = 0; x < size; x += 1) {
                    const nx = (x / (size - 1)) * 2 - 1;
                    const offset = (x + size * (y + size * z)) * 4;
                    const warp = Math.sin(nx * 3.1 + nz * 2.7) * Math.cos(ny * 2.9 - nz * 1.8) * 0.08;
                    const u = clamp(0.5 + nx * 0.5 + warp + Math.sin(nz * 3.2) * 0.045, 0, 1);
                    const v = clamp(0.5 - ny * 0.5 - warp * 0.72 + Math.cos(nx * 3.4 + nz * 2.1) * 0.04, 0, 1);
                    const r = sampleChannel(red, width, height, u, v);
                    const g = sampleChannel(green, width, height, u, v);
                    const b = sampleChannel(blue, width, height, u, v);
                    const lum = sampleChannel(luminance, width, height, u, v);
                    const structure = sampleChannel(soft, width, height, u, v);
                    const cloud = noise3(nx * 2.2 + 4.1, ny * 2.2 + 7.3, nz * 2.2 + 1.9) * 0.65 + noise3(nx * 4.4 + 17.1, ny * 4.4 + 9.2, nz * 4.4 + 4.7) * 0.35;
                    const detail = noise3(nx * 7.5 + 2.8, ny * 7.5 + 11.4, nz * 7.5 + 5.6);
                    const ridge = Math.pow(1 - Math.abs(cloud * 2 - 1), 1.6);
                    const imageDensity = clamp(structure * 0.7 + lum * 0.3, 0, 1);
                    const density = clamp((0.16 + imageDensity * 1.1) * (0.32 + ridge * 1.05) * (0.58 + detail * 0.62), 0, 1);
                    const light = 0.55 + cloud * 0.65 + detail * 0.2;
                    const blueWisp = Math.max(0, 1 - Math.abs(nz + nx * 0.35)) * 0.025;
                    data[offset] = Math.round(clamp((r * 1.12 + 0.008) * light, 0, 1) * 255);
                    data[offset + 1] = Math.round(clamp((g * 1.06 + 0.005 + blueWisp * 0.25) * light, 0, 1) * 255);
                    data[offset + 2] = Math.round(clamp((b * 1.18 + 0.018 + blueWisp) * light, 0, 1) * 255);
                    data[offset + 3] = Math.round(density * 255);
                }
            }
        }
        return { data, size };
    }

    function createVolumeProgram(gl) {
        const vertexSource = `#version 300 es
            in vec2 aPosition;
            out vec2 vUv;
            void main() {
                vUv = aPosition * 0.5 + 0.5;
                gl_Position = vec4(aPosition, 0.0, 1.0);
            }
        `;
        const fragmentSource = `#version 300 es
            precision highp float;
            precision highp sampler3D;
            in vec2 vUv;
            out vec4 outColor;
            uniform sampler3D uVolume;
            uniform vec2 uResolution;
            uniform vec3 uCameraPosition;
            uniform vec3 uCameraForward;
            uniform vec3 uCameraRight;
            uniform vec3 uCameraUp;
            uniform vec3 uNebulaRadii;
            uniform float uTanFov;
            uniform float uTime;
            uniform float uDensity;
            uniform float uExposure;
            uniform float uSteps;

            float hash21(vec2 p) {
                return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }

            float hash31(vec3 p) {
                return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
            }

            vec3 starLayer(vec3 ro, vec3 rd, float shellDistance, float scale, float threshold, float brightness) {
                vec3 p = (ro + rd * shellDistance) * scale;
                vec3 cell = floor(p);
                vec2 local = fract(p.xy) - 0.5;
                float rnd = hash31(cell);
                float exists = step(threshold, rnd);
                float radius = length(local);
                float core = 1.0 - smoothstep(0.0, 0.075, radius);
                float glow = 1.0 - smoothstep(0.0, 0.28, radius);
                float twinkle = 0.72 + 0.28 * sin(uTime * (0.8 + rnd * 2.4) + rnd * 41.0);
                vec3 tint = mix(vec3(0.48, 0.68, 1.0), vec3(1.0, 0.72, 0.42), hash31(cell + vec3(19.1, 7.7, 3.2)));
                float spikeX = max(0.0, 1.0 - abs(local.x) * 32.0) * max(0.0, 1.0 - abs(local.y) * 5.0);
                float spikeY = max(0.0, 1.0 - abs(local.y) * 32.0) * max(0.0, 1.0 - abs(local.x) * 5.0);
                return tint * exists * twinkle * brightness * (core * 1.7 + glow * 0.22 + (spikeX + spikeY) * core * 0.55);
            }

            vec3 aces(vec3 x) {
                return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3(0.0), vec3(1.0));
            }

            void main() {
                vec2 uv = vUv * 2.0 - 1.0;
                uv.x *= uResolution.x / max(1.0, uResolution.y);
                vec3 ro = uCameraPosition;
                vec3 rd = normalize(uCameraForward + uCameraRight * uv.x * uTanFov + uCameraUp * uv.y * uTanFov);
                float bandCoordinate = rd.y + rd.x * 0.22;
                float band = exp(-bandCoordinate * bandCoordinate * 14.44);
                vec3 background = mix(vec3(0.002, 0.004, 0.012), vec3(0.012, 0.006, 0.028), vUv.y);
                background += vec3(0.018, 0.022, 0.055) * band;
                background += starLayer(ro, rd, 7.0, 1.5, 0.97, 0.42);
                background += starLayer(ro, rd, 19.0, 0.82, 0.94, 0.85);
                background += starLayer(ro, rd, 42.0, 0.48, 0.965, 1.0);
                background += starLayer(ro, rd, 80.0, 0.28, 0.98, 0.72);
                vec3 scaledRo = ro / uNebulaRadii;
                vec3 scaledRd = rd / uNebulaRadii;
                float a = dot(scaledRd, scaledRd);
                float b = dot(scaledRo, scaledRd);
                float c = dot(scaledRo, scaledRo) - 1.0;
                float h = b * b - a * c;
                float transmittance = 1.0;
                vec3 volumeColor = vec3(0.0);
                vec3 drift = vec3(uTime * 0.006, uTime * 0.003, -uTime * 0.004);
                vec3 lightDirection = normalize(vec3(-0.45, 0.75, 0.35));
                if (h > 0.0) {
                    float root = sqrt(h);
                    float t0 = max(0.0, (-b - root) / a);
                    float t1 = (-b + root) / a;
                    if (t1 > t0) {
                        float stepLength = (t1 - t0) / max(1.0, uSteps);
                        float jitter = hash21(gl_FragCoord.xy);
                        for (int i = 0; i < 96; i++) {
                            if (float(i) >= uSteps || transmittance < 0.025) break;
                            float t = t0 + (float(i) + jitter) * stepLength;
                            vec3 unitP = scaledRo + scaledRd * t;
                            vec3 p = ro + rd * t;
                            vec3 uvw = unitP * 0.5 + 0.5;
                            vec4 baseSample = texture(uVolume, uvw + drift * 0.08);
                            vec4 detailSample = texture(uVolume, uvw * 2.37 + vec3(0.17, 0.31, 0.47) + baseSample.rgb * 0.09 + drift * 0.15);
                            float cloud = smoothstep(0.06, 0.66, baseSample.a);
                            float density = cloud * (0.48 + detailSample.a * 1.2);
                            density += (1.0 - cloud) * smoothstep(0.55, 0.95, detailSample.a) * 0.04;
                            float envelope = 1.0 - smoothstep(0.72, 1.0, length(unitP));
                            density *= envelope;
                            if (density > 0.002) {
                                float sigma = density * uDensity * stepLength;
                                float alpha = 1.0 - exp(-sigma);
                                float luminance = dot(baseSample.rgb, vec3(0.2126, 0.7152, 0.0722));
                                vec3 saturated = mix(vec3(luminance), baseSample.rgb, 1.55);
                                vec3 tint = mix(vec3(0.08, 0.16, 0.38), vec3(0.52, 0.12, 0.25), baseSample.r);
                                vec3 cloudColor = max(saturated, vec3(0.0)) * 1.08 + detailSample.rgb * 0.06 + tint * 0.06;
                                cloudColor = pow(max(cloudColor, vec3(0.0)), vec3(1.16));
                                float diffuse = max(0.0, dot(normalize(p + vec3(0.001)), lightDirection));
                                float scatter = pow(max(0.0, dot(rd, lightDirection)), 3.0);
                                float shimmer = 0.9 + 0.1 * sin(p.x * 1.7 + p.y * 2.3 + p.z * 1.9 + uTime * 0.22);
                                vec3 emission = cloudColor * (0.32 + density * 1.25) * (0.48 + diffuse * 0.72 + scatter * 0.3) * shimmer;
                                volumeColor += transmittance * emission * alpha;
                                transmittance *= exp(-sigma * 0.82);
                            }
                        }
                    }
                }
                vec3 color = volumeColor + background * transmittance;
                float vignette = 1.0 - 0.32 * dot(uv * 0.52, uv * 0.52);
                color *= clamp(vignette, 0.48, 1.0);
                color = aces(color * uExposure);
                float finalLuma = dot(color, vec3(0.2126, 0.7152, 0.0722));
                color = clamp(mix(vec3(finalLuma), color, 1.22), vec3(0.0), vec3(1.0));
                color = pow(max(color, vec3(0.0)), vec3(1.0 / 2.0));
                float grain = hash21(gl_FragCoord.xy + vec2(17.0, 43.0)) - 0.5;
                color += vec3(grain * 0.003);
                outColor = vec4(clamp(color, vec3(0.0), vec3(1.0)), 1.0);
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
            const message = gl.getProgramInfoLog(program) || 'Volume shader linking failed';
            gl.deleteProgram(program);
            throw new Error(message);
        }
        return program;
    }

    function getVolumeQuality() {
        const compact = isCompactViewer();
        const pixelRatio = window.devicePixelRatio || 1;
        return {
            steps: compact ? 64 : 96,
            ratio: compact ? Math.min(1.25, pixelRatio) : Math.min(1.75, Math.max(1.25, pixelRatio * 1.25)),
            interval: compact ? 32 : 24,
        };
    }

    function setupVolumeGL(gl, image) {
        cleanupGL();
        viewer.gl = gl;
        viewer.program = createVolumeProgram(gl);
        const volume = createVolume(image);
        viewer.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_3D, viewer.texture);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, volume.size, volume.size, volume.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, volume.data);
        viewer.buffers = { quad: gl.createBuffer() };
        gl.bindBuffer(gl.ARRAY_BUFFER, viewer.buffers.quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
            -1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1,
        ]), gl.STATIC_DRAW);
        viewer.rendererType = 'volume';
        viewer.pointCount = 0;
        viewer.autoFlight = !viewer.reducedMotion;
        viewer.time = 0;
        viewer.lastFrameTime = 0;
        viewer.lastDrawTime = 0;
        const quality = getVolumeQuality();
        viewer.renderSteps = quality.steps;
        viewer.renderRatio = quality.ratio;
        viewer.frameInterval = quality.interval;
        resetView();
        viewer.locations = {
            position: gl.getAttribLocation(viewer.program, 'aPosition'),
            resolution: gl.getUniformLocation(viewer.program, 'uResolution'),
            cameraPosition: gl.getUniformLocation(viewer.program, 'uCameraPosition'),
            cameraForward: gl.getUniformLocation(viewer.program, 'uCameraForward'),
            cameraRight: gl.getUniformLocation(viewer.program, 'uCameraRight'),
            cameraUp: gl.getUniformLocation(viewer.program, 'uCameraUp'),
            radii: gl.getUniformLocation(viewer.program, 'uNebulaRadii'),
            tanFov: gl.getUniformLocation(viewer.program, 'uTanFov'),
            time: gl.getUniformLocation(viewer.program, 'uTime'),
            density: gl.getUniformLocation(viewer.program, 'uDensity'),
            exposure: gl.getUniformLocation(viewer.program, 'uExposure'),
            steps: gl.getUniformLocation(viewer.program, 'uSteps'),
            volume: gl.getUniformLocation(viewer.program, 'uVolume'),
        };
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        viewer.mode = '3d';
        elements.canvas.hidden = false;
        elements.fallback.hidden = true;
        elements.loading.hidden = true;
        elements.status.textContent = 'Outside the nebula · drag to look · scroll, pinch, or press W to fly through';
        updateModeButtons();
        draw();
        requestRender();
    }

    function drawVolume() {
        const gl = viewer.gl;
        if (!gl || !viewer.program || !viewer.locations || viewer.rendererType !== 'volume') return;
        resizeCanvas();
        const basis = getCameraBasis();
        gl.viewport(0, 0, elements.canvas.width, elements.canvas.height);
        gl.clearColor(0.002, 0.003, 0.012, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(viewer.program);
        gl.uniform2f(viewer.locations.resolution, elements.canvas.width, elements.canvas.height);
        gl.uniform3f(viewer.locations.cameraPosition, ...viewer.position);
        gl.uniform3f(viewer.locations.cameraForward, ...basis.forward);
        gl.uniform3f(viewer.locations.cameraRight, ...basis.right);
        gl.uniform3f(viewer.locations.cameraUp, ...basis.up);
        gl.uniform3f(viewer.locations.radii, ...NEBULA_RADII);
        gl.uniform1f(viewer.locations.tanFov, 0.72);
        gl.uniform1f(viewer.locations.time, viewer.reducedMotion ? 0 : viewer.time);
        gl.uniform1f(viewer.locations.density, 5.8);
        gl.uniform1f(viewer.locations.exposure, 1.08);
        gl.uniform1f(viewer.locations.steps, viewer.renderSteps);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_3D, viewer.texture);
        gl.uniform1i(viewer.locations.volume, 0);
        bindAttribute(gl, viewer.buffers.quad, viewer.locations.position, 2);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function setupPointGL(image) {
        try {
            cleanupGL();
            const gl = elements.canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false })
                || elements.canvas.getContext('experimental-webgl');
            if (!gl) throw new Error('WebGL is unavailable');
            const program = createPointProgram(gl);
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
            viewer.rendererType = 'points';
            viewer.texture = null;
            viewer.autoFlight = false;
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
            elements.status.textContent = 'Drag to orbit · scroll or pinch to zoom · particle fallback · fixed subtle depth';
            updateModeButtons();
            draw();
            requestRender();
        } catch (error) {
            console.warn('Nebula renderer fallback:', error.message);
            cleanupGL();
            showFallback('The immersive 3D renderer is unavailable in this browser or the image cannot be read here. Showing the original 2D image.');
        }
    }

    function cleanupGL() {
        const gl = viewer.gl;
        if (gl) {
            if (viewer.buffers) {
                Object.values(viewer.buffers).forEach(buffer => gl.deleteBuffer(buffer));
            }
            if (viewer.texture) gl.deleteTexture(viewer.texture);
            if (viewer.program) gl.deleteProgram(viewer.program);
        }
        viewer.gl = null;
        viewer.program = null;
        viewer.texture = null;
        viewer.rendererType = 'points';
        viewer.time = 0;
        viewer.lastDrawTime = 0;
        viewer.autoFlight = false;
        viewer.position = [...APPROACH_POSITION];
        viewer.travel = 0;
        viewer.insideNebula = false;
        viewer.hasEnteredNebula = false;
        viewer.depthScale = FIXED_DEPTH;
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
        if (viewer.rendererType === 'volume') {
            const quality = getVolumeQuality();
            viewer.renderSteps = quality.steps;
            viewer.renderRatio = quality.ratio;
            viewer.frameInterval = quality.interval;
        }
        const ratio = viewer.rendererType === 'volume'
            ? viewer.renderRatio
            : Math.min(2, window.devicePixelRatio || 1);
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

    function drawPoints() {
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
        gl.uniform1f(viewer.locations.depthScale, FIXED_DEPTH);
        gl.uniform1f(viewer.locations.referenceDistance, viewer.baseDistance);
        gl.uniform1f(viewer.locations.pixelRatio, Math.min(2, window.devicePixelRatio || 1));
        bindAttribute(gl, viewer.buffers.position, viewer.locations.position, 3);
        bindAttribute(gl, viewer.buffers.color, viewer.locations.color, 3);
        bindAttribute(gl, viewer.buffers.alpha, viewer.locations.alpha, 1);
        bindAttribute(gl, viewer.buffers.size, viewer.locations.size, 1);
        gl.drawArrays(gl.POINTS, 0, viewer.pointCount);
    }

    function setupGL(image) {
        const gl = elements.canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false });
        if (!gl) {
            setupPointGL(image);
            return;
        }
        try {
            setupVolumeGL(gl, image);
        } catch (error) {
            console.warn('Volumetric renderer fallback:', error.message);
            cleanupGL();
            showFallback('The immersive 3D renderer is unavailable in this browser or the image cannot be read here. Showing the original 2D image.');
        }
    }

    function draw() {
        if (viewer.rendererType === 'volume') drawVolume();
        else drawPoints();
    }

    window.NebulaViewer = { init, open, close };
})();
