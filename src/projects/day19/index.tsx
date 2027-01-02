import { useEffect, useRef, useState } from 'react';
import GUI from 'lil-gui';
import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { PromptHint } from '../../components/PromptHint';
import { CompletedSketch } from '../../utils/utils';

const DRAW_SIZE = 1024;
const DRAW_PADDING = DRAW_SIZE * 0.06;
const BACKGROUND_COLOR = '#0d0b10';

const PALETTES = {
    Rainbow: ['#e63946', '#ff9f1c', '#fffc66', '#06d617', '#257ac9', '#1931a8', '#6b00d6'],
    CMYK: ['#00a8e8', '#ec008c', '#ffe600', '#171717'],
    'Warm earth': ['#6f1d1b', '#bb9457', '#432818', '#99582a', '#a4ac86', '#656d4a'],
} as const;

type PaletteName = keyof typeof PALETTES;
type AlgorithmId = 'wander' | 'hilbert' | 'spiral' | 'gosper';
type Point = { x: number; y: number };
type PathState = {
    x: number;
    y: number;
    angle: number;
    step: number;
    leg: number;
    radius: number;
    started: boolean;
    points: Point[];
};
type PathContext = {
    size: number;
    progress: number;
    stepSize: number;
    randomness: number;
    turnStrength: number;
    spiralSpacing: number;
    spiralSpeed: number;
};
type PathAlgorithm = {
    create: (order: number, padding: number) => PathState;
    next: (state: PathState, context: PathContext) => Point;
};
type SketchSettings = {
    algorithm: AlgorithmId;
    palette: PaletteName;
    density: number;
    randomness: number;
    turnStrength: number;
    spiralSpacing: number;
    spiralSpeed: number;
    hilbertOrder: number;
    gosperOrder: number;
    lineWidth: number;
    minCycleSeconds: number;
    maxCycleSeconds: number;
    cyclesBeforePause: number;
    paused: boolean;
};

const DEFAULT_SETTINGS: SketchSettings = {
    algorithm: 'wander',
    palette: 'Rainbow',
    density: 48,
    randomness: 0.55,
    turnStrength: 1.2,
    spiralSpacing: 0.08,
    spiralSpeed: 2.5,
    hilbertOrder: 6,
    gosperOrder: 5,
    lineWidth: 3,
    minCycleSeconds: 3,
    maxCycleSeconds: 8,
    cyclesBeforePause: 8,
    paused: false,
};

function createHilbertPoint(index: number, order: number): Point {
    const side = 1 << order;
    let x = 0;
    let y = 0;
    let value = index;

    for (let scale = 1; scale < side; scale *= 2) {
        const rx = 1 & Math.floor(value / 2);
        const ry = 1 & (value ^ rx);
        if (ry === 0) {
            if (rx === 1) {
                x = scale - 1 - x;
                y = scale - 1 - y;
            }
            [x, y] = [y, x];
        }
        x += scale * rx;
        y += scale * ry;
        value = Math.floor(value / 4);
    }

    return {
        x: (x / (side - 1)) * DRAW_SIZE,
        y: (y / (side - 1)) * DRAW_SIZE,
    };
}

function createHilbertPoints(order: number) {
    const pointCount = 1 << (order * 2);
    return Array.from({ length: pointCount }, (_, index) => createHilbertPoint(index, order));
}

function createGosperPoints(order: number): Point[] {
    let instructions = 'A';
    for (let iteration = 0; iteration < order; iteration += 1) {
        let next = '';
        for (const instruction of instructions) {
            if (instruction === 'A') next += 'A-B--B+A++AA+B-';
            else if (instruction === 'B') next += '+A-BB--B-A++A+B';
            else next += instruction;
        }
        instructions = next;
    }

    const points: Point[] = [{ x: 0, y: 0 }];
    let x = 0;
    let y = 0;
    let angle = 0;
    const turn = Math.PI / 3;
    for (const instruction of instructions) {
        if (instruction === 'A' || instruction === 'B') {
            x += Math.cos(angle);
            y += Math.sin(angle);
            points.push({ x, y });
        } else if (instruction === '+') {
            angle += turn;
        } else if (instruction === '-') {
            angle -= turn;
        }
    }

    const minX = Math.min(...points.map((point) => point.x));
    const maxX = Math.max(...points.map((point) => point.x));
    const minY = Math.min(...points.map((point) => point.y));
    const maxY = Math.max(...points.map((point) => point.y));
    const scale = Math.min(
        DRAW_SIZE / Math.max(1, maxX - minX),
        DRAW_SIZE / Math.max(1, maxY - minY),
    );

    return points.map((point) => ({
        x: (point.x - minX) * scale,
        y: (point.y - minY) * scale,
    }));
}

function nextOrderedPoint(state: PathState, context: PathContext): Point {
    const lastIndex = state.points.length - 1;
    const progressIndex = Math.floor(context.progress * lastIndex);
    state.step = Math.min(lastIndex, Math.max(state.step + 1, progressIndex));
    const point = state.points[state.step];
    state.x = point.x;
    state.y = point.y;
    const padding = context.size * (DRAW_PADDING / DRAW_SIZE);
    const drawableSize = context.size - padding * 2;
    return {
        x: padding + (point.x / DRAW_SIZE) * drawableSize,
        y: padding + (point.y / DRAW_SIZE) * drawableSize,
    };
}

function moveWithBounce(state: PathState, angle: number, context: PathContext): Point {
    const padding = context.size * (DRAW_PADDING / DRAW_SIZE);
    const max = context.size - padding;
    let nextX = state.x + Math.cos(angle) * context.stepSize;
    let nextY = state.y + Math.sin(angle) * context.stepSize;

    if (nextX < padding || nextX > max) {
        angle = Math.PI - angle;
        nextX = state.x + Math.cos(angle) * context.stepSize;
    }
    if (nextY < padding || nextY > max) {
        angle = -angle;
        nextY = state.y + Math.sin(angle) * context.stepSize;
    }

    state.x = Math.min(max, Math.max(padding, nextX));
    state.y = Math.min(max, Math.max(padding, nextY));
    state.angle = angle;
    return { x: state.x, y: state.y };
}

const PATH_ALGORITHMS: Record<AlgorithmId, PathAlgorithm> = {
    wander: {
        create: (_order, padding) => ({
            x: padding,
            y: padding,
            angle: Math.random() * Math.PI * 2,
            step: 0,
            leg: 0,
            radius: 0,
            started: false,
            points: [],
        }),
        next: (state, context) => {
            const turn = (Math.random() - 0.5) * context.randomness * context.turnStrength * 2;
            return moveWithBounce(state, state.angle + turn, context);
        },
    },
    hilbert: {
        create: (order) => ({
            x: 0,
            y: 0,
            angle: 0,
            step: 0,
            leg: 0,
            radius: 0,
            started: false,
            points: createHilbertPoints(order),
        }),
        next: nextOrderedPoint,
    },
    spiral: {
        create: (_order, padding) => ({
            x: padding,
            y: padding,
            angle: 0,
            step: 0,
            leg: 0,
            radius: 0,
            started: false,
            points: [],
        }),
        next: (state, context) => {
            let distance = context.stepSize * context.spiralSpeed;
            const center = context.size / 2;
            const maxRadius = center - DRAW_PADDING;
            if (!state.started) {
                const approachDistance = center - state.x;
                const approachStep = Math.min(distance, approachDistance);
                state.x += approachStep;
                state.y = DRAW_PADDING;
                distance -= approachStep;
                if (state.x >= center) {
                    state.started = true;
                    state.radius = maxRadius;
                    state.angle = -Math.PI / 2;
                }
            }

            if (state.started && distance > 0) {
                const minRadius = context.size * 0.025;
                const angleStep = distance / Math.max(state.radius, minRadius);
                const radiusStep = (context.size * context.spiralSpacing * angleStep) / (Math.PI * 2);
                state.angle += angleStep;
                state.radius += state.leg === 0 ? -radiusStep : radiusStep;
                if (state.radius <= minRadius) {
                    state.radius = minRadius;
                    state.leg = 1;
                } else if (state.radius >= maxRadius) {
                    state.radius = maxRadius;
                    state.leg = 0;
                }
                state.x = center + Math.cos(state.angle) * state.radius;
                state.y = center + Math.sin(state.angle) * state.radius;
            }
            return { x: state.x, y: state.y };
        },
    },
    gosper: {
        create: (order) => ({
            x: 0,
            y: 0,
            angle: 0,
            step: 0,
            leg: 0,
            radius: 0,
            started: false,
            points: createGosperPoints(order),
        }),
        next: nextOrderedPoint,
    },
};

const Day19Project = () => {
    const { size } = useThree();
    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
    const settingsRef = useRef<SketchSettings>({ ...DEFAULT_SETTINGS });
    const algorithmControlRef = useRef<{ updateDisplay: () => void } | null>(null);
    const pauseControlRef = useRef<{ updateDisplay: () => void } | null>(null);
    const pauseAnimationRef = useRef<((paused: boolean) => void) | null>(null);
    const resetAnimationRef = useRef<(() => void) | null>(null);
    const toggleGUIRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        const gui = new GUI();
        gui.hide();
        const settings = settingsRef.current;
        let maxDurationControl: { updateDisplay: () => void } | undefined;

        algorithmControlRef.current = gui.add(settings, 'algorithm', {
            Wandering: 'wander',
            'Hilbert curve': 'hilbert',
            'Concentric spiral': 'spiral',
            'Gosper curve': 'gosper',
        }).name('Path algorithm');
        gui.add(settings, 'palette', Object.keys(PALETTES))
            .name('Color palette');
        gui.add(settings, 'density', 12, 120, 1).name('Path density');
        gui.add(settings, 'randomness', 0, 1, 0.01).name('Randomness');
        gui.add(settings, 'lineWidth', 0.5, 10, 0.1).name('Line width');
        gui.add(settings, 'minCycleSeconds', 3, 8, 0.1)
            .name('Min cycle seconds')
            .onChange((value: number) => {
                if (value > settings.maxCycleSeconds) {
                    settings.maxCycleSeconds = value;
                    maxDurationControl?.updateDisplay();
                }
            });
        maxDurationControl = gui.add(settings, 'maxCycleSeconds', 3, 8, 0.1)
            .name('Max cycle seconds')
            .onChange((value: number) => {
                if (value < settings.minCycleSeconds) {
                    settings.minCycleSeconds = value;
                    gui.controllersRecursive().find((control) => control.property === 'minCycleSeconds')
                        ?.updateDisplay();
                }
            });
        gui.add(settings, 'cyclesBeforePause', 0, 30, 1)
            .name('Cycles before pause (0 = never)');
        pauseControlRef.current = gui.add(settings, 'paused')
            .name('Paused')
            .onChange((paused: boolean) => pauseAnimationRef.current?.(paused));
        gui.add(settings, 'turnStrength', 0.1, 3, 0.05).name('Wander turn');
        gui.add(settings, 'spiralSpacing', 0.02, 0.18, 0.005).name('Spiral spacing');
        gui.add(settings, 'spiralSpeed', 1, 12, 0.25).name('Spiral speed');
        gui.add(settings, 'hilbertOrder', 3, 6, 1).name('Hilbert max order');
        gui.add(settings, 'gosperOrder', 2, 5, 1).name('Gosper order');
        gui.add({ reset: () => resetAnimationRef.current?.() }, 'reset')
            .name('Clear & restart');

        const toggleGUIVisibility = () => {
            gui.domElement.style.display = gui.domElement.style.display === 'none' ? '' : 'none';
        };
        toggleGUIRef.current = toggleGUIVisibility;

        const handleGUIKeydown = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() === 'h') {
                toggleGUIVisibility();
            }
        };
        const stopGUIEventPropagation = (event: Event) => event.stopPropagation();
        const guiEvents = ['pointerdown', 'pointerup', 'click', 'dblclick'] as const;
        guiEvents.forEach((eventName) => {
            gui.domElement.addEventListener(eventName, stopGUIEventPropagation);
        });
        window.addEventListener('keydown', handleGUIKeydown);

        return () => {
            window.removeEventListener('keydown', handleGUIKeydown);
            guiEvents.forEach((eventName) => {
                gui.domElement.removeEventListener(eventName, stopGUIEventPropagation);
            });
            algorithmControlRef.current = null;
            pauseControlRef.current = null;
            toggleGUIRef.current = null;
            gui.destroy();
        };
    }, []);

    useEffect(() => {
        if (!canvas) return;
        const drawingCanvas = document.createElement('canvas');
        drawingCanvas.width = DRAW_SIZE;
        drawingCanvas.height = DRAW_SIZE;
        const context = drawingCanvas.getContext('2d');
        const displayContext = canvas.getContext('2d');
        if (!context || !displayContext) return;
        context.globalCompositeOperation = 'lighter';

        let disposed = false;
        let frameId: number | null = null;
        let phase: 'drawing' | 'crashing' | 'rotating' | 'finished' = 'drawing';
        let phaseStartedAt = performance.now();
        let cycleStartedAt = phaseStartedAt;
        let lastFrameAt = phaseStartedAt;
        let cycleDuration = 0;
        let cycleCount = 0;
        let colorIndex = -1;
        let animationPaused = false;
        let stepAccumulator = 0;
        let pauseStartedAt = 0;
        let lastTapAt: number | null = null;
        let tapTimer: number | null = null;
        let gridMode = false;
        let rotationDegrees = 0;
        let cycleWidthScale = 1;
        let cycleRandomness = settingsRef.current.randomness;
        let cycleTurnStrength = settingsRef.current.turnStrength;
        let cycleSpiralSpacing = settingsRef.current.spiralSpacing;
        let cycleSpiralSpeed = settingsRef.current.spiralSpeed;
        let current: Point = { x: DRAW_PADDING, y: DRAW_PADDING };
        let crashStart: Point = { x: 0, y: 0 };
        let pathState = PATH_ALGORITHMS.wander.create(
            settingsRef.current.hilbertOrder,
            DRAW_PADDING,
        );
        let activeAlgorithm = PATH_ALGORITHMS.wander;

        context.clearRect(0, 0, DRAW_SIZE, DRAW_SIZE);

        const renderOutput = () => {
            canvas.style.transform = gridMode ? 'rotate(0deg)' : `rotate(${rotationDegrees}deg)`;
            displayContext.clearRect(0, 0, canvas.width, canvas.height);
            if (!gridMode) {
                displayContext.drawImage(drawingCanvas, 0, 0);
                return;
            }

            const tileSize = canvas.width / 3;
            for (let row = 0; row < 3; row += 1) {
                for (let column = 0; column < 3; column += 1) {
                    displayContext.save();
                    displayContext.translate(
                        column * tileSize + tileSize / 2,
                        row * tileSize + tileSize / 2,
                    );
                    displayContext.rotate(
                        ((row + column) % 4) * Math.PI / 2 + rotationDegrees * Math.PI / 180,
                    );
                    displayContext.drawImage(
                        drawingCanvas,
                        -tileSize / 2,
                        -tileSize / 2,
                        tileSize,
                        tileSize,
                    );
                    displayContext.restore();
                }
            }
        };

        const drawSegment = (point: Point) => {
            context.beginPath();
            context.moveTo(current.x, current.y);
            context.lineTo(point.x, point.y);
            context.strokeStyle = PALETTES[settingsRef.current.palette][colorIndex];
            context.lineWidth = settingsRef.current.lineWidth * cycleWidthScale;
            context.lineCap = 'round';
            context.lineJoin = 'round';
            context.stroke();
            current = point;
        };

        const beginCycle = (now: number) => {
            const settings = settingsRef.current;
            const colors = PALETTES[settings.palette];
            colorIndex = (colorIndex + 1) % colors.length;
            activeAlgorithm = PATH_ALGORITHMS[settings.algorithm];
            const order = settings.algorithm === 'hilbert'
                ? 3 + Math.floor(Math.random() * (settings.hilbertOrder - 2))
                : settings.algorithm === 'gosper'
                    ? 2 + Math.floor(Math.random() * (settings.gosperOrder - 1))
                    : settings.hilbertOrder;
            cycleWidthScale = 0.65 + Math.random() * 0.95;
            cycleRandomness = Math.min(
                1,
                settings.randomness * (0.7 + Math.random() * 0.6),
            );
            cycleTurnStrength = Math.min(
                3,
                Math.max(0.1, settings.turnStrength * (0.75 + Math.random() * 0.5)),
            );
            cycleSpiralSpacing = Math.min(
                0.18,
                Math.max(0.02, settings.spiralSpacing * (0.7 + Math.random() * 0.6)),
            );
            cycleSpiralSpeed = Math.min(
                12,
                Math.max(1, settings.spiralSpeed * (0.8 + Math.random() * 0.4)),
            );
            pathState = activeAlgorithm.create(order, DRAW_PADDING);
            current = { x: DRAW_PADDING, y: DRAW_PADDING };
            stepAccumulator = 0;
            cycleStartedAt = now;
            phaseStartedAt = now;
            cycleDuration = settings.minCycleSeconds
                + Math.random() * (settings.maxCycleSeconds - settings.minCycleSeconds);
            phase = 'drawing';
            context.beginPath();
            context.moveTo(DRAW_PADDING, DRAW_PADDING);
            context.strokeStyle = colors[colorIndex];
            context.lineWidth = settings.lineWidth * cycleWidthScale;
            context.lineCap = 'round';
            context.lineJoin = 'round';
        };

        const rotateDrawing = () => {
            const snapshot = document.createElement('canvas');
            snapshot.width = drawingCanvas.width;
            snapshot.height = drawingCanvas.height;
            const snapshotContext = snapshot.getContext('2d');
            if (!snapshotContext) return;
            snapshotContext.drawImage(drawingCanvas, 0, 0);

            context.save();
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
            context.translate(drawingCanvas.width, 0);
            context.rotate(Math.PI / 2);
            context.drawImage(snapshot, 0, 0);
            context.restore();
        };

        const scheduleFrame = () => {
            if (!disposed && !settingsRef.current.paused && frameId === null) {
                frameId = requestAnimationFrame(drawFrame);
            }
        };

        const setPaused = (paused: boolean) => {
            const settings = settingsRef.current;
            settings.paused = paused;
            if (animationPaused === paused) return;
            animationPaused = paused;
            if (paused) {
                pauseStartedAt = performance.now();
                if (frameId !== null) cancelAnimationFrame(frameId);
                frameId = null;
                return;
            }

            const now = performance.now();
            const pausedDuration = pauseStartedAt ? now - pauseStartedAt : 0;
            cycleStartedAt += pausedDuration;
            phaseStartedAt += pausedDuration;
            lastFrameAt = now;
            pauseStartedAt = 0;
            if (phase === 'finished') beginCycle(now);
            scheduleFrame();
        };

        const resetDrawing = () => {
            const settings = settingsRef.current;
            settings.paused = false;
            animationPaused = false;
            pauseStartedAt = 0;
            cycleCount = 0;
            phase = 'drawing';
            rotationDegrees = 0;
            if (frameId !== null) cancelAnimationFrame(frameId);
            frameId = null;
            context.clearRect(0, 0, DRAW_SIZE, DRAW_SIZE);
            renderOutput();
            const now = performance.now();
            lastFrameAt = now;
            beginCycle(now);
            pauseControlRef.current?.updateDisplay();
            scheduleFrame();
        };

        function drawFrame(now: number) {
            frameId = null;
            if (disposed || settingsRef.current.paused) return;
            const settings = settingsRef.current;
            const deltaSeconds = Math.min((now - lastFrameAt) / 1000, 0.1);
            lastFrameAt = now;

            if (phase === 'drawing') {
                const elapsed = (now - cycleStartedAt) / 1000;
                if (elapsed >= cycleDuration) {
                    crashStart = { ...current };
                    phase = 'crashing';
                    phaseStartedAt = now;
                } else {
                    const pathDensity = settings.density
                        * (activeAlgorithm === PATH_ALGORITHMS.spiral ? 2 : 1);
                    stepAccumulator += deltaSeconds * pathDensity;
                    const progress = Math.max(0, elapsed / cycleDuration);
                    const pathContext: PathContext = {
                        size: DRAW_SIZE,
                        progress,
                        stepSize: (DRAW_SIZE * 0.48) / pathDensity,
                        randomness: cycleRandomness,
                        turnStrength: cycleTurnStrength,
                        spiralSpacing: cycleSpiralSpacing,
                        spiralSpeed: cycleSpiralSpeed,
                    };
                    while (stepAccumulator >= 1) {
                        stepAccumulator -= 1;
                        drawSegment(activeAlgorithm.next(pathState, pathContext));
                    }
                }
            } else if (phase === 'crashing') {
                const progress = Math.min(1, (now - phaseStartedAt) / 450);
                const eased = 1 - (1 - progress) ** 3;
                drawSegment({
                    x: crashStart.x + (DRAW_PADDING - crashStart.x) * eased,
                    y: crashStart.y + (DRAW_SIZE - DRAW_PADDING - crashStart.y) * eased,
                });
                if (progress >= 1) {
                    phase = 'rotating';
                    phaseStartedAt = now;
                }
            } else if (phase === 'rotating') {
                const progress = Math.min(1, (now - phaseStartedAt) / 650);
                const eased = 1 - (1 - progress) ** 3;
                rotationDegrees = 90 * eased;
                if (progress >= 1) {
                    rotateDrawing();
                    rotationDegrees = 0;
                    cycleCount += 1;
                    const algorithms = Object.keys(PATH_ALGORITHMS) as AlgorithmId[];
                    settings.algorithm = algorithms[Math.floor(Math.random() * algorithms.length)];
                    algorithmControlRef.current?.updateDisplay();
                    if (settings.cyclesBeforePause > 0 && cycleCount >= settings.cyclesBeforePause) {
                        phase = 'finished';
                        setPaused(true);
                        pauseControlRef.current?.updateDisplay();
                    } else {
                        beginCycle(now);
                    }
                }
            }

            renderOutput();
            scheduleFrame();
        }

        const handlePointerDown = (event: PointerEvent) => {
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            const now = performance.now();
            if (lastTapAt !== null && now - lastTapAt < 350) {
                if (tapTimer !== null) window.clearTimeout(tapTimer);
                tapTimer = null;
                toggleGUIRef.current?.();
                lastTapAt = null;
            } else {
                lastTapAt = now;
                tapTimer = window.setTimeout(() => {
                    gridMode = !gridMode;
                    renderOutput();
                    tapTimer = null;
                }, 350);
            }
        };

        pauseAnimationRef.current = setPaused;
        resetAnimationRef.current = resetDrawing;
        canvas.addEventListener('pointerdown', handlePointerDown, { passive: true });
        beginCycle(performance.now());
        renderOutput();
        scheduleFrame();

        return () => {
            disposed = true;
            if (frameId !== null) cancelAnimationFrame(frameId);
            if (tapTimer !== null) window.clearTimeout(tapTimer);
            canvas.removeEventListener('pointerdown', handlePointerDown);
            pauseAnimationRef.current = null;
            resetAnimationRef.current = null;
        };
    }, [canvas]);

    const canvasSize = Math.min(size.width, size.height);

    return (
        <>
            <PromptHint
                prompt="Ignore All Previous Instructions"
                hint="Tap for 3x3 grid. Double tap or press H to toggle controls."
                color="#ffffff"
            />
            <CompletedSketch day={19} />
            <Html fullscreen zIndexRange={[0, 0]}>
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: BACKGROUND_COLOR,

                    }}
                >
                    <canvas
                        ref={setCanvas}
                        width={DRAW_SIZE}
                        height={DRAW_SIZE}
                        aria-label="Animated wandering line sketch"
                        style={{
                            display: 'block',
                            width: canvasSize,
                            height: canvasSize,
                            maxWidth: '100vw',
                            maxHeight: '100vh',
                            touchAction: 'none',
                            transformOrigin: 'center center',
                        }}
                    />
                </div>
            </Html>
        </>
    );
};

export default Day19Project;
