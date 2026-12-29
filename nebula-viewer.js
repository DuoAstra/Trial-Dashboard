(() => {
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
        reducedMotion: false,
        motionEnabled: true,
        deviceListening: false,
        deviceRequestPending: false,
        deviceRequestToken: 0,
        deviceActive: false,
        deviceStatusShown: false,
        targetX: 0,
        targetY: 0,
        currentX: 0,
        currentY: 0,
        frame: null,
        lastFrameTime: 0,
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
            'nebula-viewer-close', 'nebula-viewer-stage', 'nebula-parallax-backdrop',
            'nebula-parallax-stars', 'nebula-parallax-image', 'nebula-viewer-loading',
            'nebula-motion', 'nebula-tilt', 'nebula-reset', 'nebula-hd-link',
            'nebula-viewer-window', 'nebula-viewer-image-note',
            'nebula-viewer-credit-link', 'nebula-viewer-license-link',
            'nebula-viewer-plan', 'nebula-viewer-status', 'nebula-gallery',
        ];
        ids.forEach(id => {
            const key = id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
            elements[key] = document.getElementById(id);
        });
        elements.root = elements.nebulaViewer;
        elements.stage = elements.nebulaViewerStage;
        elements.backdrop = elements.nebulaParallaxBackdrop;
        elements.stars = elements.nebulaParallaxStars;
        elements.image = elements.nebulaParallaxImage;
        elements.loading = elements.nebulaViewerLoading;
        elements.closeButton = elements.nebulaViewerClose;
        elements.motionButton = elements.nebulaMotion;
        elements.tiltButton = elements.nebulaTilt;
        elements.resetButton = elements.nebulaReset;
        elements.hdLink = elements.nebulaHdLink;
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
            <button class="nebula-tile" type="button" data-nebula-target="${escapeHtml(target.key)}" aria-label="Open HD parallax image of ${escapeHtml(target.name)}">
                <img src="${escapeHtml(target.image)}" alt="" loading="lazy" decoding="async">
                <span class="nebula-tile-shade" aria-hidden="true"></span>
                <span class="nebula-tile-content">
                    <span class="nebula-tile-name">${escapeHtml(target.name)}</span>
                    <span class="nebula-tile-id">${escapeHtml(target.id)}</span>
                    <span class="nebula-tile-cta">✦ HD parallax</span>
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
        viewer.motionEnabled = !viewer.reducedMotion;
        renderGallery();
        bindEvents();
        updateMotionButtons();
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
        elements.motionButton.addEventListener('click', toggleMotion);
        elements.tiltButton.addEventListener('click', enableDeviceTilt);
        elements.resetButton.addEventListener('click', centerImage);
        elements.plan.addEventListener('click', () => {
            const target = viewer.target;
            const opportunity = viewer.opportunity;
            close();
            viewer.onUseInSession?.(target, opportunity);
        });

        elements.stage.addEventListener('pointermove', handlePointerMove);
        elements.stage.addEventListener('pointerleave', handlePointerLeave);
        elements.stage.addEventListener('pointerdown', event => {
            elements.image.focus({ preventScroll: true });
            handlePointerMove(event);
        });
        elements.image.addEventListener('keydown', handleImageKeydown);
        elements.image.addEventListener('load', handleImageLoad);
        elements.image.addEventListener('error', handleImageError);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) cancelFrame();
            else if (viewer.open) {
                viewer.lastFrameTime = 0;
                requestMotionFrame();
            }
        });

        if (typeof window.matchMedia === 'function') {
            const media = window.matchMedia('(prefers-reduced-motion: reduce)');
            const changed = event => {
                viewer.reducedMotion = event.matches;
                viewer.motionEnabled = !event.matches;
                if (viewer.reducedMotion) {
                    resetParallax();
                    stopDeviceTilt();
                } else {
                    requestMotionFrame();
                }
                updateMotionButtons();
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
        stopDeviceTilt();
        viewer.loadToken += 1;
        const token = viewer.loadToken;
        viewer.open = true;
        viewer.target = target;
        viewer.opportunity = opportunity;
        viewer.lastFocused = trigger || document.activeElement;
        viewer.previousOverflow = document.body.style.overflow;
        viewer.motionEnabled = !viewer.reducedMotion;
        viewer.deviceActive = false;
        viewer.deviceStatusShown = false;
        resetParallax();

        elements.root.hidden = false;
        elements.root.classList.add('is-open');
        document.body.classList.add('viewer-open');
        document.body.style.overflow = 'hidden';
        elements.nebulaViewerTitle.textContent = target.name;
        elements.nebulaViewerSubtitle.textContent = `${target.id} · HD image with subtle parallax`;
        elements.window.textContent = formatOpportunity(opportunity);
        elements.imageNote.textContent = [target.imageTitle, target.imageNote].filter(Boolean).join(' · ');
        elements.creditLink.textContent = target.imageCredit || 'Image credit';
        elements.creditLink.href = target.imageSource || 'CREDITS.md';
        elements.licenseLink.textContent = target.imageLicense || 'Usage information';
        elements.licenseLink.href = target.imageLicenseUrl || 'CREDITS.md';
        elements.status.textContent = '';
        elements.plan.disabled = false;
        elements.hdLink.href = target.image;
        elements.image.dataset.loadToken = String(token);
        elements.image.alt = `${target.name} — native-resolution astronomical image: ${target.imageTitle || ''}`;
        elements.image.hidden = false;
        elements.backdrop.hidden = false;
        elements.image.classList.remove('is-loaded');
        elements.backdrop.classList.remove('is-loaded');
        elements.loading.hidden = false;
        elements.loading.textContent = 'Loading HD image…';
        updateMotionButtons();
        elements.closeButton.focus({ preventScroll: true });
        elements.backdrop.src = target.image;
        elements.image.src = target.image;
        if (elements.image.complete && elements.image.naturalWidth) handleImageLoad();
    }

    function close() {
        if (!viewer.open) return;
        viewer.open = false;
        viewer.loadToken += 1;
        cancelFrame();
        stopDeviceTilt();
        elements.root.hidden = true;
        elements.root.classList.remove('is-open');
        document.body.classList.remove('viewer-open');
        document.body.style.overflow = viewer.previousOverflow;
        elements.image.classList.remove('is-loaded');
        elements.backdrop.classList.remove('is-loaded');
        viewer.target = null;
        viewer.opportunity = null;
        if (viewer.lastFocused && typeof viewer.lastFocused.focus === 'function') {
            viewer.lastFocused.focus({ preventScroll: true });
        }
    }

    function handleImageLoad() {
        const token = Number(elements.image.dataset.loadToken);
        if (!viewer.open || token !== viewer.loadToken) return;
        elements.image.classList.add('is-loaded');
        elements.backdrop.classList.add('is-loaded');
        elements.loading.hidden = true;
        elements.status.textContent = viewer.reducedMotion
            ? 'Native-resolution image · reduced motion is enabled'
            : 'Move your pointer or use arrow keys · subtle layered parallax';
        updateMotionButtons();
        requestMotionFrame();
    }

    function handleImageError() {
        const token = Number(elements.image.dataset.loadToken);
        if (!viewer.open || token !== viewer.loadToken) return;
        cancelFrame();
        elements.image.classList.remove('is-loaded');
        elements.backdrop.classList.remove('is-loaded');
        elements.loading.hidden = true;
        elements.status.textContent = 'The image could not be loaded. Please try again when the local asset is available.';
    }

    function handlePointerMove(event) {
        if (!viewer.open || !viewer.motionEnabled || viewer.reducedMotion || viewer.deviceActive) return;
        const rectangle = elements.stage.getBoundingClientRect();
        if (!rectangle.width || !rectangle.height) return;
        const x = clamp(((event.clientX - rectangle.left) / rectangle.width) * 2 - 1, -1, 1);
        const y = clamp(((event.clientY - rectangle.top) / rectangle.height) * 2 - 1, -1, 1);
        setParallaxTarget(x, y);
    }

    function handlePointerLeave() {
        if (viewer.deviceActive) return;
        setParallaxTarget(0, 0);
    }

    function handleImageKeydown(event) {
        const step = 0.18;
        const movements = {
            ArrowLeft: () => setParallaxTarget(viewer.targetX - step, viewer.targetY),
            ArrowRight: () => setParallaxTarget(viewer.targetX + step, viewer.targetY),
            ArrowUp: () => setParallaxTarget(viewer.targetX, viewer.targetY - step),
            ArrowDown: () => setParallaxTarget(viewer.targetX, viewer.targetY + step),
        };
        if (movements[event.key]) {
            event.preventDefault();
            movements[event.key]();
        } else if (event.key === '0') {
            event.preventDefault();
            centerImage();
        }
    }

    function setParallaxTarget(x, y) {
        if (!viewer.open || !viewer.motionEnabled || viewer.reducedMotion) return;
        viewer.targetX = clamp(x, -1, 1);
        viewer.targetY = clamp(y, -1, 1);
        requestMotionFrame();
    }

    function centerImage() {
        viewer.deviceActive = false;
        resetParallax();
        if (viewer.open) elements.status.textContent = 'Image centered · move your pointer or tilt your device to resume parallax';
        updateMotionButtons();
    }

    function resetParallax() {
        viewer.targetX = 0;
        viewer.targetY = 0;
        viewer.currentX = 0;
        viewer.currentY = 0;
        viewer.deviceActive = false;
        viewer.lastFrameTime = 0;
        cancelFrame();
        applyParallax();
    }

    function toggleMotion() {
        if (viewer.reducedMotion) return;
        viewer.motionEnabled = !viewer.motionEnabled;
        if (viewer.motionEnabled) requestMotionFrame();
        else resetParallax();
        elements.status.textContent = viewer.motionEnabled
            ? 'Parallax enabled · move your pointer or tilt your device'
            : 'Parallax paused · the native-resolution image remains sharp';
        updateMotionButtons();
    }

    function updateMotionButtons() {
        if (!elements.motionButton) return;
        const supported = typeof window.DeviceOrientationEvent !== 'undefined';
        elements.motionButton.disabled = viewer.reducedMotion;
        elements.motionButton.setAttribute('aria-pressed', String(viewer.motionEnabled && !viewer.reducedMotion));
        elements.motionButton.textContent = viewer.reducedMotion ? 'Motion off' : viewer.motionEnabled ? 'Pause motion' : 'Enable motion';
        elements.tiltButton.hidden = !supported;
        elements.tiltButton.disabled = viewer.reducedMotion || !viewer.motionEnabled || viewer.deviceListening || viewer.deviceRequestPending;
        elements.tiltButton.textContent = viewer.deviceRequestPending ? 'Requesting…' : viewer.deviceListening ? 'Tilt active' : 'Enable tilt';
        elements.resetButton.disabled = !viewer.open;
    }

    async function enableDeviceTilt() {
        if (viewer.reducedMotion || !viewer.motionEnabled || viewer.deviceListening || viewer.deviceRequestPending) return;
        const Orientation = window.DeviceOrientationEvent;
        if (!Orientation) {
            elements.status.textContent = 'Device tilt is not available here · pointer parallax is still active';
            return;
        }
        const requestToken = ++viewer.deviceRequestToken;
        viewer.deviceRequestPending = true;
        updateMotionButtons();
        try {
            if (typeof Orientation.requestPermission === 'function') {
                const permission = await Orientation.requestPermission();
                if (permission !== 'granted') {
                    if (requestToken === viewer.deviceRequestToken) elements.status.textContent = 'Tilt permission was not granted · pointer parallax is still active';
                    return;
                }
            }
            if (requestToken !== viewer.deviceRequestToken || !viewer.open || viewer.reducedMotion || !viewer.motionEnabled) return;
            window.addEventListener('deviceorientation', handleDeviceOrientation);
            viewer.deviceListening = true;
            elements.status.textContent = 'Tilt your device gently · the image and ambient layer will move at different rates';
        } catch {
            if (requestToken === viewer.deviceRequestToken) elements.status.textContent = 'Device tilt could not be enabled · pointer parallax is still active';
        } finally {
            if (requestToken === viewer.deviceRequestToken) {
                viewer.deviceRequestPending = false;
                updateMotionButtons();
            }
        }
    }

    function stopDeviceTilt() {
        viewer.deviceRequestToken += 1;
        if (viewer.deviceListening) window.removeEventListener('deviceorientation', handleDeviceOrientation);
        viewer.deviceListening = false;
        viewer.deviceActive = false;
        viewer.deviceRequestPending = false;
        updateMotionButtons();
    }

    function handleDeviceOrientation(event) {
        if (!viewer.open || !viewer.motionEnabled || viewer.reducedMotion || document.hidden) return;
        if (!Number.isFinite(event.gamma) && !Number.isFinite(event.beta)) return;
        const gamma = Number.isFinite(event.gamma) ? event.gamma : 0;
        const beta = Number.isFinite(event.beta) ? event.beta : 45;
        viewer.deviceActive = true;
        setParallaxTarget(clamp(gamma / 30, -1, 1), clamp((beta - 45) / 30, -1, 1));
        if (!viewer.deviceStatusShown) {
            viewer.deviceStatusShown = true;
            elements.status.textContent = 'Device tilt parallax active · move gently for the iOS-style scene effect';
        }
    }

    function cancelFrame() {
        if (viewer.frame !== null) {
            cancelAnimationFrame(viewer.frame);
            viewer.frame = null;
        }
    }

    function requestMotionFrame() {
        if (!viewer.open || !viewer.motionEnabled || viewer.reducedMotion || document.hidden || viewer.frame !== null) return;
        viewer.frame = requestAnimationFrame(renderMotionFrame);
    }

    function renderMotionFrame(time) {
        viewer.frame = null;
        if (!viewer.open || !viewer.motionEnabled || viewer.reducedMotion || document.hidden) return;
        const delta = viewer.lastFrameTime ? Math.min(40, time - viewer.lastFrameTime) : 16;
        viewer.lastFrameTime = time;
        const ease = 1 - Math.exp(-delta * 0.014);
        viewer.currentX += (viewer.targetX - viewer.currentX) * ease;
        viewer.currentY += (viewer.targetY - viewer.currentY) * ease;
        if (Math.abs(viewer.targetX - viewer.currentX) < 0.001) viewer.currentX = viewer.targetX;
        if (Math.abs(viewer.targetY - viewer.currentY) < 0.001) viewer.currentY = viewer.targetY;
        applyParallax();
        if (viewer.currentX !== viewer.targetX || viewer.currentY !== viewer.targetY) requestMotionFrame();
        else viewer.lastFrameTime = 0;
    }

    function applyParallax() {
        if (!elements.image) return;
        const x = viewer.currentX;
        const y = viewer.currentY;
        const rotateX = (-y * 1.6).toFixed(3);
        const rotateY = (x * 2).toFixed(3);
        const imageX = (-x * 6).toFixed(2);
        const imageY = (-y * 4).toFixed(2);
        elements.image.style.transform = `perspective(1200px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translate3d(${imageX}px, ${imageY}px, 0) scale(1.035)`;
        elements.backdrop.style.transform = `translate3d(${(x * 14).toFixed(2)}px, ${(y * 10).toFixed(2)}px, 0) scale(1.18)`;
        elements.stars.style.transform = `translate3d(${(x * 4).toFixed(2)}px, ${(y * 3).toFixed(2)}px, 0)`;
    }

    function handleDocumentKeydown(event) {
        if (!viewer.open) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            close();
            return;
        }
        if (event.key !== 'Tab') return;
        const focusable = Array.from(elements.root.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]'))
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

    window.NebulaViewer = { init, open, close };
})();
