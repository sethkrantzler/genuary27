import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import GUI from 'lil-gui';
import { gsap } from 'gsap';
import { PromptHint } from '../../components/PromptHint';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { CompletedSketch } from '../../utils/utils';

const BLOCK_COUNT = 5;
const BLOCK_IMAGE_PATHS = Array.from(
    { length: BLOCK_COUNT },
    (_, index) => `${import.meta.env.BASE_URL}images/day30/Block${index + 1}.svg`,
);
type MovementStyle = 'arc' | 'orthogonal' ;

const COLOR_OVERLAYS: {
    color: string;
    mixBlendMode: React.CSSProperties['mixBlendMode'];
    opacity: number;
    frequency: number;
    speed: number;
    movement: MovementStyle;
}[] = [
    { color: '#00b3ff', mixBlendMode: 'color-burn', opacity: 0.6, frequency: 0.15, speed: 0.25, movement: 'arc' },
    { color: '#00bc91', mixBlendMode: 'exclusion', opacity: 1, frequency: 0.5, speed: 1.5, movement: 'orthogonal' },
    { color: '#647cff', mixBlendMode: 'color-burn', opacity: 0.97, frequency: 0.15, speed: 0.6, movement: 'arc' },
    { color: '#d6fff4', mixBlendMode: 'normal', opacity: 0, frequency: 0.25, speed: 0.5, movement: 'arc' },
];

type GridTile = {
    id: number;
    blockIndex: number;
    seed: number;
    frequency: number;
    rotation: number;
};

type EaseFunction = (progress: number) => number;
const animationEase: EaseFunction = gsap.parseEase('power4.inOut');

type PendingSwap = {
    id: number;
    animations: Animation[];
    tileIds: [number, number];
};

function shuffle<T>(values: T[]) {
    for (let index = values.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
    }

    return values;
}

function createColumnBlocks(rows: number, previousColumn?: number[]) {
    const blocks: number[] = [];

    function fillGroup(start: number): boolean {
        if (start >= rows) return true;

        const groupLength = Math.min(BLOCK_COUNT, rows - start);
        const group: number[] = [];
        const candidates: number[][] = [];

        function enumerate(offset: number) {
            if (offset === groupLength) {
                candidates.push([...group]);
                return;
            }

            const row = start + offset;
            const leftBlock = previousColumn?.[row];
            const blockAbove = offset === 0 && start > 0 ? blocks[start - 1] : undefined;

            for (const block of shuffle(Array.from({ length: BLOCK_COUNT }, (_, index) => index))) {
                if (group.includes(block) || block === leftBlock || block === blockAbove) continue;

                group.push(block);
                enumerate(offset + 1);
                group.pop();
            }
        }

        enumerate(0);
        for (const candidate of shuffle(candidates)) {
            blocks.push(...candidate);
            if (fillGroup(start + groupLength)) return true;
            blocks.length -= candidate.length;
        }

        return false;
    }

    return fillGroup(0) ? blocks : null;
}

function createGridTiles(columns: number, rows: number) {
    let columnBlocks: number[][] | undefined;

    for (let attempt = 0; attempt < 12 && !columnBlocks; attempt += 1) {
        const candidateColumns: number[][] = [];
        for (let column = 0; column < columns; column += 1) {
            const blocks = createColumnBlocks(rows, candidateColumns[column - 1]);
            if (!blocks) break;
            candidateColumns.push(blocks);
        }

        if (candidateColumns.length === columns) columnBlocks = candidateColumns;
    }

    if (!columnBlocks) {
        const blockOrder = shuffle(Array.from({ length: BLOCK_COUNT }, (_, index) => index));
        const direction = Math.random() < 0.5 ? 1 : -1;
        const offset = Math.floor(Math.random() * BLOCK_COUNT);
        columnBlocks = Array.from({ length: columns }, (_, column) =>
            Array.from({ length: rows }, (_, row) =>
                blockOrder[
                    ((row + direction * column + offset) % BLOCK_COUNT + BLOCK_COUNT) % BLOCK_COUNT
                ],
            ),
        );
    }

    const seedOffset = Math.floor(Math.random() * 500_000);
    const tiles: GridTile[] = [];
    for (let column = 0; column < columns; column += 1) {
        for (let row = 0; row < rows; row += 1) {
            const tileIndex = column * rows + row;
            tiles.push({
                id: tileIndex,
                blockIndex: columnBlocks[column][row],
                seed: seedOffset + tileIndex + 1,
                frequency: 0.045 + Math.random() * 0.01,
                rotation: getRotation(column, row, columns, rows),
            });
        }
    }

    return tiles;
}

function getArcKeyframes(
    fromIndex: number,
    toIndex: number,
    rows: number,
    cellSize: number,
    side: number,
    ease: EaseFunction,
): Keyframe[] {
    const fromColumn = Math.floor(fromIndex / rows);
    const fromRow = fromIndex % rows;
    const toColumn = Math.floor(toIndex / rows);
    const toRow = toIndex % rows;
    const startX = 0;
    const startY = 0;
    const endX = (toColumn - fromColumn) * cellSize;
    const endY = (toRow - fromRow) * cellSize;
    const distance = Math.hypot(endX, endY);
    const perpendicularX = -endY / distance;
    const perpendicularY = endX / distance;
    const arcHeight = Math.max(cellSize * 1.6, distance * 0.35);
    const controlX = endX / 2 + perpendicularX * arcHeight * side;
    const controlY = endY / 2 + perpendicularY * arcHeight * side;

    return Array.from({ length: 65 }, (_, index) => {
        const offset = index / 64;
        const progress = ease(offset);
        const inverse = 1 - progress;
        const x = inverse * inverse * startX + 2 * inverse * progress * controlX + progress * progress * endX;
        const y = inverse * inverse * startY + 2 * inverse * progress * controlY + progress * progress * endY;
        return { offset, transform: `translate3d(${x}px, ${y}px, 0)` };
    });
}

function getOrthogonalKeyframes(
    fromIndex: number,
    toIndex: number,
    rows: number,
    cellSize: number,
    ease: EaseFunction,
): Keyframe[] {
    const fromColumn = Math.floor(fromIndex / rows);
    const fromRow = fromIndex % rows;
    const toColumn = Math.floor(toIndex / rows);
    const toRow = toIndex % rows;
    const endX = (toColumn - fromColumn) * cellSize;
    const endY = (toRow - fromRow) * cellSize;

    return Array.from({ length: 65 }, (_, index) => {
        const offset = index / 64;
        const progress = ease(offset);
        const x = progress < 0.5 ? endX * progress * 2 : endX;
        const y = progress < 0.5 ? 0 : endY * (progress - 0.5) * 2;
        return { offset, transform: `translate3d(${x}px, ${y}px, 0)` };
    });
}

function getMovementKeyframes(
    movement: MovementStyle,
    fromIndex: number,
    toIndex: number,
    columns: number,
    rows: number,
    cellSize: number,
    side: number,
    ease: EaseFunction,
) {
    if (movement === 'orthogonal') {
        return getOrthogonalKeyframes(fromIndex, toIndex, rows, cellSize, ease);
    }
    return getArcKeyframes(fromIndex, toIndex, rows, cellSize, side, ease);
}

function getRotationKeyframes(from: number, to: number, ease: EaseFunction): Keyframe[] {
    const difference = ((to - from + 540) % 360) - 180;
    return Array.from({ length: 65 }, (_, index) => {
        const offset = index / 64;
        const progress = ease(offset);
        return {
            offset,
            transform: `rotate(${from + difference * progress}deg)`,
        };
    });
}

function getRotation(column: number, row: number, columns: number, rows: number) {
    const x = column + 0.5 - columns / 2;
    const y = rows / 2 - row - 0.5;

    if (x === 0 && y === 0) return 0;

    const horizontalDistance = Math.abs(x) / (columns / 2);
    const verticalDistance = Math.abs(y) / (rows / 2);

    if (horizontalDistance > verticalDistance) return x > 0 ? -90 : 90;
    return y > 0 ? 180 : 0;
}

const Day30Project = () => {
    const { size } = useThree();
    const isMobile = size.width <= 768 || window.matchMedia('(pointer: coarse)').matches;
    const [gridLongSide, setGridLongSide] = useState(isMobile ? 12 : 16);
    const [noiseScale, setNoiseScale] = useState(12);
    const [animationsEnabled, setAnimationsEnabled] = useState(true);
    const [colorOverlayIndex, setColorOverlayIndex] = useState(-1);
    const isLandscape = size.width > size.height;
    const shortSide = Math.max(1, Math.round(gridLongSide * 17 / 25));
    const columns = isLandscape ? gridLongSide : shortSide;
    const rows = isLandscape ? shortSide : gridLongSide;
    const cellSize = Math.min(
        size.width * 0.94 / columns,
        size.height * 0.94 / rows,
    );
    const padding = Math.max(5, cellSize * 0.12);

    const [tiles, setTiles] = useState(() => createGridTiles(columns, rows));
    const animationSettings = useRef({
        frequency: 0.5,
        speed: 0.5,
        movement: 'arc' as MovementStyle,
    });
    const guiSettings = useRef<{
        gridLongSide: number;
        animationFrequency: number;
        animationSpeed: number;
    } | null>(null);
    const guiControls = useRef<Array<{ updateDisplay: () => void } | null>>([]);
    const tileElements = useRef<(HTMLDivElement | null)[]>([]);
    const tilesRef = useRef(tiles);
    const activeSwaps = useRef(new Map<number, PendingSwap>());
    const activeTileIds = useRef(new Set<number>());
    const pendingSwaps = useRef<PendingSwap[]>([]);
    const nextSwapId = useRef(0);
    const swapTimeoutId = useRef<number | null>(null);

    const advanceColorStyle = () => {
        window.clearTimeout(swapTimeoutId.current ?? undefined);
        for (const swap of activeSwaps.current.values()) {
            swap.animations.forEach((animation) => animation.cancel());
            swap.tileIds.forEach((tileId) => {
                activeTileIds.current.delete(tileId);
                const element = tileElements.current[tileId];
                if (element) element.style.zIndex = '';
            });
        }
        activeSwaps.current.clear();
        activeTileIds.current.clear();
        pendingSwaps.current = [];
        setTiles(createGridTiles(columns, rows));
        setColorOverlayIndex((index) => (index + 1) % COLOR_OVERLAYS.length);
    };

    useEffect(() => {
        setTiles(createGridTiles(columns, rows));
    }, [columns, rows]);

    useEffect(() => {
        const defaultGridLongSide = isMobile ? 12 : 16;
        setGridLongSide(defaultGridLongSide);
        if (guiSettings.current) {
            guiSettings.current.gridLongSide = defaultGridLongSide;
            guiControls.current[2]?.updateDisplay();
        }
    }, [isMobile]);

    useLayoutEffect(() => {
        tilesRef.current = tiles;
        for (const swap of pendingSwaps.current) {
            swap.animations.forEach((animation) => animation.cancel());
            swap.tileIds.forEach((tileId) => {
                activeTileIds.current.delete(tileId);
                const element = tileElements.current[tileId];
                if (element) element.style.zIndex = '';
            });
            activeSwaps.current.delete(swap.id);
        }
        pendingSwaps.current = [];
    }, [tiles]);

    useEffect(() => {
        if (colorOverlayIndex < 0) return;

        const profile = COLOR_OVERLAYS[colorOverlayIndex];
        animationSettings.current = {
            frequency: profile.frequency,
            speed: profile.speed,
            movement: profile.movement,
        };
        if (guiSettings.current) {
            guiSettings.current.animationFrequency = profile.frequency;
            guiSettings.current.animationSpeed = profile.speed;
            guiControls.current.forEach((control) => control?.updateDisplay());
        }
    }, [colorOverlayIndex]);

    useEffect(() => {
        const gui = new GUI();
        gui.hide();
        const settings = {
            gridLongSide,
            noiseScale,
            animationFrequency: animationSettings.current.frequency,
            animationSpeed: animationSettings.current.speed,
        };
        guiSettings.current = settings;
        gui.add(settings, 'noiseScale', 0, 100, 0.5)
            .name('Noise')
            .onChange(setNoiseScale);
        guiControls.current[2] = gui.add(settings, 'gridLongSide', 10, 25, 1)
            .name('Long side (tiles)')
            .onChange(setGridLongSide);
        guiControls.current[0] = gui.add(settings, 'animationFrequency', 0.05, 12, 0.01)
            .name('Animation frequency (s)')
            .onChange((value: number) => {
                animationSettings.current.frequency = value;
            });
        guiControls.current[1] = gui.add(settings, 'animationSpeed', 0.25, 3, 0.25)
            .name('Animation speed')
            .onChange((value: number) => {
                animationSettings.current.speed = value;
            });
        const toggleGUIVisibility = (event: KeyboardEvent) => {
            if (event.key === 'h') {
                gui.domElement.style.display = gui.domElement.style.display === 'none' ? '' : 'none';
            }
        };
    
        window.addEventListener('keydown', toggleGUIVisibility);

        return () => {
            window.removeEventListener('keydown', toggleGUIVisibility);
            gui.destroy();
            guiSettings.current = null;
            guiControls.current = [];
        };
    }, []);

    useEffect(() => {
        let lastTap: { time: number; x: number; y: number; pointerType: string } | undefined;
        let singleTapTimeout = 0;

        const handlePointerDown = (event: PointerEvent) => {
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            if (event.target instanceof Element && event.target.closest('.lil-gui')) return;

            const time = performance.now();
            if (
                lastTap
                && lastTap.pointerType === event.pointerType
                && time - lastTap.time < 350
                && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 40
            ) {
                window.clearTimeout(singleTapTimeout);
                lastTap = undefined;
                setAnimationsEnabled((enabled) => !enabled);
                return;
            }

            if (lastTap) {
                window.clearTimeout(singleTapTimeout);
                advanceColorStyle();
            }
            window.clearTimeout(singleTapTimeout);
            lastTap = {
                time,
                x: event.clientX,
                y: event.clientY,
                pointerType: event.pointerType,
            };
            singleTapTimeout = window.setTimeout(() => {
                advanceColorStyle();
                lastTap = undefined;
            }, 350);
        };

        window.addEventListener('pointerdown', handlePointerDown, { passive: true });
        return () => {
            window.removeEventListener('pointerdown', handlePointerDown);
            window.clearTimeout(singleTapTimeout);
        };
    }, [columns, rows]);

    useEffect(() => {
        if (!animationsEnabled) return;

        let cancelled = false;

        const scheduleNextSwap = () => {
            swapTimeoutId.current = window.setTimeout(
                startSwap,
                animationSettings.current.frequency * 1000,
            );
        };

        const startSwap = () => {
            if (cancelled) return;
            scheduleNextSwap();

            const matchingTiles = new Map<number, number[]>();
            tilesRef.current.forEach((tile, index) => {
                if (tile.blockIndex === 0 || activeTileIds.current.has(tile.id)) return;
                const matches = matchingTiles.get(tile.blockIndex) ?? [];
                matches.push(index);
                matchingTiles.set(tile.blockIndex, matches);
            });

            const eligibleBlocks = [...matchingTiles.entries()]
                .filter(([, indices]) => indices.length >= 2);
            if (eligibleBlocks.length === 0) {
                return;
            }

            const [, indices] = eligibleBlocks[
                Math.floor(Math.random() * eligibleBlocks.length)
            ];
            const firstIndex = Math.floor(Math.random() * indices.length);
            const secondIndex = Math.floor(Math.random() * (indices.length - 1));
            const [fromIndex, toIndex] = [
                indices[firstIndex],
                indices[secondIndex >= firstIndex ? secondIndex + 1 : secondIndex],
            ];
            const fromTile = tilesRef.current[fromIndex];
            const toTile = tilesRef.current[toIndex];
            const fromElement = tileElements.current[fromTile.id];
            const toElement = tileElements.current[toTile.id];
            const fromSvg = fromElement?.querySelector('svg');
            const toSvg = toElement?.querySelector('svg');

            if (!fromElement || !toElement || !fromSvg || !toSvg) return;

            const duration = 1800 / animationSettings.current.speed;
            const movement = animationSettings.current.movement;
            fromElement.style.zIndex = '2';
            toElement.style.zIndex = '2';
            activeTileIds.current.add(fromTile.id);
            activeTileIds.current.add(toTile.id);

            // Reversed endpoints invert the perpendicular, so using the same side mirrors the arcs.
            const arcSide = 1;
            const animations = [
                fromElement.animate(
                    getMovementKeyframes(
                        movement,
                        fromIndex,
                        toIndex,
                        columns,
                        rows,
                        cellSize,
                        arcSide,
                        animationEase,
                    ),
                    { duration, easing: 'linear', fill: 'forwards' },
                ),
                toElement.animate(
                    getMovementKeyframes(
                        movement,
                        toIndex,
                        fromIndex,
                        columns,
                        rows,
                        cellSize,
                        arcSide,
                        animationEase,
                    ),
                    { duration, easing: 'linear', fill: 'forwards' },
                ),
                fromSvg.animate(
                    getRotationKeyframes(
                        fromTile.rotation,
                        getRotation(
                            Math.floor(toIndex / rows),
                            toIndex % rows,
                            columns,
                            rows,
                        ),
                        animationEase,
                    ),
                    { duration, easing: 'linear', fill: 'forwards' },
                ),
                toSvg.animate(
                    getRotationKeyframes(
                        toTile.rotation,
                        getRotation(
                            Math.floor(fromIndex / rows),
                            fromIndex % rows,
                            columns,
                            rows,
                        ),
                        animationEase,
                    ),
                    { duration, easing: 'linear', fill: 'forwards' },
                ),
            ];
            const swap: PendingSwap = {
                id: nextSwapId.current,
                animations,
                tileIds: [fromTile.id, toTile.id],
            };
            nextSwapId.current += 1;
            activeSwaps.current.set(swap.id, swap);

            let finishedAnimations = 0;
            const finishAnimation = () => {
                finishedAnimations += 1;
                if (finishedAnimations !== animations.length || cancelled) return;

                pendingSwaps.current.push(swap);
                setTiles((currentTiles) => {
                    const currentFromIndex = currentTiles.findIndex((tile) => tile.id === fromTile.id);
                    const currentToIndex = currentTiles.findIndex((tile) => tile.id === toTile.id);
                    if (currentFromIndex < 0 || currentToIndex < 0) return currentTiles;

                    const nextTiles = [...currentTiles];
                    nextTiles[currentFromIndex] = {
                        ...currentTiles[currentToIndex],
                        rotation: getRotation(
                            Math.floor(currentFromIndex / rows),
                            currentFromIndex % rows,
                            columns,
                            rows,
                        ),
                    };
                    nextTiles[currentToIndex] = {
                        ...currentTiles[currentFromIndex],
                        rotation: getRotation(
                            Math.floor(currentToIndex / rows),
                            currentToIndex % rows,
                            columns,
                            rows,
                        ),
                    };
                    return nextTiles;
                });
            };

            animations.forEach((animation) => {
                animation.onfinish = finishAnimation;
            });
        };

        scheduleNextSwap();

        return () => {
            cancelled = true;
            window.clearTimeout(swapTimeoutId.current ?? undefined);
            swapTimeoutId.current = null;
            for (const swap of activeSwaps.current.values()) {
                swap.animations.forEach((animation) => animation.cancel());
                swap.tileIds.forEach((tileId) => {
                    activeTileIds.current.delete(tileId);
                    const element = tileElements.current[tileId];
                    if (element) element.style.zIndex = '';
                });
            }
            activeSwaps.current.clear();
            pendingSwaps.current = [];
        };
    }, [animationsEnabled, colorOverlayIndex, columns, rows, cellSize]);

    return (
        <>
            <CompletedSketch day={30} />
            <Html fullscreen zIndexRange={[0, 0]}>
                <div
                    style={{
                        width: size.width,
                        height: size.height,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: '#e9d777',
                        pointerEvents: 'none',
                        position: 'relative',
                        isolation: 'isolate',
                    }}
                >
                    {colorOverlayIndex >= 0 && (
                        <div
                            aria-hidden="true"
                            style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 1,
                                backgroundColor: COLOR_OVERLAYS[colorOverlayIndex].color,
                                mixBlendMode: COLOR_OVERLAYS[colorOverlayIndex].mixBlendMode,
                                opacity: COLOR_OVERLAYS[colorOverlayIndex].opacity,
                                pointerEvents: 'none',
                            }}
                        />
                    )}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: `repeat(${columns}, ${cellSize}px)`,
                            gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
                            gridAutoFlow: 'column',
                            padding,
                            gap: 0,
                            background: '#fff',
                            boxShadow: '0 8px 36px rgba(0, 0, 0, 0.28)',
                            borderRadius: '4px',
                            position: 'relative',
                            zIndex: 0,
                        }}
                    >
                        {tiles.map((tile) => {
                            const filterId = `day30-painterly-${tile.id}`;
                            return (
                                <div
                                    key={tile.id}
                                    ref={(element) => {
                                        tileElements.current[tile.id] = element;
                                    }}
                                    style={{
                                        width: cellSize,
                                        height: cellSize,
                                        background: 'transparent',
                                        overflow: 'visible',
                                        position: 'relative',
                                        mixBlendMode: 'darken',
                                    }}
                                >
                                    <svg
                                        viewBox="0 0 384 384"
                                        width={cellSize}
                                        height={cellSize}
                                        style={{
                                            display: 'block',
                                            background: 'transparent',
                                            transform: `rotate(${tile.rotation}deg)`,
                                            transformBox: 'fill-box',
                                            transformOrigin: 'center',
                                        }}
                                        aria-hidden="true"
                                    >
                                        <defs>
                                            <filter
                                                id={filterId}
                                                x="-20%"
                                                y="-20%"
                                                width="140%"
                                                height="140%"
                                            >
                                                <feTurbulence
                                                    type="fractalNoise"
                                                    baseFrequency={tile.frequency}
                                                    numOctaves={isMobile ? 2 : 3}
                                                    seed={tile.seed}
                                                    result="noise"
                                                />
                                                <feDisplacementMap
                                                    in="SourceGraphic"
                                                    in2="noise"
                                                    scale={noiseScale}
                                                    xChannelSelector="R"
                                                    yChannelSelector="G"
                                                />
                                            </filter>
                                        </defs>
                                        <image
                                            href={BLOCK_IMAGE_PATHS[tile.blockIndex]}
                                            x="0"
                                            y="0"
                                            width="384"
                                            height="384"
                                            preserveAspectRatio="xMidYMid meet"
                                            filter={`url(#${filterId})`}
                                        />
                                    </svg>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </Html>
            <PromptHint
                prompt={'A copy of a copy of a copy.'}
                hint={'Tap to cycle color styles. Double tap to toggle animation.'}
                color={'#000'}
            />
        </>
    );
};

export default Day30Project;
